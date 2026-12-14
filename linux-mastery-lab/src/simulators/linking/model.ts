// Static and shared linking, following Lesson 5.1.
// * Static: library code is copied into the executable at link time; nothing is needed at run time.
// * Shared: the executable records the libraries it needs (DT_NEEDED). At start-up the dynamic loader
//   (ld.so, ld-linux-x86-64.so.2) finds each one, maps it, and connects the program's calls to it.
// * Loader search order, per ld.so(8) and Lesson 5.1: LD_LIBRARY_PATH, then the program's RUNPATH,
//   then /etc/ld.so.cache (built by ldconfig), then the default directories. (A legacy RPATH would be
//   searched before LD_LIBRARY_PATH, but only when the program has no RUNPATH; modern linkers write RUNPATH.)
// * Patching: shared means replacing one file and restarting running programs; static means
//   rebuilding and redeploying every program that embeds the library.
// All sizes are illustrative, not measurements.

export type LinkMode = 'static' | 'dynamic'

export const LOADER = '/lib64/ld-linux-x86-64.so.2'
export const LIBC_PATH = '/lib/x86_64-linux-gnu/libc.so.6'

// =============================================================================================
// 1. Build: compile, then link

export type ArtifactKind = 'source' | 'object' | 'archive' | 'shared' | 'exe'
export interface Artifact {
  name: string
  kind: ArtifactKind
  /** what is inside, in plain words */
  contains: { label: string; kind: 'own' | 'copied' | 'undefined' | 'needed' | 'lib' }[]
  /** illustrative size in KB */
  sizeKB?: number
}

export interface BuildStep {
  title: string
  command?: string
  /** what a tool would show, or a description in words (lines starting with #) */
  output?: string[]
  note: string
  artifacts: Artifact[]
  /** artifact names to highlight */
  focus: string[]
  /** the run-time pieces shown in memory, for run steps */
  memory?: { name: string; kind: 'exe' | 'loader' | 'shared' }[]
}

const SOURCE: Artifact = {
  name: 'hello.c',
  kind: 'source',
  contains: [
    { label: '#include <stdio.h>', kind: 'own' },
    { label: 'int main(void){ printf("hello\\n"); return 0; }', kind: 'own' },
  ],
}
const OBJECT: Artifact = {
  name: 'hello.o',
  kind: 'object',
  contains: [
    { label: 'main (compiled)', kind: 'own' },
    { label: 'printf: undefined, needed from elsewhere', kind: 'undefined' },
  ],
}
const LIBC_A: Artifact = {
  name: 'libc.a',
  kind: 'archive',
  contains: [
    { label: 'printf.o', kind: 'lib' },
    { label: '…hundreds of object files', kind: 'lib' },
  ],
}
const LIBC_SO: Artifact = {
  name: 'libc.so.6',
  kind: 'shared',
  contains: [
    { label: 'printf', kind: 'lib' },
    { label: '…the whole C library, one file', kind: 'lib' },
  ],
}
export const HELLO_STATIC: Artifact = {
  name: 'hello',
  kind: 'exe',
  sizeKB: 900,
  contains: [
    { label: 'main', kind: 'own' },
    { label: 'printf and the code it needs, copied from libc.a', kind: 'copied' },
  ],
}
export const HELLO_DYNAMIC: Artifact = {
  name: 'hello',
  kind: 'exe',
  sizeKB: 16,
  contains: [
    { label: 'main', kind: 'own' },
    { label: 'printf: still undefined', kind: 'undefined' },
    { label: 'NEEDED libc.so.6', kind: 'needed' },
    { label: `interpreter ${LOADER}`, kind: 'needed' },
  ],
}

export function buildSteps(mode: LinkMode): BuildStep[] {
  const common: BuildStep[] = [
    {
      title: 'Two lines of source',
      note: 'You wrote main. The code that actually prints, printf, is hundreds of lines you did not write. It lives in the C library, glibc.',
      artifacts: [SOURCE],
      focus: ['hello.c'],
    },
    {
      title: 'Compile to an object file',
      command: 'gcc -c hello.c -o hello.o',
      output: ['# hello.o holds main, plus a note: printf is undefined (nm marks it U)'],
      note: 'The compiler turns main into machine code. printf is not here: the object file only records that it needs a symbol called printf.',
      artifacts: [SOURCE, OBJECT],
      focus: ['hello.o'],
    },
  ]
  if (mode === 'static')
    return [
      ...common,
      {
        title: 'Link statically',
        command: 'gcc -static hello.o -o hello',
        note: 'The linker opens libc.a, an archive of object files, and copies the code for printf, and the code printf needs, into the executable. The program now carries its own copy.',
        artifacts: [OBJECT, LIBC_A, HELLO_STATIC],
        focus: ['libc.a', 'hello'],
      },
      {
        title: 'Inspect it',
        command: 'file hello',
        output: ['# file reports: statically linked', '# ldd finds no shared libraries to list'],
        note: 'A larger file, with no run-time dependency on a library file. It still needs a compatible kernel and CPU architecture.',
        artifacts: [HELLO_STATIC],
        focus: ['hello'],
      },
      {
        title: 'Run it',
        command: './hello',
        output: ['hello'],
        note: 'The kernel loads the program and jumps straight to it. No loader, no search, no library files. Move libc away and it still runs.',
        artifacts: [HELLO_STATIC],
        focus: ['hello'],
        memory: [{ name: 'hello (main + its own printf)', kind: 'exe' }],
      },
    ]
  return [
    ...common,
    {
      title: 'Link against the shared library',
      command: 'gcc hello.o -o hello',
      note: 'The linker checks that libc.so.6 provides printf, but copies nothing. It records NEEDED libc.so.6 and the path of the dynamic loader, and leaves printf undefined.',
      artifacts: [OBJECT, LIBC_SO, HELLO_DYNAMIC],
      focus: ['libc.so.6', 'hello'],
    },
    {
      title: 'Inspect it',
      command: 'readelf -d hello',
      output: [
        '# excerpt, trimmed:',
        '(NEEDED)   Shared library: [libc.so.6]',
        '# file reports: dynamically linked',
      ],
      note: 'A small file: only a note saying “I need printf”, and the name of the file that has it. readelf -d reads this safely, without running the program.',
      artifacts: [HELLO_DYNAMIC],
      focus: ['hello'],
    },
    {
      title: 'Run it: the kernel starts the loader',
      command: './hello',
      note: `The kernel maps hello and the interpreter it names, ${LOADER} (ld.so), and starts ld.so first.`,
      artifacts: [HELLO_DYNAMIC],
      focus: ['hello'],
      memory: [
        { name: 'hello', kind: 'exe' },
        { name: 'ld-linux-x86-64.so.2 (ld.so)', kind: 'loader' },
      ],
    },
    {
      title: 'ld.so finds libc.so.6',
      note: 'ld.so searches RPATH or RUNPATH (none here), then LD_LIBRARY_PATH (not set), then the cache /etc/ld.so.cache, which points to /lib/x86_64-linux-gnu/libc.so.6.',
      artifacts: [HELLO_DYNAMIC, LIBC_SO],
      focus: ['libc.so.6'],
      memory: [
        { name: 'hello', kind: 'exe' },
        { name: 'ld-linux-x86-64.so.2 (ld.so)', kind: 'loader' },
      ],
    },
    {
      title: 'ld.so maps the library',
      note: 'libc.so.6 is mapped into the process. Its code pages are read-only and shared: every process using libc uses the same physical RAM for them.',
      artifacts: [HELLO_DYNAMIC, LIBC_SO],
      focus: ['libc.so.6'],
      memory: [
        { name: 'hello', kind: 'exe' },
        { name: 'ld-linux-x86-64.so.2 (ld.so)', kind: 'loader' },
        { name: 'libc.so.6 (shared code pages)', kind: 'shared' },
      ],
    },
    {
      title: 'Calls connected, main runs',
      output: ['hello'],
      note: 'ld.so connects the program’s call to printf with libc’s printf, then jumps to the program. main runs and prints hello.',
      artifacts: [HELLO_DYNAMIC, LIBC_SO],
      focus: ['hello'],
      memory: [
        { name: 'hello', kind: 'exe' },
        { name: 'ld-linux-x86-64.so.2 (ld.so)', kind: 'loader' },
        { name: 'libc.so.6 (shared code pages)', kind: 'shared' },
      ],
    },
  ]
}

// =============================================================================================
// 2. Load at run time: how ld.so finds libfoo.so.1 for ./app

export type LibLocation = 'system' | 'opt' | 'missing'
export interface LoaderConfig {
  /** where libfoo.so.1 is installed */
  location: LibLocation
  /** LD_LIBRARY_PATH=/opt/app/lib in the environment */
  ldLibraryPath: boolean
  /** RUNPATH /opt/app/lib recorded in the program at link time */
  runpath: boolean
  /** /opt/app/lib added to /etc/ld.so.conf.d/ and ldconfig run */
  ldconfig: boolean
}

export const SONAME = 'libfoo.so.1'
export const OPT_DIR = '/opt/app/lib'
export const SYSTEM_DIR = '/usr/lib/x86_64-linux-gnu'
export const DEFAULT_DIRS = ['/lib/x86_64-linux-gnu', SYSTEM_DIR, '/lib', '/usr/lib']

export type LoaderStage = 'runpath' | 'ld_library_path' | 'cache' | 'default'
export interface LoaderCheck {
  stage: LoaderStage
  label: string
  /** places looked at; empty when the stage does not apply */
  looked: string[]
  found: string | null
  note: string
}

export interface LoaderResult {
  checks: LoaderCheck[]
  found: string | null
  /** the stage that found it */
  by: LoaderStage | null
  /** the message ld.so prints when it gives up */
  error?: string
}

export function libPath(location: LibLocation): string | null {
  return location === 'system'
    ? `${SYSTEM_DIR}/${SONAME}`
    : location === 'opt'
      ? `${OPT_DIR}/${SONAME}`
      : null
}

/** What /etc/ld.so.cache maps libfoo.so.1 to. A package install runs ldconfig for system paths. */
export function cacheEntry(cfg: LoaderConfig): string | null {
  if (cfg.location === 'system') return `${SYSTEM_DIR}/${SONAME}`
  if (cfg.location === 'opt' && cfg.ldconfig) return `${OPT_DIR}/${SONAME}`
  return null
}

export function loaderSearch(cfg: LoaderConfig): LoaderResult {
  const actual = libPath(cfg.location)
  const inDir = (dir: string) => (actual && actual === `${dir}/${SONAME}` ? actual : null)
  const checks: LoaderCheck[] = []
  const state: { found: string | null; by: LoaderStage | null } = { found: null, by: null }
  const visit = (stage: LoaderStage, label: string, looked: string[], hit: string | null, note: string) => {
    if (state.found) {
      checks.push({ stage, label, looked: [], found: null, note: 'Not needed: already found.' })
      return
    }
    checks.push({ stage, label, looked, found: hit, note })
    if (hit) {
      state.found = hit
      state.by = stage
    }
  }
  visit(
    'ld_library_path',
    'LD_LIBRARY_PATH',
    cfg.ldLibraryPath ? [OPT_DIR] : [],
    cfg.ldLibraryPath ? inDir(OPT_DIR) : null,
    cfg.ldLibraryPath ? `Set to ${OPT_DIR} in the environment.` : 'Not set.',
  )
  visit(
    'runpath',
    'RUNPATH recorded in the program',
    cfg.runpath ? [OPT_DIR] : [],
    cfg.runpath ? inDir(OPT_DIR) : null,
    cfg.runpath ? `The program was linked with a run path of ${OPT_DIR}.` : 'The program has none.',
  )
  const cached = cacheEntry(cfg)
  visit(
    'cache',
    '/etc/ld.so.cache (built by ldconfig)',
    ['/etc/ld.so.cache'],
    cached,
    cached ? `The cache maps ${SONAME} to ${cached}.` : `The cache has no entry for ${SONAME}.`,
  )
  const def = DEFAULT_DIRS.map(inDir).find((x) => x != null) ?? null
  visit(
    'default',
    'Default directories',
    DEFAULT_DIRS,
    def,
    def
      ? `Found in ${def.slice(0, def.lastIndexOf('/'))}.`
      : 'Not in /lib or /usr/lib (or their multiarch directories).',
  )
  const { found, by } = state
  return {
    checks,
    found,
    by,
    ...(found
      ? {}
      : {
          error: `./app: error while loading shared libraries: ${SONAME}: cannot open shared object file: No such file or directory`,
        }),
  }
}

/** An ldd-style listing for ./app (NEEDED: libfoo.so.1, libc.so.6). Load addresses vary, so they are elided. */
export function lddLines(cfg: LoaderConfig): string[] {
  const r = loaderSearch(cfg)
  return [
    'linux-vdso.so.1 (0x…)',
    r.found ? `${SONAME} => ${r.found} (0x…)` : `${SONAME} => not found`,
    `libc.so.6 => ${LIBC_PATH} (0x…)`,
    `${LOADER} (0x…)`,
  ]
}

export const LOADER_PRESETS: { id: string; label: string; cfg: LoaderConfig; why: string }[] = [
  {
    id: 'system',
    label: 'Installed by a package',
    cfg: { location: 'system', ldLibraryPath: false, runpath: false, ldconfig: false },
    why: 'The package put the library in a system directory and ldconfig added it to the cache. Nothing else to do.',
  },
  {
    id: 'missing',
    label: 'Missing library',
    cfg: { location: 'missing', ldLibraryPath: false, runpath: false, ldconfig: false },
    why: 'No stage finds it, so the program does not start. ldd shows “not found”. Install the package that provides it.',
  },
  {
    id: 'opt',
    label: 'In /opt, not configured',
    cfg: { location: 'opt', ldLibraryPath: false, runpath: false, ldconfig: false },
    why: 'The file exists, but nothing tells ld.so to look in /opt/app/lib, so the result is the same error.',
  },
  {
    id: 'ldlp',
    label: 'LD_LIBRARY_PATH',
    cfg: { location: 'opt', ldLibraryPath: true, runpath: false, ldconfig: false },
    why: 'A temporary override: it works for this environment only. It is not how you install libraries.',
  },
  {
    id: 'ldconfig',
    label: 'ldconfig',
    cfg: { location: 'opt', ldLibraryPath: false, runpath: false, ldconfig: true },
    why: 'The lasting fix for a non-standard directory: add it under /etc/ld.so.conf.d/ and run ldconfig to rebuild the cache.',
  },
]

/** The three names of one library (Lesson 5.1 table, zlib on Ubuntu 22.04; 24.04 ships libz.so.1.3). */
export const SONAME_TABLE = [
  { name: 'libz.so.1.2.11', what: 'The real file (full version; Ubuntu 22.04)', usedBy: 'Nothing directly' },
  {
    name: 'libz.so.1',
    what: 'The soname: the compatibility level, a symlink to the real file',
    usedBy: 'Programs record this at link time',
  },
  {
    name: 'libz.so',
    what: 'The linker name, a symlink to the current soname, in -dev packages (zlib1g-dev)',
    usedBy: 'The compiler, when building',
  },
]

// =============================================================================================
// 3. Share and patch

/** Lesson 5.1: "a 2 MB library used by 700 programs would take about 1.4 GB" (illustrative sizes). */
export function diskUseMB(programs: number, libMB: number, mode: LinkMode): number {
  return mode === 'static' ? programs * libMB : libMB
}

/** Code pages in RAM for N running processes that use one library (illustrative). */
export function libraryRamMB(processes: number, libMB: number, mode: LinkMode): number {
  return processes === 0 ? 0 : mode === 'static' ? processes * libMB : libMB
}

/** The programs from the lesson's OpenSSL example. */
export const PATCH_PROGRAMS = [
  { name: 'curl', longRunning: false },
  { name: 'git', longRunning: false },
  { name: 'apt', longRunning: false },
  { name: 'python3 web service', longRunning: true },
] as const

export type CopyState = 'vulnerable' | 'fixed'
export interface PatchProgramState {
  name: string
  longRunning: boolean
  /** the library code this program uses right now (mapped, or embedded) */
  uses: CopyState
  /** static only: rebuilt against the fixed library */
  rebuilt?: boolean
}

export interface PatchStep {
  title: string
  command?: string
  note: string
  /** the shared library file on disk */
  file: CopyState
  programs: PatchProgramState[]
  tally: {
    packagesUpdated: number
    filesReplaced: number
    rebuilds: number
    redeploys: number
    restarts: number
  }
}

const progs = (f: (p: (typeof PATCH_PROGRAMS)[number]) => Partial<PatchProgramState>): PatchProgramState[] =>
  PATCH_PROGRAMS.map((p) => ({ name: p.name, longRunning: p.longRunning, uses: 'vulnerable', ...f(p) }))

export function patchSteps(mode: LinkMode): PatchStep[] {
  const zero = { packagesUpdated: 0, filesReplaced: 0, rebuilds: 0, redeploys: 0, restarts: 0 }
  const n = PATCH_PROGRAMS.length
  const services = PATCH_PROGRAMS.filter((p) => p.longRunning).length
  if (mode === 'dynamic')
    return [
      {
        title: 'A flaw is found in libssl',
        note: 'curl, git, apt and a running Python service all use the same file, libssl.so.3. One copy on disk, one copy of its code in RAM, one flaw.',
        file: 'vulnerable',
        programs: progs(() => ({})),
        tally: zero,
      },
      {
        title: 'Update one package',
        command: 'sudo apt update && sudo apt upgrade',
        note: 'The distribution ships a fixed libssl package. apt replaces one file: the new version is written and renamed into place.',
        file: 'fixed',
        programs: progs(() => ({})),
        tally: { ...zero, packagesUpdated: 1, filesReplaced: 1 },
      },
      {
        title: 'New runs load the fixed file',
        note: 'curl, git and apt start fresh each time, so their next run maps the fixed file. Nothing was rebuilt.',
        file: 'fixed',
        programs: progs((p) => ({ uses: p.longRunning ? 'vulnerable' : 'fixed' })),
        tally: { ...zero, packagesUpdated: 1, filesReplaced: 1 },
      },
      {
        title: 'The running service still has the old copy',
        command: 'sudo needrestart',
        note: 'A running process keeps the old version mapped (by inode) until it restarts. needrestart lists services running with outdated libraries.',
        file: 'fixed',
        programs: progs((p) => ({ uses: p.longRunning ? 'vulnerable' : 'fixed' })),
        tally: { ...zero, packagesUpdated: 1, filesReplaced: 1 },
      },
      {
        title: 'Restart it: everything is fixed',
        command: 'sudo systemctl restart myapp.service',
        note: 'One package update and one restart fixed every program that uses the library.',
        file: 'fixed',
        programs: progs(() => ({ uses: 'fixed' })),
        tally: { ...zero, packagesUpdated: 1, filesReplaced: 1, restarts: services },
      },
    ]
  return [
    {
      title: 'A flaw is found in libssl',
      note: 'Suppose curl, git, apt and the service were all statically linked. Each binary carries its own copy of the vulnerable code.',
      file: 'vulnerable',
      programs: progs(() => ({})),
      tally: zero,
    },
    {
      title: 'Updating the library package is not enough',
      command: 'sudo apt update && sudo apt upgrade',
      note: 'The fixed library arrives, but no binary reads it: each still runs the copy embedded when it was built.',
      file: 'fixed',
      programs: progs(() => ({})),
      tally: { ...zero, packagesUpdated: 1, filesReplaced: 1 },
    },
    {
      title: 'Find every binary that embeds it',
      note: 'You must know which programs contain the library. Nothing on the system lists embedded copies for you.',
      file: 'fixed',
      programs: progs(() => ({})),
      tally: { ...zero, packagesUpdated: 1, filesReplaced: 1 },
    },
    {
      title: 'Rebuild every one',
      command: 'for each program: relink against the fixed libssl.a',
      note: `${n} rebuilds, one per program, each against the fixed static library.`,
      file: 'fixed',
      programs: progs(() => ({ rebuilt: true })),
      tally: { ...zero, packagesUpdated: 1, filesReplaced: 1, rebuilds: n },
    },
    {
      title: 'Redeploy and restart',
      note: `Ship ${n} new binaries and restart the running service. Only now is every program fixed.`,
      file: 'fixed',
      programs: progs(() => ({ rebuilt: true, uses: 'fixed' })),
      tally: { ...zero, packagesUpdated: 1, filesReplaced: 1, rebuilds: n, redeploys: n, restarts: services },
    },
  ]
}

/** The decision guide from Lesson 5.1, section 7. */
export const DECISION = {
  shared: [
    'Building a distribution or system packages and wanting central security updates',
    'Many programs use the same library',
    'Memory and disk use matter at scale',
    'A plugin architecture (dlopen)',
  ],
  static: [
    'Shipping a standalone tool to many unknown machines',
    'A minimal container (FROM scratch) or an early-boot environment (initramfs, BusyBox)',
    'Exact, reproducible behaviour that LD_LIBRARY_PATH or LD_PRELOAD cannot change',
    'Deployment simplicity beats update simplicity',
  ],
}
