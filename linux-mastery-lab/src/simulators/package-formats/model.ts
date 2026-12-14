// deb/rpm versus Snap and Flatpak, following Lesson 5.3. Every value and every reason below restates
// the lesson (sections 2 to 7). The recommendation logic scores each format against the needs a
// scenario has, and reproduces the lesson's "Which one should be used when?" table.

export type Format = 'deb' | 'snap' | 'flatpak'
export const FORMATS: Format[] = ['deb', 'snap', 'flatpak']

export const FORMAT_INFO: Record<Format, { label: string; short: string; backer: string; tools: string }> = {
  deb: {
    label: 'deb / rpm',
    short: 'deb/rpm',
    backer: 'Debian, Red Hat, SUSE',
    tools: 'dpkg or rpm (low level); apt, dnf or zypper (high level)',
  },
  snap: { label: 'Snap', short: 'Snap', backer: 'Canonical', tools: 'snap and the snapd daemon' },
  flatpak: {
    label: 'Flatpak',
    short: 'Flatpak',
    backer: 'freedesktop, GNOME and Red Hat community',
    tools: 'flatpak',
  },
}

export interface Dimension {
  id: string
  label: string
  values: Record<Format, string>
}

/** The lesson's side-by-side table (section 5), with details from sections 2 to 4. */
export const DIMENSIONS: Dimension[] = [
  {
    id: 'deps',
    label: 'Dependencies',
    values: {
      deb: 'Shared system libraries, one copy of each',
      snap: 'Bundled inside the snap, plus a base snap (such as core22 or core24)',
      flatpak: 'A shared runtime plus the app bundle',
    },
  },
  {
    id: 'sandbox',
    label: 'Confinement',
    values: {
      deb: 'None by default: the program runs with the user’s full permissions, and install scripts run as root',
      snap: 'AppArmor, seccomp, cgroups and namespaces. Levels: strict (default), classic, devmode. Access through interfaces',
      flatpak:
        'bubblewrap (namespaces and seccomp). Portals grant access to files and devices, usually asking at the moment of use',
    },
  },
  {
    id: 'updates',
    label: 'Updates',
    values: {
      deb: 'When you run apt or dnf',
      snap: 'Automatic, several times a day, atomic, with delta downloads and rollback (snap revert). Can be held',
      flatpak: 'Manual (flatpak update) or by a software centre',
    },
  },
  {
    id: 'publisher',
    label: 'Who publishes, and who patches libraries',
    values: {
      deb: 'Distribution maintainers package it for one release. They patch a library once, for everything',
      snap: 'The publisher, on channels (latest/stable, candidate, beta, edge). Each publisher must rebuild for a fixed bundled library',
      flatpak: 'The publisher ships the app; the runtime maintainers patch the shared runtime',
    },
  },
  {
    id: 'store',
    label: 'Where it comes from',
    values: {
      deb: 'The distribution’s signed repositories',
      snap: 'The Snap Store, centralised (client and runtime open source, store backend proprietary)',
      flatpak: 'Flathub, or any remote anyone can host',
    },
  },
  {
    id: 'release',
    label: 'Tied to a distribution release',
    values: { deb: 'Yes: built against that release’s libraries', snap: 'No', flatpak: 'No' },
  },
  {
    id: 'installer',
    label: 'Installed by',
    values: {
      deb: 'Root',
      snap: 'Root, through snapd',
      flatpak: 'A user (no admin rights needed) or system-wide',
    },
  },
  {
    id: 'disk',
    label: 'Disk use',
    values: {
      deb: 'Smallest',
      snap: 'Larger',
      flatpak: 'Larger, reduced by shared runtimes and OSTree deduplication',
    },
  },
  {
    id: 'startup',
    label: 'Start-up',
    values: {
      deb: 'Fast',
      snap: 'Can be slower, especially at first launch: the SquashFS image is mounted and decompressed on the fly',
      flatpak: 'Generally fast',
    },
  },
  {
    id: 'typical',
    label: 'Typical use',
    values: {
      deb: 'Everything: the base system, libraries, services and apps',
      snap: 'Desktop apps, servers, IoT, services, and a whole OS (Ubuntu Core)',
      flatpak: 'Graphical desktop apps',
    },
  },
  {
    id: 'form',
    label: 'What it is on disk',
    values: {
      deb: 'An archive whose files are unpacked into /usr, /etc and /var',
      snap: 'One compressed, read-only SquashFS image, mounted at /snap/<name>/<revision>',
      flatpak: 'App and runtime stored in OSTree, a content-addressed store',
    },
  },
]

// ---------------------------------------------------------------------------------------------
// Recommendation

export type Need =
  | 'baseSystem'
  | 'serviceIntegration'
  | 'desktopGui'
  | 'crossDistro'
  | 'newerVersion'
  | 'sandbox'
  | 'noAdmin'
  | 'appliance'
export type Fit = 'best' | 'ok' | 'poor' | 'unsuitable'

export const NEEDS: { id: Need; label: string }[] = [
  { id: 'baseSystem', label: 'It is part of the operating system itself' },
  { id: 'serviceIntegration', label: 'A system service that integrates deeply' },
  { id: 'desktopGui', label: 'A graphical desktop app' },
  { id: 'crossDistro', label: 'One package for every distribution' },
  { id: 'newerVersion', label: 'Newer than the distribution ships' },
  { id: 'sandbox', label: 'Handles untrusted content: wants a sandbox' },
  { id: 'noAdmin', label: 'Users install it without admin rights' },
  { id: 'appliance', label: 'A whole device with transactional updates and rollback' },
]

/** How well each format meets each need, and the lesson's reason. */
export const FIT: Record<Need, Record<Format, { fit: Fit; why: string }>> = {
  baseSystem: {
    deb: {
      fit: 'best',
      why: 'The kernel, systemd, libc and apt itself cannot be sandboxed apps. The base system is deb or rpm.',
    },
    snap: {
      fit: 'unsuitable',
      why: 'On a standard distribution the base system stays deb or rpm. (Ubuntu Core, built entirely from snaps, is the exception.)',
    },
    flatpak: { fit: 'unsuitable', why: 'Flatpak is not for system services, drivers or the base OS.' },
  },
  serviceIntegration: {
    deb: {
      fit: 'best',
      why: 'Deep system integration: services, configuration in /etc, kernel modules and drivers fit the distribution.',
    },
    snap: { fit: 'ok', why: 'Snap also targets servers and services, so a snap can work, with care.' },
    flatpak: { fit: 'unsuitable', why: 'Flatpak targets graphical desktop apps, not system services.' },
  },
  desktopGui: {
    deb: {
      fit: 'ok',
      why: 'deb and rpm package desktop apps too, with no sandbox and the distribution’s versions.',
    },
    snap: { fit: 'best', why: 'Snap delivers desktop apps (Firefox on Ubuntu is a snap).' },
    flatpak: { fit: 'best', why: 'Flatpak is built for graphical desktop apps.' },
  },
  crossDistro: {
    deb: {
      fit: 'poor',
      why: 'A package built for one release may not install on another release or distribution. Developers build and test per distribution and release.',
    },
    snap: { fit: 'best', why: 'Snaps run on many distributions that have snapd and systemd.' },
    flatpak: { fit: 'best', why: 'No distribution-specific build: one Flatpak runs across distributions.' },
  },
  newerVersion: {
    deb: {
      fit: 'poor',
      why: 'A stable release freezes versions, so a new version may wait for the next release or a backport.',
    },
    snap: { fit: 'best', why: 'The publisher releases when ready.' },
    flatpak: { fit: 'best', why: 'The publisher releases when ready.' },
  },
  sandbox: {
    deb: { fit: 'poor', why: 'No isolation by default: the program runs with the user’s full permissions.' },
    snap: {
      fit: 'best',
      why: 'Strict confinement with AppArmor, seccomp, cgroups and namespaces contains a compromised app.',
    },
    flatpak: {
      fit: 'best',
      why: 'bubblewrap sandboxes the app, and portals control access to files, cameras and microphones.',
    },
  },
  noAdmin: {
    deb: { fit: 'unsuitable', why: 'Packages are installed by root.' },
    snap: { fit: 'unsuitable', why: 'Snaps are installed by root, through snapd.' },
    flatpak: { fit: 'best', why: 'Flatpak can install apps per user, without administrator rights.' },
  },
  appliance: {
    deb: {
      fit: 'poor',
      why: 'Updates apply package by package when you run apt or dnf. The lesson’s choice for transactional updates with rollback is Snap.',
    },
    snap: {
      fit: 'best',
      why: 'Ubuntu Core builds the whole device from snaps, with transactional updates and rollback.',
    },
    flatpak: { fit: 'unsuitable', why: 'Flatpak targets desktop apps, not a whole device.' },
  },
}

export const FIT_SCORE: Record<Exclude<Fit, 'unsuitable'>, number> = { best: 2, ok: 1, poor: 0 }

export interface Ranked {
  format: Format
  score: number
  /** the needs that rule this format out */
  excludedBy: Need[]
  reasons: { need: Need; fit: Fit; why: string }[]
}

export interface Recommendation {
  ranked: Ranked[]
  /** the top formats (several when tied); empty when nothing fits or no need is chosen */
  best: Format[]
  /** formats that fit, but less well */
  alternatives: Format[]
  verdict: string
}

export function recommend(needs: Need[]): Recommendation {
  const ranked: Ranked[] = FORMATS.map((format) => {
    const reasons = needs.map((need) => ({ need, ...FIT[need][format] }))
    const excludedBy = reasons.filter((r) => r.fit === 'unsuitable').map((r) => r.need)
    const score = reasons.reduce((s, r) => s + (r.fit === 'unsuitable' ? 0 : FIT_SCORE[r.fit]), 0)
    return { format, score, excludedBy, reasons }
  })
  if (needs.length === 0)
    return { ranked, best: [], alternatives: [], verdict: 'Choose a scenario or at least one need.' }
  const viable = ranked.filter((r) => r.excludedBy.length === 0)
  if (viable.length === 0)
    return {
      ranked,
      best: [],
      alternatives: [],
      verdict: 'No single format meets all of these needs together. They pull in different directions.',
    }
  const top = Math.max(...viable.map((r) => r.score))
  const best = viable.filter((r) => r.score === top).map((r) => r.format)
  // An alternative fits every need at least acceptably, just less well than the best.
  const alternatives = viable
    .filter((r) => r.score < top && r.reasons.every((x) => x.fit !== 'poor'))
    .map((r) => r.format)
  const names = best.map((f) => FORMAT_INFO[f].label).join(' or ')
  const gaps = [
    ...new Set(
      ranked
        .filter((r) => best.includes(r.format))
        .flatMap((r) => r.reasons.filter((x) => x.fit === 'poor').map((x) => x.need)),
    ),
  ]
  const weak = gaps.length
    ? ` Weak on: ${gaps.map((g) => NEEDS.find((n) => n.id === g)!.label.toLowerCase()).join('; ')}.`
    : ''
  return {
    ranked,
    best,
    alternatives,
    verdict: `${names}${alternatives.length ? ` (${alternatives.map((f) => FORMAT_INFO[f].label).join(', ')} can work, with care)` : ''}.${weak}`,
  }
}

export interface Scenario {
  id: string
  label: string
  needs: Need[]
  /** the lesson's best fit, for the tests */
  lesson: Format[]
  note?: string
}

/** Lesson 5.3, section 7: "Which one should be used when?" */
export const SCENARIOS: Scenario[] = [
  { id: 'os', label: 'The OS itself: kernel, systemd, libc', needs: ['baseSystem'], lesson: ['deb'] },
  {
    id: 'daemon',
    label: 'A server daemon',
    needs: ['serviceIntegration'],
    lesson: ['deb'],
    note: 'The lesson: deb / rpm, or a snap with care.',
  },
  {
    id: 'everywhere',
    label: 'One package for all distributions',
    needs: ['crossDistro'],
    lesson: ['snap', 'flatpak'],
  },
  {
    id: 'newer',
    label: 'A desktop app from upstream, newer than the distro’s',
    needs: ['desktopGui', 'newerVersion'],
    lesson: ['snap', 'flatpak'],
  },
  {
    id: 'browser',
    label: 'A web browser (untrusted content)',
    needs: ['desktopGui', 'sandbox'],
    lesson: ['snap', 'flatpak'],
    note: 'On Ubuntu, Firefox is delivered as a snap; the apt package is a stub that installs the snap.',
  },
  {
    id: 'iot',
    label: 'An IoT appliance',
    needs: ['appliance'],
    lesson: ['snap'],
    note: 'Ubuntu Core: kernel, OS and apps are all snaps.',
  },
  {
    id: 'noadmin',
    label: 'GUI apps without admin rights',
    needs: ['desktopGui', 'noAdmin'],
    lesson: ['flatpak'],
  },
]

// ---------------------------------------------------------------------------------------------
// Where dependencies live, and who patches a vulnerable libssl (section 6)

export interface PatchPlan {
  /** who has to act */
  actor: string
  /** how many separate fixes must be shipped for the given number of apps */
  fixes: number
  steps: string[]
}

export function patchPlan(format: Format, apps: number): PatchPlan {
  switch (format) {
    case 'deb':
      return {
        actor: 'The distribution',
        fixes: 1,
        steps: [
          'The distribution patches libssl once.',
          'apt upgrade replaces the one shared file; every app that uses it is fixed (after a restart).',
        ],
      }
    case 'snap':
      return {
        actor: 'Each snap’s publisher',
        fixes: apps,
        steps: [
          'Every snap carries its own copy.',
          `${apps} publishers must each rebuild and republish their snap.`,
          'snapd then refreshes each snap automatically.',
        ],
      }
    case 'flatpak':
      return {
        actor: 'The runtime maintainers',
        fixes: 1,
        steps: [
          'libssl lives in the shared runtime, so its maintainers update the runtime once.',
          'Every app on that runtime is fixed. Anything an app bundles itself is still its publisher’s job.',
        ],
      }
  }
}

export const OTHER_FORMATS = [
  {
    name: 'AppImage',
    note: 'A single executable file you download and run: no installation, no sandbox by default.',
  },
  {
    name: 'Nix and Guix',
    note: 'A different model: each package in its own store path, for reproducibility.',
  },
]
