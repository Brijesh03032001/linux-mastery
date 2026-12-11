# Cheat Sheet: Shared vs Static Libraries (Q6)

## The answer in one line
**Shared (`.so`): loaded at run time, shared by programs, patched in one place. Static (`.a`): copied into the executable, self-contained and portable. Prefer shared for system software, static for standalone portable binaries.**

![Static vs shared](diagrams/static-vs-shared.png)

## Side by side

| | Shared (`.so`) | Static (`.a`) |
|---|---|---|
| Linked | Run time (dynamic loader) | Build time |
| Binary size | Small | Large |
| Disk | One copy | Copy in each program |
| RAM | Code pages shared | Per-process copy |
| Patch a library bug | Replace one file, restart programs | Rebuild and redeploy **every** program |
| Portability | Needs matching libraries installed | Single file, runs anywhere (same kernel and CPU arch) |
| Dependency problems | Possible (missing, wrong version) | None |
| Start-up | Loader work | Slightly faster |
| Plugins (`dlopen`) | Yes | Awkward |
| LGPL | Easier to comply | Must allow relinking |

## Why prefer static (real reasons)
Self-contained, portable, no dependency hell, simple deploy (scratch containers, Go, Rust+musl), early boot and rescue (initramfs, BusyBox), predictable (immune to `LD_LIBRARY_PATH` and `LD_PRELOAD`).

## Cost of static
Patching needs rebuilds, bigger binaries, no RAM sharing, glibc static limits (NSS, `dlopen`), licence obligations, duplicated old bugs.

## How shared libraries are found

![Loader search](diagrams/loader-search.png)

Order: `RPATH`/`RUNPATH` → `LD_LIBRARY_PATH` → `/etc/ld.so.cache` (from `ldconfig`) → `/lib`, `/usr/lib`.
Error: `error while loading shared libraries: libfoo.so.1: cannot open shared object file`.

## Naming
`libssl.so.3.0.13` (real file) · `libssl.so.3` (**soname**, what programs record) · `libssl.so` (linker name, in `-dev`).

## Tools

| Tool | Use |
|---|---|
| `ldd prog` | Needed libs (**do not run on untrusted files**) |
| `readelf -d prog` | `NEEDED`, `RPATH`, `SONAME` safely |
| `ldconfig`, `ldconfig -p` | Rebuild / print cache |
| `LD_LIBRARY_PATH` | Temporary extra path |
| `LD_PRELOAD` | Override functions (ignored for setuid) |
| `file prog` | Statically or dynamically linked? |
| `needrestart` | Services running with old libraries |

## Facts
- Updated library, running process: **keeps the old one until restart**.
- Static still needs a compatible kernel and CPU.
- Containers, Snap, Flatpak bundle shared libs inside the package.

## Four-beat narration
1. Define shared and static
2. Why shared is the default: one patch fixes all
3. Case for static: portable, self-contained, containers, early boot
4. Cost and judgement: shared for system, static for standalone

## Do not say
- "Static is faster" (as the reason).
- "Shared is always better."
