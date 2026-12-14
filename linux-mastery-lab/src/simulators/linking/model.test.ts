import { describe, expect, it } from 'vitest'
import {
  buildSteps,
  cacheEntry,
  diskUseMB,
  HELLO_DYNAMIC,
  HELLO_STATIC,
  lddLines,
  libraryRamMB,
  LOADER,
  LOADER_PRESETS,
  loaderSearch,
  PATCH_PROGRAMS,
  patchSteps,
  SONAME_TABLE,
  type LoaderConfig,
} from './model'

const cfg = (c: Partial<LoaderConfig>): LoaderConfig => ({
  location: 'system',
  ldLibraryPath: false,
  runpath: false,
  ldconfig: false,
  ...c,
})

describe('build pipeline (Lesson 5.1)', () => {
  it('copies printf into a static binary and leaves it undefined in a dynamic one', () => {
    expect(HELLO_STATIC.contains.some((c) => c.kind === 'copied' && c.label.includes('printf'))).toBe(true)
    expect(HELLO_DYNAMIC.contains.some((c) => c.kind === 'undefined' && c.label.includes('printf'))).toBe(
      true,
    )
    expect(HELLO_DYNAMIC.contains.some((c) => c.label === 'NEEDED libc.so.6')).toBe(true)
  })

  it('makes the static binary larger (illustrative sizes)', () => {
    expect(HELLO_STATIC.sizeKB!).toBeGreaterThan(HELLO_DYNAMIC.sizeKB!)
  })

  it('links statically with -static against libc.a, dynamically against libc.so.6', () => {
    const s = buildSteps('static')
    const d = buildSteps('dynamic')
    expect(
      s.find((x) => x.command === 'gcc -static hello.o -o hello')!.artifacts.map((a) => a.name),
    ).toContain('libc.a')
    expect(d.find((x) => x.command === 'gcc hello.o -o hello')!.artifacts.map((a) => a.name)).toContain(
      'libc.so.6',
    )
  })

  it('needs no loader for the static run, and ld.so plus libc.so.6 for the dynamic run', () => {
    const s = buildSteps('static').at(-1)!
    expect(s.memory!.map((m) => m.kind)).toEqual(['exe'])
    const d = buildSteps('dynamic').at(-1)!
    expect(d.memory!.map((m) => m.kind)).toEqual(['exe', 'loader', 'shared'])
    expect(s.output).toEqual(['hello'])
    expect(d.output).toEqual(['hello'])
  })

  it('reports “statically linked” or “dynamically linked” as file does', () => {
    expect(buildSteps('static').some((x) => x.output?.some((o) => o.includes('statically linked')))).toBe(
      true,
    )
    expect(buildSteps('dynamic').some((x) => x.output?.some((o) => o.includes('dynamically linked')))).toBe(
      true,
    )
  })
})

describe('the dynamic loader search order', () => {
  it('finds a packaged library through the cache', () => {
    const r = loaderSearch(cfg({ location: 'system' }))
    expect(r.by).toBe('cache')
    expect(r.found).toBe('/usr/lib/x86_64-linux-gnu/libfoo.so.1')
    expect(r.checks.map((c) => c.stage)).toEqual(['ld_library_path', 'runpath', 'cache', 'default'])
  })

  it('prints the lesson’s error when nothing finds it', () => {
    const r = loaderSearch(cfg({ location: 'missing' }))
    expect(r.found).toBeNull()
    expect(r.error).toBe(
      './app: error while loading shared libraries: libfoo.so.1: cannot open shared object file: No such file or directory',
    )
  })

  it('does not look in /opt/app/lib unless told to', () => {
    expect(loaderSearch(cfg({ location: 'opt' })).found).toBeNull()
    expect(loaderSearch(cfg({ location: 'opt', ldLibraryPath: true })).by).toBe('ld_library_path')
    expect(loaderSearch(cfg({ location: 'opt', runpath: true })).by).toBe('runpath')
    expect(loaderSearch(cfg({ location: 'opt', ldconfig: true })).by).toBe('cache')
  })

  it('checks LD_LIBRARY_PATH before RUNPATH, as ld.so(8) does', () => {
    // ld.so(8): LD_LIBRARY_PATH is searched before DT_RUNPATH
    const r = loaderSearch(cfg({ location: 'opt', ldLibraryPath: true, runpath: true }))
    expect(r.by).toBe('ld_library_path')
    expect(r.checks[1]!.note).toBe('Not needed: already found.')
  })

  it('only caches /opt/app/lib after ldconfig', () => {
    expect(cacheEntry(cfg({ location: 'opt' }))).toBeNull()
    expect(cacheEntry(cfg({ location: 'opt', ldconfig: true }))).toBe('/opt/app/lib/libfoo.so.1')
  })

  it('renders an ldd-style listing with “not found” for a missing library', () => {
    const ok = lddLines(cfg({ location: 'system' }))
    expect(ok[1]).toBe('libfoo.so.1 => /usr/lib/x86_64-linux-gnu/libfoo.so.1 (0x…)')
    expect(ok[2]).toBe('libc.so.6 => /lib/x86_64-linux-gnu/libc.so.6 (0x…)')
    expect(ok[3]).toBe(`${LOADER} (0x…)`)
    expect(lddLines(cfg({ location: 'missing' }))[1]).toBe('libfoo.so.1 => not found')
  })

  it('has presets whose stories match the search', () => {
    const by = Object.fromEntries(LOADER_PRESETS.map((p) => [p.id, loaderSearch(p.cfg).by]))
    expect(by).toEqual({
      system: 'cache',
      missing: null,
      opt: null,
      ldlp: 'ld_library_path',
      ldconfig: 'cache',
    })
  })

  it('lists the three names of a library: real file, soname, linker name', () => {
    expect(SONAME_TABLE.map((r) => r.name)).toEqual(['libz.so.1.2.11', 'libz.so.1', 'libz.so'])
  })
})

describe('sharing (illustrative sizes from the lesson)', () => {
  it('turns a 2 MB library used by 700 programs into about 1.4 GB when static, 2 MB when shared', () => {
    expect(diskUseMB(700, 2, 'static')).toBe(1400)
    expect(diskUseMB(700, 2, 'dynamic')).toBe(2)
  })

  it('keeps one copy of shared code pages in RAM, one per process when static', () => {
    expect(libraryRamMB(4, 2, 'dynamic')).toBe(2)
    expect(libraryRamMB(4, 2, 'static')).toBe(8)
    expect(libraryRamMB(0, 2, 'dynamic')).toBe(0)
  })
})

describe('patching a vulnerable libssl', () => {
  it('shared: one package, one file, a restart for the running service, no rebuilds', () => {
    const steps = patchSteps('dynamic')
    const last = steps.at(-1)!
    expect(last.tally).toEqual({
      packagesUpdated: 1,
      filesReplaced: 1,
      rebuilds: 0,
      redeploys: 0,
      restarts: 1,
    })
    expect(last.programs.every((p) => p.uses === 'fixed')).toBe(true)
  })

  it('shared: the running service keeps the old mapping until it restarts', () => {
    const steps = patchSteps('dynamic')
    const before = steps.find((s) => s.command === 'sudo needrestart')!
    expect(before.file).toBe('fixed')
    expect(before.programs.find((p) => p.longRunning)!.uses).toBe('vulnerable')
    expect(before.programs.filter((p) => !p.longRunning).every((p) => p.uses === 'fixed')).toBe(true)
  })

  it('static: the package update fixes nothing; every binary is rebuilt and redeployed', () => {
    const steps = patchSteps('static')
    const afterUpgrade = steps[1]!
    expect(afterUpgrade.file).toBe('fixed')
    expect(afterUpgrade.programs.every((p) => p.uses === 'vulnerable')).toBe(true)
    const last = steps.at(-1)!
    expect(last.tally.rebuilds).toBe(PATCH_PROGRAMS.length)
    expect(last.tally.redeploys).toBe(PATCH_PROGRAMS.length)
    expect(last.programs.every((p) => p.uses === 'fixed' && p.rebuilt)).toBe(true)
  })

  it('uses the lesson’s example programs', () => {
    expect(PATCH_PROGRAMS.map((p) => p.name)).toEqual(['curl', 'git', 'apt', 'python3 web service'])
  })
})
