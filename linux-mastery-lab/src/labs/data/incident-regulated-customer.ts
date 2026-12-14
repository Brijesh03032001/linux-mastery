import type { LabMeta } from '../types'
import type { LabDefinition } from '../lab-types'
import type { Probe } from '@/engine/lab-api'

export const meta: LabMeta = {
  id: 'incident-regulated-customer',
  title: 'The regulated customer: an audit',
  lesson: 'security-and-compliance/fips',
  kind: 'incident',
  difficulty: 'advanced',
  minutes: 20,
  objective:
    'Collect the evidence a federal customer will ask about: FIPS mode, how the binary is linked, its base image, its licences, and the isolation you recommend.',
  caseStudy: 'case-studies/regulated-customer',
  order: 6,
}

const H = '/home/learner'
const APP = '/opt/analytics'

const DOCKERFILE = `# Build stage omitted: the binary is built with CGO_ENABLED=0
FROM scratch
COPY bin/analyzer /analyzer
ENTRYPOINT ["/analyzer"]
`

const LICENSES: Record<string, string> = {
  'github.com/acme/fastcsv': `
                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/
`,
  'github.com/example/geo': `
                    GNU GENERAL PUBLIC LICENSE
                       Version 3, 29 June 2007
`,
  'golang.org/x/text': `Copyright (c) 2009 The Go Authors. All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:
`,
}

function findings(p: Probe): Record<string, string> {
  const out: Record<string, string> = {}
  for (const line of (p.read(`${H}/audit/findings.txt`) ?? '').split('\n')) {
    const m = /^\s*([a-z_]+)\s*=\s*(.*?)\s*$/i.exec(line)
    if (m) out[(m[1] as string).toLowerCase()] = m[2] as string
  }
  return out
}

export const lab: LabDefinition = {
  story:
    'A software company wants to sell its analysis service to a US federal agency that requires FIPS-validated cryptography. The service is a Go binary, statically linked, shipped as a container image built `FROM scratch`, and the company proposes to run it in a shared multi-tenant cluster. One of its libraries is GPL-licensed, another Apache 2.0.\n\nYou are on the company’s Ubuntu build server, **build01**, where the release lives in `/opt/analytics`. Before anyone argues about remedies, the customer wants facts. Record them in `~/audit/findings.txt` as `key=value` lines.',
  tasks: [
    '`fips_enabled=`: the value the kernel reports for FIPS mode on this server (0 or 1).',
    '`linkage=`: how `/opt/analytics/bin/analyzer` is linked: `static` or `dynamic`.',
    '`base_image=`: the image the container is built from.',
    '`gpl_components=`: the GPL-licensed library, by its directory name under `third_party/` (comma-separated if several).',
    '`isolation=`: your recommendation for this customer: `shared-cluster` or `dedicated-vm`.',
  ],
  setup(b) {
    b.hostname('build01')
    b.user('learner', { groups: ['adm', 'sudo'] })
    b.dir(`${APP}/bin`)
    b.file(`${APP}/bin/analyzer`, '\x7fELF:labbinary\nlinkage=static-go\n', { mode: 0o755 })
    b.file(`${APP}/Dockerfile`, DOCKERFILE)
    b.file(`${APP}/VERSION`, '4.2.0\n')
    for (const [lib, text] of Object.entries(LICENSES)) b.file(`${APP}/third_party/${lib}/LICENSE`, text)
    b.file(
      `${APP}/README`,
      'analyzer: data-analysis service.\nThird-party licences are under third_party/<module path>/LICENSE.\n',
    )
    b.dir(`${H}/audit`, { owner: 'learner' })
    b.file(`${H}/audit/findings.txt`, '# key=value, one per line\n', { owner: 'learner' })
    b.login('learner')
  },
  hints: [
    'FIPS mode is a kernel setting you can read from `/proc/sys/crypto`. `file` and `ldd` tell you how a binary is linked. The Dockerfile names the base image. Licence texts are under `/opt/analytics/third_party`.',
    '`cat /proc/sys/crypto/fips_enabled`; `file /opt/analytics/bin/analyzer` says “statically linked” and `ldd` says “not a dynamic executable”; `head -2 /opt/analytics/Dockerfile`; `grep -rl "GNU GENERAL PUBLIC LICENSE" /opt/analytics/third_party`. Containers share the host kernel, which matters for a federal customer.',
    'Append each answer with `echo "key=value" >> ~/audit/findings.txt` (or edit the file in the Files panel): `fips_enabled=0`, `linkage=static`, `base_image=scratch`, `gpl_components=github.com/example/geo`, `isolation=dedicated-vm`.',
  ],
  checks: [
    {
      id: 'fips',
      label: 'fips_enabled matches what the kernel reports',
      test: (p) => findings(p).fips_enabled === p.sysctl('crypto.fips_enabled'),
    },
    {
      id: 'linkage',
      label: 'linkage records that analyzer is statically linked',
      test: (p) => findings(p).linkage?.toLowerCase() === 'static',
    },
    {
      id: 'base',
      label: 'base_image names the image from the Dockerfile',
      test: (p) => findings(p).base_image?.toLowerCase() === 'scratch',
    },
    {
      id: 'gpl',
      label: 'gpl_components names exactly the GPL library',
      test: (p) => {
        const list = (findings(p).gpl_components ?? '')
          .split(/[,\s]+/)
          .filter(Boolean)
          .map((x) => x.replace(/\/$/, '').replace(/^.*third_party\//, ''))
        return list.length === 1 && list[0] === 'github.com/example/geo'
      },
    },
    {
      id: 'isolation',
      label: 'isolation recommends dedicated VMs over a shared cluster',
      test: (p) => findings(p).isolation?.toLowerCase() === 'dedicated-vm',
    },
  ],
  solution: [
    {
      command: 'cat /proc/sys/crypto/fips_enabled',
      why: '`0`: the kernel is not in FIPS mode. On Ubuntu that comes from Ubuntu Pro (`pro enable fips`) and a reboot.',
    },
    {
      command: 'echo "fips_enabled=0" >> ~/audit/findings.txt',
      why: 'Record it exactly as the kernel reports it.',
    },
    {
      command: 'file /opt/analytics/bin/analyzer',
      why: '`statically linked`: the binary carries its own copy of every library, including Go’s crypto, which is not a validated module.',
    },
    {
      command: 'ldd /opt/analytics/bin/analyzer',
      why: '`not a dynamic executable`: it cannot use the system’s FIPS-validated OpenSSL even on a FIPS host.',
    },
    { command: 'echo "linkage=static" >> ~/audit/findings.txt', why: 'The core FIPS problem.' },
    {
      command: 'head -2 /opt/analytics/Dockerfile',
      why: '`FROM scratch`: the image has no system crypto libraries at all.',
    },
    { command: 'echo "base_image=scratch" >> ~/audit/findings.txt', why: 'Recorded.' },
    {
      command: 'grep -rl "GNU GENERAL PUBLIC LICENSE" /opt/analytics/third_party',
      why: 'Only `github.com/example/geo`. Shipping a binary that includes it is distribution, which brings GPL obligations for the combined work.',
    },
    {
      command: 'echo "gpl_components=github.com/example/geo" >> ~/audit/findings.txt',
      why: 'The Apache 2.0 library is permissive and needs only its notices kept.',
    },
    {
      command: 'echo "isolation=dedicated-vm" >> ~/audit/findings.txt',
      why: 'Containers share the host kernel; for a federal customer, dedicated VMs (containers inside them if you like) give stronger isolation and clearer FIPS evidence.',
    },
    { command: 'cat ~/audit/findings.txt', why: 'The evidence, ready for the review.' },
  ],
  learned:
    'FIPS 140 validates cryptographic modules, not applications: “compliant” means every piece of cryptography goes through a validated module running in approved mode. `/proc/sys/crypto/fips_enabled` shows the kernel’s mode. A statically linked binary embeds its own crypto and bypasses the system’s validated libraries, and a `FROM scratch` image has none to use, so both host and image must be fixed. Licences meet here too: Apache 2.0 is permissive, while distributing a binary that includes GPL code brings GPL obligations. For strong isolation between customers, prefer dedicated VMs over a shared kernel.',
  wrongAttempts: [
    {
      label: 'reports FIPS as enabled without checking',
      commands: [
        'echo "fips_enabled=1" >> ~/audit/findings.txt',
        'echo "linkage=static" >> ~/audit/findings.txt',
        'echo "base_image=scratch" >> ~/audit/findings.txt',
        'echo "gpl_components=github.com/example/geo" >> ~/audit/findings.txt',
        'echo "isolation=dedicated-vm" >> ~/audit/findings.txt',
      ],
    },
    {
      label: 'lists the Apache library as GPL too',
      commands: [
        'echo "fips_enabled=0" >> ~/audit/findings.txt',
        'echo "linkage=static" >> ~/audit/findings.txt',
        'echo "base_image=scratch" >> ~/audit/findings.txt',
        'echo "gpl_components=github.com/example/geo,github.com/acme/fastcsv" >> ~/audit/findings.txt',
        'echo "isolation=dedicated-vm" >> ~/audit/findings.txt',
      ],
    },
    {
      label: 'keeps the shared multi-tenant cluster',
      commands: [
        'echo "fips_enabled=0" >> ~/audit/findings.txt',
        'echo "linkage=static" >> ~/audit/findings.txt',
        'echo "base_image=scratch" >> ~/audit/findings.txt',
        'echo "gpl_components=github.com/example/geo" >> ~/audit/findings.txt',
        'echo "isolation=shared-cluster" >> ~/audit/findings.txt',
      ],
    },
    {
      label: 'assumes the binary is dynamically linked',
      commands: [
        'echo "fips_enabled=0" >> ~/audit/findings.txt',
        'echo "linkage=dynamic" >> ~/audit/findings.txt',
        'echo "base_image=scratch" >> ~/audit/findings.txt',
        'echo "gpl_components=github.com/example/geo" >> ~/audit/findings.txt',
        'echo "isolation=dedicated-vm" >> ~/audit/findings.txt',
      ],
    },
  ],
  files: ['/home/learner/audit/findings.txt', '/opt/analytics/Dockerfile'],
}
