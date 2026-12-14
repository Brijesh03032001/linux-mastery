// What one process can see and do as kernel isolation features are switched on. Lesson 8.1:
// a container is an ordinary process wrapped in three kinds of kernel features, namespaces
// (what it can SEE), cgroups (what it can USE) and security layers (what it is ALLOWED to do).
// The namespace types are exactly the eight the lesson lists; what each one isolates is the
// "Isolates" column of namespaces(7). Whatever is switched on, the kernel stays the host's.

export type NamespaceId = 'pid' | 'net' | 'mnt' | 'uts' | 'ipc' | 'user' | 'cgroup' | 'time'
export type LimitId = 'cpu' | 'memory' | 'pids' | 'io'
export type SecurityId = 'capabilities' | 'seccomp' | 'lsm'
export type Group = 'ns' | 'limits' | 'security'

export interface Feature<T extends string> {
  id: T
  label: string
  short: string
  /** What it isolates or controls */
  isolates: string
  note: string
}

export const NAMESPACES: Feature<NamespaceId>[] = [
  {
    id: 'pid',
    label: 'PID namespace',
    short: 'pid',
    isolates: 'Process IDs',
    note: 'Its own process tree, where its main process is PID 1.',
  },
  {
    id: 'net',
    label: 'Network namespace',
    short: 'net',
    isolates: 'Network devices, stacks, ports, etc.',
    note: 'Its own network stack, interfaces, IP addresses and ports.',
  },
  {
    id: 'mnt',
    label: 'Mount namespace',
    short: 'mnt',
    isolates: 'Mount points',
    note: 'Its own filesystem view.',
  },
  {
    id: 'uts',
    label: 'UTS namespace',
    short: 'uts',
    isolates: 'Hostname and NIS domain name',
    note: 'Its own hostname.',
  },
  {
    id: 'ipc',
    label: 'IPC namespace',
    short: 'ipc',
    isolates: 'System V IPC, POSIX message queues',
    note: 'Its own shared memory segments, semaphores and message queues.',
  },
  {
    id: 'user',
    label: 'User namespace',
    short: 'user',
    isolates: 'User and group IDs',
    note: 'Maps root inside the container to an unprivileged user on the host.',
  },
  {
    id: 'cgroup',
    label: 'Cgroup namespace',
    short: 'cgroup',
    isolates: 'Cgroup root directory',
    note: 'Its own control group appears as the root of the hierarchy it sees.',
  },
  {
    id: 'time',
    label: 'Time namespace',
    short: 'time',
    isolates: 'Boot and monotonic clocks',
    note: 'Its own offsets for the boot-time and monotonic clocks. The wall-clock time is not namespaced.',
  },
]

export const LIMITS: Feature<LimitId>[] = [
  {
    id: 'cpu',
    label: 'CPU limit',
    short: 'cpu',
    isolates: 'CPU time',
    note: 'At most 1 CPU’s worth of time (illustrative), set in cpu.max.',
  },
  {
    id: 'memory',
    label: 'Memory limit',
    short: 'mem',
    isolates: 'Memory',
    note: 'At most 512 MiB (illustrative), set in memory.max. Exceeding it triggers the OOM killer.',
  },
  {
    id: 'pids',
    label: 'Process-count limit',
    short: 'pids',
    isolates: 'Number of processes',
    note: 'At most 100 processes (illustrative), set in pids.max.',
  },
  {
    id: 'io',
    label: 'I/O limit',
    short: 'io',
    isolates: 'Disk I/O',
    note: 'Disk bandwidth capped (illustrative), set in io.max.',
  },
]

export const SECURITY: Feature<SecurityId>[] = [
  {
    id: 'capabilities',
    label: 'Dropped capabilities',
    short: 'caps',
    isolates: 'Root’s privileges',
    note: 'Root inside keeps only a reduced set of privileges. For example, it can no longer load kernel modules.',
  },
  {
    id: 'seccomp',
    label: 'seccomp filter',
    short: 'seccomp',
    isolates: 'System calls',
    note: 'System calls outside an allowed list fail.',
  },
  {
    id: 'lsm',
    label: 'AppArmor or SELinux profile',
    short: 'LSM',
    isolates: 'Mandatory access rules',
    note: 'A profile can deny files and operations even when ordinary permissions allow them.',
  },
]

export interface Config {
  ns: Record<NamespaceId, boolean>
  limits: Record<LimitId, boolean>
  security: Record<SecurityId, boolean>
}

const all = <T extends string>(list: Feature<T>[], v: boolean) =>
  Object.fromEntries(list.map((f) => [f.id, v])) as Record<T, boolean>

export function makeConfig(
  on: { ns?: NamespaceId[]; limits?: LimitId[]; security?: SecurityId[] } = {},
): Config {
  const c: Config = { ns: all(NAMESPACES, false), limits: all(LIMITS, false), security: all(SECURITY, false) }
  on.ns?.forEach((id) => (c.ns[id] = true))
  on.limits?.forEach((id) => (c.limits[id] = true))
  on.security?.forEach((id) => (c.security[id] = true))
  return c
}

export function toggle(c: Config, group: Group, id: string): Config {
  if (group === 'ns') return { ...c, ns: { ...c.ns, [id]: !c.ns[id as NamespaceId] } }
  if (group === 'limits') return { ...c, limits: { ...c.limits, [id]: !c.limits[id as LimitId] } }
  return { ...c, security: { ...c.security, [id]: !c.security[id as SecurityId] } }
}

export function featureOf(group: Group, id: string): Feature<string> | undefined {
  const list: Feature<string>[] = group === 'ns' ? NAMESPACES : group === 'limits' ? LIMITS : SECURITY
  return list.find((f) => f.id === id)
}

/** Illustrative values (not measurements) used in the views. */
export const ILLUSTRATIVE = {
  hostPid: 4242,
  hostName: 'host-01',
  containerName: 'app-1',
  hostIp: '10.0.1.25/24',
  containerIp: '172.17.0.2/16',
  hostKernel: '6.8.0-49-generic',
  mappedUid: 100000,
} as const

export interface ViewItem {
  id: NamespaceId | 'kernel'
  label: string
  /** A command you could run to look at this */
  probe: string
  value: string
  detail: string
  /** True when this view is private to the process */
  isolated: boolean
}

const I = ILLUSTRATIVE

/** What the process sees, one row per namespace type plus the kernel, which never changes. */
export function processView(c: Config): ViewItem[] {
  const v = (
    id: NamespaceId,
    label: string,
    probe: string,
    shared: [string, string],
    own: [string, string],
  ): ViewItem => {
    const on = c.ns[id]
    const [value, detail] = on ? own : shared
    return { id, label, probe, value, detail, isolated: on }
  }
  return [
    v(
      'pid',
      'Processes',
      'ps -e',
      [
        `Every process on the host: systemd as PID 1, sshd, cron, other containers, and itself as PID ${I.hostPid}`,
        'It shares the host’s process IDs, so it can see everything running on the machine.',
      ],
      [
        'Only its own tree: itself as PID 1, plus its children',
        `On the host, ps still lists it as an ordinary process with PID ${I.hostPid}. The kernel just shows it a different view.`,
      ],
    ),
    v(
      'net',
      'Network',
      'ip addr',
      [
        `The host’s interfaces: lo and eth0 ${I.hostIp}, and the host’s ports`,
        'It shares the host’s network stack: a port it opens is a port on the host.',
      ],
      [
        `Its own stack: lo, and eth0 ${I.containerIp}`,
        'A new network namespace starts with only a loopback interface. The runtime adds one end of a virtual Ethernet pair, connected to a bridge on the host behind NAT (Lesson 7.1).',
      ],
    ),
    v(
      'mnt',
      'Filesystem',
      'mount',
      [
        'The host’s mount tree: / is the host’s root filesystem',
        'It sees the same mounts as the host, including /etc and /home.',
      ],
      [
        'Its own mount tree: / is the image’s read-only layers plus a thin writable layer (overlayfs)',
        'Host files are out of view unless the runtime mounts them in.',
      ],
    ),
    v(
      'uts',
      'Hostname',
      'hostname',
      [`${I.hostName}, the host’s own`, 'Changing it (as root) would change the host’s hostname.'],
      [`${I.containerName}, its own`, 'Changing it leaves the host’s hostname alone.'],
    ),
    v(
      'ipc',
      'Shared memory and queues',
      'ipcs',
      [
        'The host’s System V IPC objects and POSIX message queues',
        'It shares them with every other process on the host, permissions allowing.',
      ],
      ['Its own set, empty at the start', 'Shared memory on the host is out of reach.'],
    ),
    v(
      'user',
      'User IDs',
      'id',
      [
        'UID 0 inside is UID 0 on the host: real root',
        'If it escapes the other isolation, it is root on the host.',
      ],
      [
        `UID 0 inside maps to unprivileged UID ${I.mappedUid} on the host`,
        'It can be root inside, while the host kernel treats it as an ordinary user.',
      ],
    ),
    v(
      'cgroup',
      'Control groups',
      'cat /proc/self/cgroup',
      [
        'The host’s whole cgroup tree, with its own group deep inside it',
        'It can see how the host’s control groups are laid out.',
      ],
      ['Its own cgroup appears as the root, /', 'The rest of the host’s cgroup tree is out of view.'],
    ),
    v(
      'time',
      'Clocks',
      'uptime',
      [
        'The host’s boot-time and monotonic clocks: uptime is the host’s',
        'The wall-clock time is the host’s too.',
      ],
      [
        'Offsets can be applied to its boot-time and monotonic clocks, so its uptime can differ',
        'The wall-clock time is still the host’s: time namespaces do not change it.',
      ],
    ),
    {
      id: 'kernel',
      label: 'Kernel',
      probe: 'uname -r',
      value: `The host’s kernel: ${I.hostKernel}`,
      detail:
        'No namespace changes this. A container has no kernel of its own, so uname -r shows the host’s version.',
      isolated: false,
    },
  ]
}

export interface Ability {
  id: string
  question: string
  /** The answer for this configuration */
  can: boolean
  because: string
  /** Whether a "yes" here is a risk ('risk'), a benefit of isolation ('benefit'), or a fixed fact ('fact') */
  kind: 'risk' | 'benefit' | 'fact'
}

/** What the process can do. Assumes its main process runs as root inside, as many containers do. */
export function abilities(c: Config): Ability[] {
  const { ns, limits, security } = c
  const moduleBlock = security.capabilities
    ? 'The capability to load modules has been dropped.'
    : 'Its root has privileges only inside its user namespace, and loading a kernel module needs them on the host.'
  return [
    {
      id: 'see-host-processes',
      question: 'See the host’s other processes',
      can: !ns.pid,
      because: ns.pid ? 'The PID namespace shows it only its own tree.' : 'It shares the host’s process IDs.',
      kind: 'risk',
    },
    {
      id: 'port-80',
      question: 'Listen on port 80 while the host’s web server also uses port 80',
      can: ns.net,
      because: ns.net
        ? 'Its network namespace has its own ports, so there is no clash.'
        : 'It shares the host’s ports, and port 80 is taken.',
      kind: 'benefit',
    },
    {
      id: 'host-root',
      question: 'Be real root (UID 0) on the host',
      can: !ns.user,
      because: ns.user
        ? 'The user namespace maps its root to an unprivileged host user.'
        : 'Without a user namespace, root inside is root on the host.',
      kind: 'risk',
    },
    {
      id: 'load-module',
      question: 'Load a module into the shared host kernel',
      can: !ns.user && !security.capabilities,
      because:
        !ns.user && !security.capabilities
          ? 'As root with full capabilities it could change the one kernel every container shares. This is why running with --privileged is dangerous.'
          : moduleBlock,
      kind: 'risk',
    },
    {
      id: 'any-syscall',
      question: 'Make any system call the kernel offers',
      can: !security.seccomp,
      because: security.seccomp
        ? 'The seccomp filter allows only a list of system calls; the others fail.'
        : 'No filter: the whole shared kernel interface is open to it.',
      kind: 'risk',
    },
    {
      id: 'mac',
      question: 'Access everything its user and group IDs allow',
      can: !security.lsm,
      because: security.lsm
        ? 'The AppArmor or SELinux profile can deny access even when permissions allow it.'
        : 'Only ordinary permissions apply.',
      kind: 'risk',
    },
    {
      id: 'memory',
      question: 'Use as much memory as the host has',
      can: !limits.memory,
      because: limits.memory
        ? 'Past its memory limit, the OOM killer stops it.'
        : 'No memory limit: it competes with everything else on the host.',
      kind: 'risk',
    },
    {
      id: 'cpu',
      question: 'Keep every CPU on the host busy',
      can: !limits.cpu,
      because: limits.cpu ? 'Its CPU limit caps the time it gets.' : 'No CPU limit.',
      kind: 'risk',
    },
    {
      id: 'fork',
      question: 'Create processes without limit (a fork bomb)',
      can: !limits.pids,
      because: limits.pids
        ? 'New processes fail once it reaches its process limit.'
        : 'No process-count limit.',
      kind: 'risk',
    },
    {
      id: 'disk',
      question: 'Saturate the disk for everyone',
      can: !limits.io,
      because: limits.io ? 'Its I/O limit caps its disk bandwidth.' : 'No I/O limit.',
      kind: 'risk',
    },
    {
      id: 'own-kernel',
      question: 'Run its own kernel, or a Windows or macOS kernel',
      can: false,
      because: 'Never. It is a process on the host’s Linux kernel. That needs a virtual machine.',
      kind: 'fact',
    },
  ]
}

export interface Summary {
  namespaces: number
  limits: number
  security: number
  isolated: NamespaceId[]
  shared: NamespaceId[]
  /** Always true: no switch gives a container its own kernel */
  kernelShared: true
}

export function summarise(c: Config): Summary {
  const isolated = NAMESPACES.filter((n) => c.ns[n.id]).map((n) => n.id)
  return {
    namespaces: isolated.length,
    limits: LIMITS.filter((l) => c.limits[l.id]).length,
    security: SECURITY.filter((s) => c.security[s.id]).length,
    isolated,
    shared: NAMESPACES.filter((n) => !c.ns[n.id]).map((n) => n.id),
    kernelShared: true,
  }
}

export const PRESETS: { id: string; label: string; config: Config; why: string }[] = [
  {
    id: 'process',
    label: 'Plain process',
    config: makeConfig(),
    why: 'An ordinary process on the host: it sees and shares everything, with no limits.',
  },
  {
    id: 'container',
    label: 'Typical container',
    config: makeConfig({
      ns: ['pid', 'net', 'mnt', 'uts', 'ipc', 'cgroup'],
      limits: ['cpu', 'memory'],
      security: ['capabilities', 'seccomp', 'lsm'],
    }),
    why: 'An illustrative application container: the main namespaces, CPU and memory limits, and the three security layers. Without a user namespace, root inside is still root on the host.',
  },
  {
    id: 'hardened',
    label: 'Hardened',
    config: makeConfig({
      ns: ['pid', 'net', 'mnt', 'uts', 'ipc', 'cgroup', 'user'],
      limits: ['cpu', 'memory', 'pids'],
      security: ['capabilities', 'seccomp', 'lsm'],
    }),
    why: 'Adds hardening from Lesson 8.1: a user namespace, so root inside is not root on the host, and a process limit.',
  },
  {
    id: 'all',
    label: 'Everything on',
    config: makeConfig({
      ns: NAMESPACES.map((n) => n.id),
      limits: LIMITS.map((l) => l.id),
      security: SECURITY.map((s) => s.id),
    }),
    why: 'Every namespace the lesson lists, every limit and every security layer. It is still a process on the host kernel.',
  },
]

export function sameConfig(a: Config, b: Config): boolean {
  return (
    NAMESPACES.every((n) => a.ns[n.id] === b.ns[n.id]) &&
    LIMITS.every((l) => a.limits[l.id] === b.limits[l.id]) &&
    SECURITY.every((s) => a.security[s.id] === b.security[s.id])
  )
}

/** Lesson 8.1, section 4 (side by side), the rows this simulator shows. */
export const COMPARISON: { aspect: string; vm: string; container: string }[] = [
  { aspect: 'Virtualizes', vm: 'Hardware', container: 'Operating system' },
  { aspect: 'Kernel', vm: 'Own guest kernel', container: 'Shares the host kernel' },
  {
    aspect: 'Isolation',
    vm: 'Strong (hardware boundary, hypervisor)',
    container: 'Weaker (shared kernel, namespaces)',
  },
  {
    aspect: 'Start-up',
    vm: 'Seconds to minutes (full boot)',
    container: 'Milliseconds to seconds (no boot)',
  },
  { aspect: 'Size', vm: 'Gigabytes', container: 'Megabytes' },
  { aspect: 'Density per host', vm: 'Tens', container: 'Hundreds to thousands' },
  { aspect: 'Different OS from host', vm: 'Yes', container: 'No (same kernel family, so Linux on Linux)' },
]

export const ONE_SENTENCE =
  'A VM virtualizes the hardware and runs a full operating system with its own kernel; a container virtualizes the operating system and runs as isolated processes on the host’s kernel.'
