// apt's chain of trust (Lesson 5.2, and Lesson 1.4 section 10 on signed-by):
//   a trusted key → verifies the signature on InRelease (the Release file with an inline signature)
//   → InRelease lists the checksum of the Packages index → Packages lists the checksum of each .deb
//   → apt hands a verified .deb to dpkg.
// A change anywhere breaks the first link above it; rewriting checksums only moves the break up,
// until it reaches the signature, which cannot be redone without the archive's private key.
//
// The checksum here is a small deterministic hash (FNV-1a, 32 bits) so a change is visible. It is
// labelled simulated everywhere: real repositories use SHA256 sums and GPG signatures.

export const CHECKSUM_LABEL = 'Simulated checksum (FNV-1a, not SHA-256)'
export const SIGNATURE_LABEL = 'Simulated signature (not real GPG)'

/** FNV-1a, 32 bits, as 8 hex digits. Deterministic, NOT cryptographic. */
export function simHash(s: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

export const ARCHIVE_KEY = { id: 'example-archive-2025', file: '/etc/apt/keyrings/example.gpg' }
export const OTHER_KEY = { id: 'other-repo-2025', file: '/etc/apt/keyrings/other.gpg' }

/** The signer combines the private key with the exact Release text. Without the key nobody can redo it. */
export function simSign(keyId: string, text: string): string {
  return simHash(`signed-by:${keyId}\n${text}`)
}

export const SOURCES_LINE = `deb [signed-by=${ARCHIVE_KEY.file}] https://repo.example.com/ubuntu noble main`
export const LISTS = {
  inRelease: '/var/lib/apt/lists/repo.example.com_ubuntu_dists_noble_InRelease',
  packages: '/var/lib/apt/lists/repo.example.com_ubuntu_dists_noble_main_binary-amd64_Packages',
  deb: '/var/cache/apt/archives/example-tool_1.4.2-1_amd64.deb',
}
export const PACKAGE = 'example-tool'

/** First 16 bytes of the .deb: a .deb is an ar archive, so it starts with "!<arch>\n" then "debian-binary". */
export const DEB_HEAD = [
  0x21, 0x3c, 0x61, 0x72, 0x63, 0x68, 0x3e, 0x0a, 0x64, 0x65, 0x62, 0x69, 0x61, 0x6e, 0x2d, 0x62,
]
const DEB_REST = 'inary 2.0 control.tar.xz data.tar.xz (simulated contents)'

export type Keyring = 'right' | 'missing' | 'other'

export interface Repo {
  /** what the signed-by file gives apt to check with */
  keyring: Keyring
  deb: number[]
  packages: string
  release: string
  signature: string
  /** bookkeeping for the UI */
  edits: Tamper[]
}

export type Tamper =
  | 'flip-deb'
  | 'flip-packages'
  | 'flip-inrelease'
  | 'rewrite-deb-sum'
  | 'rewrite-packages-sum'
  | 'remove-key'
  | 'other-key'

export const debText = (deb: number[]) => deb.map((b) => String.fromCharCode(b)).join('') + DEB_REST
export const hex = (deb: number[]) => deb.map((b) => b.toString(16).padStart(2, '0')).join(' ')

function packagesText(debSum: string, version = '1.4.2-1') {
  return [
    `Package: ${PACKAGE}`,
    `Version: ${version}`,
    'Architecture: amd64',
    `Filename: pool/main/e/${PACKAGE}/${PACKAGE}_1.4.2-1_amd64.deb`,
    'Size: 48213',
    `SHA256: ${debSum}`,
  ].join('\n')
}

function releaseText(packagesSum: string, suite = 'noble') {
  return [
    'Origin: Example',
    'Label: Example',
    `Suite: ${suite}`,
    'Codename: noble',
    'Architectures: amd64',
    'Components: main',
    'SHA256:',
    ` ${packagesSum} 1893 main/binary-amd64/Packages`,
  ].join('\n')
}

export function pristineRepo(): Repo {
  const deb = [...DEB_HEAD]
  const packages = packagesText(simHash(debText(deb)))
  const release = releaseText(simHash(packages))
  return { keyring: 'right', deb, packages, release, signature: simSign(ARCHIVE_KEY.id, release), edits: [] }
}

/** The checksum each file lists for the file below it. */
export const listedDebSum = (r: Repo) => /^SHA256: (\S+)$/m.exec(r.packages)?.[1] ?? ''
export const listedPackagesSum = (r: Repo) =>
  /^ (\S+) \d+ main\/binary-amd64\/Packages$/m.exec(r.release)?.[1] ?? ''

/** Which byte or character each flip changes (for highlighting). */
export const FLIP_AT = { deb: 9, packages: 'Version', inrelease: 'Suite' } as const

const flipChar = (s: string, i: number) =>
  s.slice(0, i) + String.fromCharCode(s.charCodeAt(i) ^ 1) + s.slice(i + 1)

export function tamper(r: Repo, t: Tamper): Repo {
  const next: Repo = { ...r, deb: [...r.deb], edits: [...r.edits, t] }
  switch (t) {
    case 'flip-deb':
      next.deb[FLIP_AT.deb] = next.deb[FLIP_AT.deb]! ^ 1
      return next
    case 'flip-packages': {
      // the last character of the Version line: 1.4.2-1 → 1.4.2-0
      const line = /^Version: .*$/m.exec(next.packages)!
      next.packages = flipChar(next.packages, line.index + line[0].length - 1)
      return next
    }
    case 'flip-inrelease': {
      // the last character of the Suite line: noble → nobld
      const line = /^Suite: .*$/m.exec(next.release)!
      next.release = flipChar(next.release, line.index + line[0].length - 1)
      return next
    }
    case 'rewrite-deb-sum':
      // An attacker who changed the .deb also rewrites its checksum in Packages.
      next.packages = next.packages.replace(/^SHA256: \S+$/m, `SHA256: ${simHash(debText(next.deb))}`)
      return next
    case 'rewrite-packages-sum':
      // ...and the Packages checksum in InRelease. The signature cannot be redone without the private key.
      next.release = next.release.replace(
        /^ \S+ (\d+ main\/binary-amd64\/Packages)$/m,
        ` ${simHash(next.packages)} $1`,
      )
      return next
    case 'remove-key':
      next.keyring = 'missing'
      return next
    case 'other-key':
      next.keyring = 'other'
      return next
  }
}

export type LinkId = 'signature' | 'packages' | 'deb' | 'dpkg'
export type LinkState = 'ok' | 'broken' | 'unchecked'

export interface Link {
  id: LinkId
  from: string
  to: string
  label: string
  state: LinkState
  expected?: string
  computed?: string
  message: string
}

export interface Verdict {
  links: Link[]
  /** apt update accepted the new index */
  updateOk: boolean
  /** apt install ran dpkg */
  installed: boolean
  /** the first broken link */
  broken: LinkId | null
  /** what apt does, in words */
  update: string
  install: string
}

export function verify(r: Repo): Verdict {
  const links: Link[] = []
  // 1. InRelease signature, checked with the key that signed-by names.
  const sigOk = r.keyring === 'right' && simSign(ARCHIVE_KEY.id, r.release) === r.signature
  const sigMessage =
    r.keyring === 'missing'
      ? 'The key file is gone, so the signature cannot be checked. apt update reports a GPG error with NO_PUBKEY for this repository.'
      : r.keyring === 'other'
        ? 'signed-by points at another repository’s key. That file does not hold the key that signed this InRelease, so apt reports NO_PUBKEY. The key is trusted for one repository only.'
        : sigOk
          ? 'The signature matches the InRelease text and the trusted key.'
          : 'The signature no longer matches the InRelease text. apt update reports the signature as invalid.'
  links.push({
    id: 'signature',
    from: 'Trusted key',
    to: 'InRelease',
    label: 'verifies the signature on',
    state: sigOk ? 'ok' : 'broken',
    ...(r.keyring === 'right' ? { expected: r.signature, computed: simSign(ARCHIVE_KEY.id, r.release) } : {}),
    message: sigMessage,
  })
  // 2. InRelease lists the checksum of Packages.
  const pkgComputed = simHash(r.packages)
  const pkgOk = pkgComputed === listedPackagesSum(r)
  links.push({
    id: 'packages',
    from: 'InRelease',
    to: 'Packages',
    label: 'lists the checksum of',
    state: !sigOk ? 'unchecked' : pkgOk ? 'ok' : 'broken',
    expected: listedPackagesSum(r),
    computed: pkgComputed,
    message: !sigOk
      ? 'Not checked: InRelease is not trusted, so nothing it lists can be trusted.'
      : pkgOk
        ? 'The downloaded Packages file matches the checksum the signed InRelease lists.'
        : 'Packages does not match the checksum in InRelease. apt reports a hash mismatch and rejects the file.',
  })
  const updateOk = sigOk && pkgOk
  // 3. Packages lists the checksum of the .deb.
  const debComputed = simHash(debText(r.deb))
  const debOk = debComputed === listedDebSum(r)
  links.push({
    id: 'deb',
    from: 'Packages',
    to: '.deb',
    label: 'lists the checksum of',
    state: !updateOk ? 'unchecked' : debOk ? 'ok' : 'broken',
    expected: listedDebSum(r),
    computed: debComputed,
    message: !updateOk
      ? 'Not checked: apt has no trusted index for this repository.'
      : debOk
        ? 'The downloaded .deb matches the checksum in Packages.'
        : 'The .deb does not match the checksum in Packages. apt refuses to install it.',
  })
  const installed = updateOk && debOk
  links.push({
    id: 'dpkg',
    from: '.deb',
    to: 'dpkg',
    label: 'is handed to',
    state: installed ? 'ok' : 'unchecked',
    message: installed
      ? 'apt calls dpkg, which unpacks the files, runs the maintainer scripts as root and records the package in /var/lib/dpkg/status.'
      : 'dpkg is never called.',
  })
  const broken = links.find((l) => l.state === 'broken')?.id ?? null
  return {
    links,
    updateOk,
    installed,
    broken,
    update: updateOk
      ? 'apt update: the signature and the Packages checksum check out, so the new index is stored in /var/lib/apt/lists/. Nothing is installed yet.'
      : `apt update: ${links.find((l) => l.state === 'broken')!.message} The new index for this repository is not used.`,
    install: installed
      ? `apt install ${PACKAGE}: the .deb checks out and dpkg installs it.`
      : !updateOk
        ? `apt install ${PACKAGE}: with no trusted index for this repository, apt does not know the package: Unable to locate package.`
        : `apt install ${PACKAGE}: the download fails its checksum, so apt stops before dpkg.`,
  }
}

/** dpkg -i on a file you downloaded yourself: none of apt's chain is checked. */
export function dpkgDirect(r: Repo): { installs: true; tampered: boolean; message: string } {
  const tampered = r.deb.some((b, i) => b !== DEB_HEAD[i])
  return {
    installs: true,
    tampered,
    message: tampered
      ? 'dpkg installs the altered file: it does not check the repository’s signature or checksums. Its maintainer scripts run as root.'
      : 'dpkg installs it. It did not check anything: the file only happens to be the genuine one.',
  }
}

export const TAMPERS: { id: Tamper; label: string; attacker?: boolean; group: 'flip' | 'key' | 'forge' }[] = [
  { id: 'flip-deb', label: 'Flip a byte in the .deb', group: 'flip' },
  { id: 'flip-packages', label: 'Flip a byte in Packages', group: 'flip' },
  { id: 'flip-inrelease', label: 'Flip a byte in InRelease', group: 'flip' },
  { id: 'rewrite-deb-sum', label: 'Rewrite the .deb checksum in Packages', attacker: true, group: 'forge' },
  {
    id: 'rewrite-packages-sum',
    label: 'Rewrite the Packages checksum in InRelease',
    attacker: true,
    group: 'forge',
  },
  { id: 'remove-key', label: 'Remove the trusted key', group: 'key' },
  { id: 'other-key', label: 'Point signed-by at another repository’s key', group: 'key' },
]

export const SCENARIOS: { id: string; label: string; steps: Tamper[]; story: string }[] = [
  {
    id: 'clean',
    label: 'Untouched',
    steps: [],
    story: 'Every link holds: apt update stores the index and apt install hands the .deb to dpkg.',
  },
  {
    id: 'deb',
    label: 'Altered .deb',
    steps: ['flip-deb'],
    story:
      'The index is fine, so apt update succeeds. The .deb fails its checksum at download, and apt refuses to install it.',
  },
  {
    id: 'deb-forged',
    label: 'Altered .deb, Packages rewritten',
    steps: ['flip-deb', 'rewrite-deb-sum'],
    story:
      'The attacker fixed the .deb’s checksum in Packages, so now Packages no longer matches InRelease. The break moves up one link.',
  },
  {
    id: 'all-forged',
    label: 'Every checksum rewritten',
    steps: ['flip-deb', 'rewrite-deb-sum', 'rewrite-packages-sum'],
    story:
      'Rewriting the checksum in InRelease changes the signed text, so the signature breaks. Without the private key, the chain cannot be forged.',
  },
  {
    id: 'nokey',
    label: 'Key missing',
    steps: ['remove-key'],
    story: 'Nothing was altered, but nothing can be verified: NO_PUBKEY, and apt will not use the index.',
  },
]
