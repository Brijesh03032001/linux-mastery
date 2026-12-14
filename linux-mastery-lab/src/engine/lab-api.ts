// The two faces of the engine that lab data files see. Labs import these as types only, so a lab
// module never pulls engine code into the page bundle: the worker passes a builder to `setup` and a
// probe to each check.

export interface FileOpts {
  owner?: string
  /** Defaults to the owner's primary group */
  group?: string
  /** Permission bits including setuid/setgid/sticky, e.g. 0o2770 */
  mode?: number
  /** Minutes before the lab clock starts (for realistic mtimes) */
  minutesAgo?: number
}

export interface UserSpec {
  uid?: number
  /** Supplementary groups (must exist, or be created with group()) */
  groups?: string[]
  home?: string
  shell?: string
  /** Create the home directory from /etc/skel (default true) */
  createHome?: boolean
  comment?: string
}

export interface UnitSpec {
  /** Unit file text. Written to /lib/systemd/system/<name> unless `path` is given */
  file: string
  /** Binary the unit runs, created as a program stub (e.g. /usr/local/bin/myapp) */
  binary?: string
  /** Files the service opens for appending each time it starts (its logs) */
  openFiles?: string[]
  path?: string
  enabled?: boolean
  /** Initial activity. 'failed' runs the daemon's start check and records the journal lines */
  state?: 'active' | 'inactive' | 'failed'
  /** The package ships a SysV init script too (systemctl enable prints the sysv-install lines) */
  sysv?: boolean
  /** Minutes before the clock start when the unit (re)started */
  sinceMinutesAgo?: number
}

export interface ProcessSpec {
  command: string
  args?: string[]
  user: string
  ppid?: number
  pid?: number
  state?: 'R' | 'S' | 'D' | 'T' | 'Z'
  stat?: string
  cpu?: number
  mem?: number
  vszKiB?: number
  rssKiB?: number
  tty?: string
  /** Signals the program catches and survives, e.g. ['TERM'] */
  catches?: string[]
  env?: Record<string, string>
  startedMinutesAgo?: number
  cpuSeconds?: number
  /** Files held open (for deleted-but-open space) */
  openFiles?: string[]
}

export interface PackageSpec {
  name: string
  version: string
  arch?: string
  section?: string
  description: string
  source?: string
  installedSizeKiB?: number
  depends?: string
  homepage?: string
  files?: string[]
  /** Suite in which the version was published, e.g. 'jammy-updates' */
  suite?: string
  component?: string
}

export interface LabBuilder {
  hostname(name: string): void
  user(name: string, opts?: UserSpec): void
  group(name: string, opts?: { gid?: number; members?: string[] }): void
  dir(path: string, opts?: FileOpts): void
  file(path: string, content: string, opts?: FileOpts): void
  /** A large file whose content is not modelled (logs, archives, images) */
  blob(path: string, sizeBytes: number, opts?: FileOpts & { text?: string }): void
  symlink(path: string, target: string, opts?: FileOpts): void
  hardlink(path: string, existing: string): void
  remove(path: string): void
  /** Mount a fresh filesystem at `target` (directory is created) */
  mount(
    target: string,
    opts: { source: string; fstype: string; options: string; sizeBytes: number; baseUsedBytes?: number },
  ): void
  /** Resize the root filesystem and set the space used by files the model does not list */
  rootFs(opts: { source?: string; sizeBytes: number; baseUsedBytes: number }): void
  memory(opts: { totalKiB: number; usedKiB: number; sharedKiB?: number; buffCacheKiB?: number }): void
  sysctl(key: string, value: string): void
  /** Install a package preset: nginx, apache2, cups, bluez, dos2unix */
  install(pkg: 'nginx' | 'apache2' | 'cups' | 'bluez' | 'dos2unix'): void
  /** A custom unit file (written to /lib/systemd/system unless spec.path is given) */
  unit(name: string, spec: UnitSpec): void
  /** Set an installed unit's boot and runtime state */
  unitState(
    name: string,
    state: { enabled?: boolean; state?: 'active' | 'inactive' | 'failed'; sinceMinutesAgo?: number },
  ): void
  process(spec: ProcessSpec): number
  journal(entry: {
    unit?: string
    ident: string
    pid?: number
    message: string
    priority?: number
    minutesAgo?: number
  }): void
  pkg(spec: PackageSpec): void
  /** Exported variable in the lab user's login shell */
  env(name: string, value: string): void
  /** Shell (unexported) variable in the lab user's login shell */
  shellVar(name: string, value: string): void
  /** The interactive session the learner starts in (call last) */
  login(user: string, opts?: { cwd?: string }): void
  /** Keep a value for checks, e.g. an inode id captured at setup */
  remember(key: string, value: unknown): void
  /** Global inode id of a path (follows symlinks), for remember() */
  inodeOf(path: string): number
}

export interface StatInfo {
  type: 'file' | 'dir' | 'symlink' | 'char' | 'block' | 'fifo' | 'socket'
  /** Permission bits including special bits (07777) */
  mode: number
  uid: number
  gid: number
  owner: string
  group: string
  size: number
  nlink: number
  /** Inode number as ls -i shows it */
  ino: number
  /** Engine-wide unique inode id */
  id: number
  dev: number
  target?: string
}

export interface UnitProbe {
  name: string
  /** loaded, masked, not-found */
  load: string
  active: 'active' | 'inactive' | 'failed' | 'activating'
  sub: string
  /** enabled, disabled, masked, static */
  enabled: string
  /** Unit file changed on disk since the last daemon-reload */
  needsReload: boolean
  mainPid: number | null
  /** Environment= of the loaded (in-memory) unit */
  loadedEnv: Record<string, string>
}

export interface ProcProbe {
  pid: number
  ppid: number
  user: string
  command: string
  args: string[]
  state: string
  policy: 'SCHED_OTHER' | 'SCHED_FIFO' | 'SCHED_RR' | 'SCHED_BATCH' | 'SCHED_IDLE' | 'SCHED_DEADLINE'
  rtPriority: number
  nice: number
  env: Record<string, string>
  /** Signals delivered to this process, in order (numbers) */
  signals: number[]
  alive: boolean
  /** How a dead process ended: the signal number that terminated it */
  killedBy?: number
}

export interface ShellProbe {
  user: string
  uid: number
  cwd: string
  /** Exported variables of the learner's current interactive shell */
  env: Record<string, string>
  /** All variables (exported or not) */
  vars: Record<string, string>
  /** Supplementary groups this session carries (fixed at login) */
  groups: string[]
}

export interface Probe {
  lstat(path: string): StatInfo | null
  stat(path: string): StatInfo | null
  exists(path: string): boolean
  read(path: string): string | null
  readlink(path: string): string | null
  realpath(path: string): string | null
  list(path: string): string[] | null
  user(name: string): { uid: number; gid: number; home: string; shell: string; groups: string[] } | null
  /** Supplementary members listed in /etc/group */
  groupMembers(name: string): string[] | null
  unit(name: string): UnitProbe | null
  processes(opts?: { includeDead?: boolean }): ProcProbe[]
  /** The learner's login shell (the bottom of the session stack) */
  loginShell(): ShellProbe
  /** The shell the learner is typing in now (top of the session stack) */
  shell(): ShellProbe
  /** PATH lookup in the current shell, external programs only */
  lookup(command: string, shell?: 'current' | 'login'): string | null
  /** Environment a fresh login shell for this user would have (runs ~/.profile on a scratch copy) */
  freshLoginEnv(user: string): Record<string, string>
  /** PATH lookup in a fresh login shell for this user */
  freshLoginLookup(user: string, command: string): string | null
  /** Would `user` (in a fresh login) succeed running this path as ./script or /abs/path? */
  canExecute(user: string, path: string): { ok: boolean; error?: string }
  mount(path: string): { target: string; source: string; fstype: string; options: string[] } | null
  swaps(): { path: string; sizeBytes: number }[]
  usage(path: string): { sizeBytes: number; usedBytes: number; availBytes: number; percent: number } | null
  sysctl(key: string): string | null
  /** Files deleted while a process still holds them open (what lsof +L1 lists) */
  deletedOpenFiles(): string[]
  remembered<T = unknown>(key: string): T | undefined
}
