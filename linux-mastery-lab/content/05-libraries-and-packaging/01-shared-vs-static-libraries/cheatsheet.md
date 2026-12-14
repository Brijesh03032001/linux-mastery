# Cheat Sheet: Shared vs Static Libraries (Q6)

## The answer in one line

**Shared (`.so`): a separate file loaded at run time, shared by programs, patched in one place. Static (`.a`): copied into the executable at build time, self-contained and portable. Prefer shared for system software, static for standalone portable binaries.**

![Static vs shared](diagrams/static-vs-shared.png)

## Words

| Term                       | Meaning                                                                            |
| -------------------------- | ---------------------------------------------------------------------------------- |
| Library                    | Ready-made compiled code that programs borrow (`printf` lives in glibc)            |
| Link                       | Final build step: join object files and libraries into an executable               |
| Static library `libfoo.a`  | Archive of object files, **copied into** the program                               |
| Shared library `libfoo.so` | Separate file, **loaded when the program starts** (`.dll` Windows, `.dylib` macOS) |
| Dynamic loader             | `ld-linux-x86-64.so.2` (`ld.so`): finds and maps shared libraries before `main()`  |
| `NEEDED`                   | The note inside a program naming each library it needs                             |
| Soname                     | Compatibility name, e.g. `libz.so.1`, `libssl.so.3`. Programs record it            |

## Side by side

|                     | Shared (`.so`)                         | Static (`.a`)                                        |
| ------------------- | -------------------------------------- | ---------------------------------------------------- |
| Linked              | Run time (dynamic loader)              | Build time                                           |
| Binary size         | Small                                  | Large                                                |
| Disk                | One copy                               | Copy in each program                                 |
| RAM                 | Code pages shared                      | Per-process copy                                     |
| Patch a library bug | Replace one file, **restart** programs | Rebuild and redeploy **every** program               |
| Portability         | Needs matching libraries installed     | One file; needs only same kernel family and CPU arch |
| Dependency problems | Possible (missing, wrong version)      | None                                                 |
| Start-up            | Loader work                            | Slightly faster                                      |
| Plugins (`dlopen`)  | Yes                                    | Awkward                                              |
| LGPL                | Easier to comply                       | Must allow relinking                                 |

## Why prefer static (real reasons)

Self-contained, portable, no dependency hell, simple deploy (scratch containers, Go, Rust+musl), early boot and rescue tools, predictable (immune to `LD_LIBRARY_PATH` and `LD_PRELOAD`).

## Cost of static

Patching needs rebuilds, bigger binaries, no RAM sharing, glibc static limits (NSS, `dlopen`), licence obligations, duplicated old bugs.

## How the loader finds a library (first match wins)

1. `RPATH` in the program (old style; ignored if `RUNPATH` exists)
2. `LD_LIBRARY_PATH` (ignored by setuid programs)
3. `RUNPATH` in the program
4. `/etc/ld.so.cache` (built by `ldconfig` from `/etc/ld.so.conf.d/*.conf`)
5. `/lib`, `/usr/lib`

Not found: `error while loading shared libraries: libfoo.so.1: cannot open shared object file: No such file or directory`

## Naming (zlib on Ubuntu 22.04)

| Name             | Role                                                      |
| ---------------- | --------------------------------------------------------- |
| `libz.so.1.2.11` | Real file                                                 |
| `libz.so.1`      | **Soname** symlink: what programs record                  |
| `libz.so`        | Linker name, from the `-dev` package, used when compiling |

## Tools

| Tool                       | Use                                                                    |
| -------------------------- | ---------------------------------------------------------------------- |
| `ldd prog`                 | Needed libs and where found (**not on untrusted files**: may run code) |
| `readelf -d prog`          | `NEEDED`, `RPATH`, `RUNPATH`, `SONAME`, safely                         |
| `sudo ldconfig`            | Rebuild cache after adding a library by hand                           |
| `ldconfig -p`              | Print the cache                                                        |
| `LD_LIBRARY_PATH=dir prog` | Temporary extra path                                                   |
| `LD_PRELOAD=lib.so prog`   | Override functions (restricted for setuid)                             |
| `file prog`                | Dynamically or statically linked?                                      |
| `needrestart`              | Services still running old libraries                                   |

## Facts

- Updated library, running process: **keeps the old one until restart** (`/proc/PID/maps` shows `(deleted)`).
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
- "`ldd` is safe on any file."
