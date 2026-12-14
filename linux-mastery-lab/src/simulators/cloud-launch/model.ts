// Launching a cloud instance. The launch sequence follows Lesson 8.2, section 2 ("What really
// happens when you launch one"); the cloud-init stages (local, network, config, final), their
// responsibilities, the datasource and the metadata service follow Lesson 8.3. SSH outcomes use
// the exact messages of Case Study 4, checked in protocol order: reach the machine, find the
// service, trust the server, prove who you are.

export const PUBLIC_IP = '203.0.113.10'
/** Your laptop's address, from a documentation range (illustrative). */
export const MY_IP = '198.51.100.7'
export const METADATA_ADDRESS = '169.254.169.254'
export const DATASOURCE = 'EC2'

export type Arch = 'amd64' | 'arm64'
export type ImageId = 'ubuntu-amd64' | 'ubuntu-arm64'
export type TypeId = 'x86-small' | 'arm-small'
export type KeyPairId = 'mykey' | 'old-key'
export type SshRuleId = 'my-ip' | 'anywhere' | 'none'
export type UserDataId = 'cloud-config' | 'none' | 'broken'
export type LoginUser = 'ubuntu' | 'ec2-user'

export interface Option<T extends string> {
  id: T
  label: string
  detail: string
}

export const IMAGES: (Option<ImageId> & { arch: Arch })[] = [
  {
    id: 'ubuntu-amd64',
    label: 'Ubuntu 24.04 LTS, amd64',
    arch: 'amd64',
    detail: 'Official Ubuntu cloud image for x86-64. Default user: ubuntu.',
  },
  {
    id: 'ubuntu-arm64',
    label: 'Ubuntu 24.04 LTS, arm64',
    arch: 'arm64',
    detail: 'The same release built for Arm. Default user: ubuntu.',
  },
]

export const INSTANCE_TYPES: (Option<TypeId> & { arch: Arch })[] = [
  {
    id: 'x86-small',
    label: 'General purpose, x86-64',
    arch: 'amd64',
    detail: '2 vCPUs, 4 GiB RAM (illustrative).',
  },
  {
    id: 'arm-small',
    label: 'General purpose, Arm',
    arch: 'arm64',
    detail: '2 vCPUs, 4 GiB RAM, for example Graviton (illustrative).',
  },
]

export const KEY_PAIRS: Option<KeyPairId>[] = [
  { id: 'mykey', label: 'mykey', detail: 'You hold its private key, mykey.pem.' },
  {
    id: 'old-key',
    label: 'old-laptop-key',
    detail: 'A different key pair. Its private key is not on this laptop.',
  },
]

export const SSH_RULES: Option<SshRuleId>[] = [
  { id: 'my-ip', label: 'Allow TCP 22 from my IP', detail: `Source ${MY_IP}/32 (illustrative).` },
  {
    id: 'anywhere',
    label: 'Allow TCP 22 from anywhere',
    detail: 'Source 0.0.0.0/0. It works, but the whole internet can try.',
  },
  { id: 'none', label: 'No rule for port 22', detail: 'The security group drops SSH packets.' },
]

export const CLOUD_CONFIG = `#cloud-config
hostname: web-01
packages:
  - nginx
runcmd:
  - systemctl enable --now nginx`

/** The same document with one line indented by a single space: it is no longer valid YAML. */
export const BROKEN_CLOUD_CONFIG = `#cloud-config
hostname: web-01
packages:
  - nginx
 runcmd:
  - systemctl enable --now nginx`

export const USER_DATA: (Option<UserDataId> & { text: string })[] = [
  {
    id: 'cloud-config',
    label: '#cloud-config: install nginx',
    detail:
      'Lesson 8.3’s example without its users: block. Listing users: replaces the default ubuntu user unless "- default" is included, so it is left out here.',
    text: CLOUD_CONFIG,
  },
  {
    id: 'none',
    label: 'None',
    detail: 'cloud-init still applies the metadata: hostname, network and your SSH key.',
    text: '',
  },
  {
    id: 'broken',
    label: '#cloud-config with a YAML error',
    detail: 'One line is indented by a single space, so the YAML does not parse.',
    text: BROKEN_CLOUD_CONFIG,
  },
]

export const LOGIN_USERS: Option<LoginUser>[] = [
  { id: 'ubuntu', label: 'ubuntu', detail: 'The default user on Ubuntu images.' },
  { id: 'ec2-user', label: 'ec2-user', detail: 'The default user on Amazon Linux, not Ubuntu.' },
]

export interface LaunchConfig {
  image: ImageId
  type: TypeId
  keyPair: KeyPairId
  sshRule: SshRuleId
  userData: UserDataId
  loginUser: LoginUser
  /** known_hosts already holds a key for this IP from an earlier instance */
  staleKnownHost: boolean
}

export const DEFAULT_CONFIG: LaunchConfig = {
  image: 'ubuntu-amd64',
  type: 'x86-small',
  keyPair: 'mykey',
  sshRule: 'my-ip',
  userData: 'cloud-config',
  loginUser: 'ubuntu',
  staleKnownHost: false,
}

export const sshCommand = (c: LaunchConfig) => `ssh -i mykey.pem ${c.loginUser}@${PUBLIC_IP}`

// ---------------------------------------------------------------------------------------------
// Placement

export interface Host {
  id: string
  arch: Arch
  /** Share of the host's capacity already in use, percent (illustrative) */
  used: number
}

export const HOSTS: Host[] = [
  { id: 'host-a', arch: 'amd64', used: 100 },
  { id: 'host-b', arch: 'amd64', used: 55 },
  { id: 'host-c', arch: 'arm64', used: 100 },
  { id: 'host-d', arch: 'arm64', used: 40 },
]

export const archOf = (c: LaunchConfig) => ({
  image: IMAGES.find((i) => i.id === c.image)!.arch,
  type: INSTANCE_TYPES.find((t) => t.id === c.type)!.arch,
})

/** The first host of the right architecture with spare capacity. */
export function pickHost(c: LaunchConfig): Host | null {
  const arch = archOf(c).type
  return HOSTS.find((h) => h.arch === arch && h.used < 100) ?? null
}

// ---------------------------------------------------------------------------------------------
// The launch timeline

export type CiStage = 'local' | 'network' | 'config' | 'final'

export const CI_STAGES: { id: CiStage; title: string; does: string }[] = [
  {
    id: 'local',
    title: 'local',
    does: 'Early, before the network is up: detect the datasource, apply local settings',
  },
  {
    id: 'network',
    title: 'network (init)',
    does: 'After networking is up: fetch metadata and user data, write network configuration',
  },
  { id: 'config', title: 'config', does: 'Configuration modules: users, SSH keys, apt settings, files' },
  { id: 'final', title: 'final', does: 'Last: your scripts and commands, package installs, anything slow' },
]

export type EventId =
  | 'request'
  | 'rejected'
  | 'schedule'
  | 'create-vm'
  | 'boot'
  | 'ci-local'
  | 'ci-network'
  | 'ci-config'
  | 'sshd'
  | 'ci-final'
  | 'done'

export type CiStatus = 'not started' | 'running' | 'done'
export type Nginx = 'not requested' | 'waiting' | 'installing' | 'running' | 'not installed'

export interface InstanceState {
  host: string | null
  vm: boolean
  booted: boolean
  networkUp: boolean
  datasource: string | null
  metadata: boolean
  keyInstalled: boolean
  sshd: boolean
  ci: CiStatus
  ciStage: CiStage | null
  ciDone: CiStage[]
  hostname: 'not set' | 'from metadata' | 'web-01'
  nginx: Nginx
  /** The user data could not be parsed */
  userDataProblem: boolean
}

export interface LaunchEvent {
  id: EventId
  /** Where it happens */
  where: 'you' | 'control plane' | 'hypervisor host' | 'VM' | 'cloud-init'
  title: string
  detail: string
  /** Seconds after you click Launch (illustrative) */
  t: number
  state: InstanceState
}

const BLANK: InstanceState = {
  host: null,
  vm: false,
  booted: false,
  networkUp: false,
  datasource: null,
  metadata: false,
  keyInstalled: false,
  sshd: false,
  ci: 'not started',
  ciStage: null,
  ciDone: [],
  hostname: 'not set',
  nginx: 'not requested',
  userDataProblem: false,
}

export function launchEvents(c: LaunchConfig): LaunchEvent[] {
  const arch = archOf(c)
  const ud = c.userData
  const key = KEY_PAIRS.find((k) => k.id === c.keyPair)!.label
  const events: LaunchEvent[] = []
  let s: InstanceState = { ...BLANK, nginx: ud === 'none' ? 'not requested' : 'waiting' }
  const push = (
    id: EventId,
    where: LaunchEvent['where'],
    t: number,
    title: string,
    detail: string,
    patch: Partial<InstanceState> = {},
  ) => {
    s = { ...s, ...patch }
    events.push({ id, where, t, title, detail, state: s })
  }

  push(
    'request',
    'you',
    0,
    'You click Launch',
    `The cloud API receives your choices: the image, the instance type, the key pair (${key}), the network with its security group, and the user data.`,
  )
  if (arch.image !== arch.type) {
    push(
      'rejected',
      'control plane',
      1,
      'The launch is refused',
      `The image is built for ${arch.image}, but the instance type is ${arch.type}. An image is built for one CPU architecture, so it would have to be rebuilt or emulated. Here the cloud catches the mismatch at launch; where it is not caught, the instance fails at boot instead, which you would see in the console output (Lesson 8.3).`,
    )
    return events
  }
  const host = pickHost(c)!
  const full = HOSTS.filter((h) => h.arch === arch.type && h.used >= 100).map((h) => h.id)
  push(
    'schedule',
    'control plane',
    1,
    `The control plane places it on ${host.id}`,
    `The cloud’s control plane picks a physical host with spare capacity for a ${arch.type} instance: ${host.id}${full.length ? ` (${full.join(', ')} is full)` : ''}.`,
    { host: host.id },
  )
  push(
    'create-vm',
    'hypervisor host',
    3,
    'The hypervisor creates a virtual machine',
    'The host’s hypervisor creates a VM with the virtual CPUs, memory, disk and network you chose, and its disk is made from the image. At the largest clouds this is KVM-based (AWS Nitro, Google Compute Engine) or Hyper-V (Azure).',
    { vm: true },
  )
  push(
    'boot',
    'VM',
    8,
    'The VM boots its own kernel',
    'Like a normal computer: firmware, bootloader, kernel, then systemd as PID 1. This is what makes it a VM and not a container: it has a kernel of its own.',
    { booted: true },
  )
  push(
    'ci-local',
    'cloud-init',
    12,
    'cloud-init: local stage',
    `Early, before the network is up. cloud-init detects the datasource, here ${DATASOURCE}, and applies local settings.`,
    { ci: 'running', ciStage: 'local', datasource: DATASOURCE },
  )
  push(
    'ci-network',
    'cloud-init',
    16,
    'cloud-init: network stage',
    `Networking is up. cloud-init fetches the metadata (instance ID, hostname, network configuration, your public SSH key) and your user data from the metadata service at ${METADATA_ADDRESS}, and writes the network configuration.${
      ud === 'broken'
        ? ' Your user data arrives, but it is not valid YAML, so cloud-init cannot use it.'
        : ud === 'none'
          ? ' There is no user data.'
          : ''
    }`,
    {
      ciStage: 'network',
      ciDone: ['local'],
      networkUp: true,
      metadata: true,
      userDataProblem: ud === 'broken',
    },
  )
  push(
    'ci-config',
    'cloud-init',
    22,
    'cloud-init: config stage',
    `Configuration modules: users, SSH keys, apt settings, files. The public key of ${key}, from the metadata, goes into /home/ubuntu/.ssh/authorized_keys.${
      ud === 'cloud-config'
        ? ' The hostname becomes web-01, from your user data.'
        : ud === 'broken'
          ? ' The default user and your key are still set up: they come from the image’s defaults and the metadata, not from your user data.'
          : ''
    }`,
    {
      ciStage: 'config',
      ciDone: ['local', 'network'],
      keyInstalled: true,
      hostname: ud === 'cloud-config' ? 'web-01' : 'from metadata',
    },
  )
  push(
    'sshd',
    'VM',
    24,
    'sshd accepts logins on port 22',
    'SSH works from here on, although cloud-init has not finished: it still has its final stage to run. A successful login does not prove the instance is ready.',
    { sshd: true },
  )
  const slow = ud === 'cloud-config'
  push(
    'ci-final',
    'cloud-init',
    26,
    'cloud-init: final stage',
    slow
      ? 'Last and slowest: your scripts and commands, package installs. It is installing nginx now. You can already log in, so wait with cloud-init status --wait before deploying.'
      : ud === 'broken'
        ? 'Last: scripts, commands and package installs. Your packages and commands do not run, because the configuration could not be read.'
        : 'Last: scripts, commands and package installs. Your user data asks for nothing, so it is quick.',
    { ciStage: 'final', ciDone: ['local', 'network', 'config'], nginx: slow ? 'installing' : s.nginx },
  )
  push(
    'done',
    'cloud-init',
    slow ? 58 : 30,
    ud === 'broken'
      ? 'cloud-init has finished, without your configuration'
      : 'cloud-init status: done. The instance is ready',
    ud === 'broken'
      ? 'The instance runs and you can log in, but nginx is not installed and the hostname did not come from your user data. This is an initialisation problem: check cloud-init status --long and /var/log/cloud-init.log.'
      : slow
        ? 'All four stages have run. nginx is installed and running.'
        : 'All four stages have run.',
    {
      ci: 'done',
      ciStage: null,
      ciDone: ['local', 'network', 'config', 'final'],
      nginx: slow ? 'running' : ud === 'broken' ? 'not installed' : s.nginx,
    },
  )
  return events
}

// ---------------------------------------------------------------------------------------------
// Trying ssh at a moment in the timeline

export interface TermLine {
  kind: 'cmd' | 'out' | 'err' | 'note'
  text: string
}

export type SshOutcome = 'no-instance' | 'timeout' | 'refused' | 'hostkey' | 'publickey' | 'ok'

export interface SshResult {
  outcome: SshOutcome
  lines: TermLine[]
  /** The matching attempt in Case Study 4, if any */
  caseAttempt: 1 | 2 | 3 | 4 | null
  why: string
}

export const MESSAGES = {
  timeout: `ssh: connect to host ${PUBLIC_IP} port 22: Connection timed out`,
  refused: `ssh: connect to host ${PUBLIC_IP} port 22: Connection refused`,
  hostkey: 'WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!',
  publickey: (user: string) => `${user}@${PUBLIC_IP}: Permission denied (publickey).`,
} as const

export function sshAt(c: LaunchConfig, events: LaunchEvent[], index: number): SshResult {
  const e = events[Math.max(0, Math.min(index, events.length - 1))]
  const s = e?.state ?? BLANK
  const cmd: TermLine = { kind: 'cmd', text: sshCommand(c) }
  if (!s.vm) {
    return {
      outcome: 'no-instance',
      lines: [
        {
          kind: 'note',
          text:
            e?.id === 'rejected'
              ? 'The launch was refused: there is no instance to connect to.'
              : 'The instance does not exist yet: nothing has that address.',
        },
      ],
      caseAttempt: null,
      why:
        e?.id === 'rejected'
          ? 'Nothing was launched. Fix the image or instance type and launch again.'
          : 'Wait for the VM to be created and booted.',
    }
  }
  if (c.sshRule === 'none') {
    return {
      outcome: 'timeout',
      lines: [cmd, { kind: 'err', text: MESSAGES.timeout }],
      caseAttempt: 1,
      why: 'The security group has no inbound rule for TCP port 22, so the packets are dropped before they reach the instance. Add a rule for port 22 from your IP.',
    }
  }
  if (!s.networkUp) {
    return {
      outcome: 'timeout',
      lines: [cmd, { kind: 'err', text: MESSAGES.timeout }],
      caseAttempt: 1,
      why: 'The VM is still booting and its network is not up, so nothing answers on its address yet.',
    }
  }
  if (!s.sshd) {
    return {
      outcome: 'refused',
      lines: [cmd, { kind: 'err', text: MESSAGES.refused }],
      caseAttempt: 2,
      why: 'The VM answers, but sshd is not accepting connections yet: cloud-init is still running. Case Study 4 warns that sshd may not be up yet.',
    }
  }
  if (c.staleKnownHost) {
    return {
      outcome: 'hostkey',
      lines: [
        cmd,
        { kind: 'err', text: MESSAGES.hostkey },
        { kind: 'note', text: 'SSH shows the new key’s fingerprint and refuses to connect.' },
      ],
      caseAttempt: 4,
      why: `known_hosts holds a key for ${PUBLIC_IP} from an earlier instance; this new instance reused the IP with new host keys. Verify the new fingerprint another way, then run ssh-keygen -R ${PUBLIC_IP}.`,
    }
  }
  if (c.keyPair !== 'mykey' || c.loginUser !== 'ubuntu') {
    return {
      outcome: 'publickey',
      lines: [cmd, { kind: 'err', text: MESSAGES.publickey(c.loginUser) }],
      caseAttempt: 3,
      why:
        c.keyPair !== 'mykey'
          ? 'The instance was launched with a different key pair, so mykey.pem’s public key is not in authorized_keys.'
          : 'On Ubuntu images the user is ubuntu; ec2-user is Amazon Linux’s. A wrong user name fails the same way as a wrong key.',
    }
  }
  const lines: TermLine[] = [
    cmd,
    {
      kind: 'note',
      text: 'A new host: SSH shows its host key fingerprint and asks whether to trust it. You answer yes.',
    },
    { kind: 'note', text: 'Logged in as ubuntu.' },
  ]
  if (s.ci === 'running') {
    lines.push({ kind: 'cmd', text: 'cloud-init status' }, { kind: 'out', text: 'status: running' })
  } else if (s.userDataProblem) {
    lines.push({
      kind: 'note',
      text: 'cloud-init has finished but reports a problem with your user data: see cloud-init status --long.',
    })
  } else {
    lines.push({ kind: 'cmd', text: 'cloud-init status' }, { kind: 'out', text: 'status: done' })
  }
  return {
    outcome: 'ok',
    lines,
    caseAttempt: null,
    why:
      s.ci === 'running'
        ? 'You are in, but cloud-init is still running. Being able to log in does not mean the instance is ready.'
        : s.userDataProblem
          ? 'You are in, but your user data was not applied. Look in /var/log/cloud-init.log.'
          : 'You are in, and the instance is fully initialised.',
  }
}

// ---------------------------------------------------------------------------------------------
// Where to look (Lesson 8.3, section 5)

export type TroubleStage = 'launch' | 'boot' | 'init' | 'app'

export const TROUBLE_STAGES: { id: TroubleStage; title: string; symptoms: string; look: string }[] = [
  {
    id: 'launch',
    title: 'Launch',
    symptoms: 'No instance, or "failed" in the console. Quota, capacity, wrong image, key or network.',
    look: 'Cloud console and API events. Provider limits.',
  },
  {
    id: 'boot',
    title: 'Boot',
    symptoms: 'Never reaches the network, no SSH, instance status checks fail.',
    look: 'Console output or serial console: bootloader and kernel messages.',
  },
  {
    id: 'init',
    title: 'Initialisation',
    symptoms: 'You can log in, but the user is missing, the key does not work, scripts did not run.',
    look: 'cloud-init status --long, /var/log/cloud-init.log, /var/log/cloud-init-output.log, cloud-init analyze show.',
  },
  {
    id: 'app',
    title: 'Application',
    symptoms: 'The system is fine but the service is not working.',
    look: 'systemctl status, journalctl -u service, application logs.',
  },
]

/** The Lesson 8.3 stage where a problem caused by these choices would show up, if any. */
export function troubleStage(c: LaunchConfig): TroubleStage | null {
  const arch = archOf(c)
  if (arch.image !== arch.type) return 'launch'
  if (c.userData === 'broken') return 'init'
  return null
}

// ---------------------------------------------------------------------------------------------
// The interview answer (Lesson 8.2)

export const INSTANCE_ANSWER = {
  question: 'When you launch an instance in a cloud, are you launching a virtual machine or a container?',
  short: 'A virtual machine.',
  full: 'In the main compute services of the big clouds (AWS EC2, Google Compute Engine, Azure Virtual Machines, OpenStack Nova), an instance is a virtual machine running on the provider’s hypervisor.',
  why: 'The provider is running strangers’ workloads side by side on the same physical servers, so it needs the strong, hardware-enforced isolation that a VM gives. Sharing one kernel between different customers is a much riskier boundary.',
  nuance:
    'A VM by default, sometimes bare metal, and containers are sold as a separate service, typically running on top of VMs or microVMs.',
  proof:
    'Evidence: its own kernel (uname -r), systemd as PID 1, a bootloader, virtual hardware (lscpu, systemd-detect-virt, dmidecode), and you can load kernel modules.',
} as const
