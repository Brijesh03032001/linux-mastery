# Lesson 5.1: Shared Libraries vs Static Libraries

> **Interview question (Q6):** "What are shared libraries, and why would you prefer using static libraries over shared libraries?"
> **Priority:** High. **Reading time:** about 30 minutes.
> **Builds on:** Lesson 3.2 (`LD_LIBRARY_PATH`), Lesson 2.1 (pages, sharing memory).
> **Note the wording:** the question assumes you *would* prefer static. A strong answer gives the real reasons for static **and** says when shared is the better choice.

## What you will be able to do after this lesson

- Define a library, a static library and a shared library.
- Explain how a shared library is found and loaded at run time.
- Give the genuine reasons to prefer static linking, and the genuine costs.
- Explain why distributions like Ubuntu prefer shared libraries.
- Handle the follow-ups: `ldd`, `ldconfig`, `LD_LIBRARY_PATH`, soname, "dependency hell".

---

## 1. Start with a cookbook

Many recipes use the same sub-recipe, for example "how to make béchamel sauce".

- **Static**: you **copy the béchamel recipe into every cookbook** you print. Each book is self-contained. You can cook from it in any kitchen. But 50 books carry 50 copies, and if the recipe has an error you must reprint all 50.
- **Shared**: you keep **one béchamel recipe card** in the kitchen drawer, and every book says "see the card". Books are thin, and fixing the card fixes every dish. But if the card is missing, or someone swaps in a different version, the dishes break.

That is the trade-off between static and shared libraries: **self-containment versus sharing**.

---

### See it on a real machine, and where you meet it

Start with a program you did not write the printing code for. This is a complete program that prints "hello":

```c
#include <stdio.h>
int main(void){ printf("hello\n"); return 0; }
```

You wrote 2 lines, but the code that actually prints text (`printf`) is **hundreds of lines**. You did not write them. They live in a **library**: a collection of ready-made code that many programs borrow. The only question is **how your program gets that code**. There are exactly two ways, and they are the two kinds of library.

Real results from a Mac (the same idea applies on Linux with different tool names):

```
$ ls -l hello
33432 bytes  hello          <- small: no printing code inside

$ nm hello | grep printf
         U _printf          <- U = UNDEFINED: a note saying
                               "I need printf from elsewhere"

$ otool -L hello            (on Linux: ldd hello)
    /usr/lib/libSystem.B.dylib   <- "elsewhere" is this file
```

So the program contains only a **note** ("I need `printf`") and the **name of the file** that has it. That is a **shared library**. The code is loaded from that file **when the program starts**.

**The two ways, side by side**

| | **Static** | **Shared** |
|---|---|---|
| How the program gets `printf` | The code is **copied into** the program when it is built | The program keeps a **note**, and loads the code from a separate file when it **runs** |
| File | `libfoo.a` | `libfoo.so` on Linux, `.dylib` on a Mac, `.dll` on Windows |
| Needs the library file at run time? | **No**, it is inside | **Yes** |

**Many programs, one library.** On this Mac, **709 of the 970** compiled programs I checked in `/bin` and `/usr/bin` point to the **same** library file:

```
$ otool -L /bin/ls /bin/cat /bin/echo
/bin/ls:    libutil.dylib   libncurses.5.4.dylib   libSystem.B.dylib
/bin/cat:   libSystem.B.dylib
/bin/echo:  libSystem.B.dylib
```

If each program carried its own copy, a 2 MB library used by 700 programs would take about 1.4 GB. Shared, it is **one** 2 MB file (illustrative sizes). On Linux the same role is played by the C library, `libc.so.6`, which nearly every program uses. `ldd /bin/ls` shows it.

**Proof that the difference is real.** I built the same program twice, then moved the library file away. The static program still ran (the code was inside). The shared one crashed with "Library not loaded", because it needed the file at run time.

**Where you meet this in real life**

| Where | What it is |
|---|---|
| A Windows error "`VCRUNTIME140.dll` was not found", or an installer that adds "Visual C++ Redistributable" | `.dll` files are Windows **shared libraries**. The program needed one that was not installed |
| Linux: `error while loading shared libraries: libfoo.so.1: cannot open shared object file` | The same problem on Linux. The program needs a `.so` file the loader cannot find |
| **A security patch to OpenSSL** (`libssl`) | `curl`, `git`, `apt` and Python all use it. Because it is **shared**, the distribution fixes **one file** and every program benefits. (After a fix, running services must be restarted to load the new file.) With **static** linking, every one of those programs would need rebuilding |
| Python's `import _socket` | Python loads `.../lib-dynload/_socket...so` **only when you import it**. A shared library used as a **plugin** |
| A Go tool built as **one single file** you download and run | Go makes it easy to build a **static** binary, so it needs nothing installed |
| A Docker image `FROM scratch` containing one program | Static: there is no operating system inside to provide libraries |
| BusyBox in rescue and early-boot tools (Lesson 1.2) | Static, because the normal libraries may not exist yet |

**One-sentence versions**

- **Shared library:** a separate file that a program loads when it runs, and that many programs use.
- **Static library:** code that is copied into the program when it is built.

---

## 2. What a library is

A **library** is a collection of compiled, reusable code (functions for maths, networking, encryption, drawing). Programs call library functions instead of rewriting them. The C library itself, **glibc**, is the library nearly every Linux program uses.

There are two ways to attach a library to a program. The choice is made when the program is **linked** (the final build step).

![Static and shared linking compared](diagrams/static-vs-shared.png)

---

## 3. Static libraries

> A static library (`libfoo.a`, an archive of object files) is **copied into the executable at link time**. The finished program contains the library code it needs and has no run-time dependency on the library file.

- Built with `gcc ... -static` or by linking against `.a` files.
- The program is **larger**, since it carries its own copy.
- It runs **anywhere** with a compatible kernel and CPU, without the library installed.
- To update the library, you must **relink and redeploy** the program.

## 4. Shared libraries

> A shared library (`libfoo.so`, a "shared object", like a DLL on Windows) is a **separate file loaded at run time**. Many programs can use the same file.

- The executable stores only a **list of needed libraries** (`DT_NEEDED` entries) and which functions it uses.
- When it starts, the **dynamic loader** (`ld.so`, `ld-linux-x86-64.so.2`) finds each library, maps it into the process's memory, and connects the program's calls to the library's functions.
- The **code pages** of a shared library are mapped read-only into every process that uses it, so the **same physical RAM** serves all of them (this is virtual memory sharing, Lesson 2.1).
- To update the library, you replace **one file**. Running programs need a restart to use it, since they keep the old version mapped.

### How the loader finds libraries

![Search order of the dynamic loader](diagrams/loader-search.png)

Search order (simplified):
1. `RPATH` / `RUNPATH` stored inside the program (set at link time).
2. `LD_LIBRARY_PATH` (environment variable, Lesson 3.2).
3. The cache `/etc/ld.so.cache`, rebuilt by **`ldconfig`** from `/etc/ld.so.conf` and `/etc/ld.so.conf.d/*.conf`.
4. The default directories, `/lib` and `/usr/lib` (including multiarch directories such as `/usr/lib/x86_64-linux-gnu`).

If a library cannot be found, the program does not start:

```
error while loading shared libraries: libfoo.so.1: cannot open shared object file: No such file or directory
```

### Naming and versioning (a favourite follow-up)

| Name | What it is | Used by |
|---|---|---|
| `libssl.so.3.0.13` | The real file (full version) | Nothing directly |
| `libssl.so.3` | The **soname**: the compatibility level, a symlink to the real file | **Programs record this** at link time |
| `libssl.so` | The **linker name**, a symlink to the current soname, in `-dev` packages | The compiler, when building |

A program built against `libssl.so.3` will accept any `3.x` build, so security fixes drop in, but it will **not** accept `libssl.so.4`, whose interface changed. This is how a distribution can update a library without breaking programs. (Many `lib...` packages, such as `libssl3`, carry the soname version in their name.)

### Tools

| Tool | Does |
|---|---|
| `ldd program` | Lists the shared libraries a program needs and where each is found. Caution: do not run it on untrusted programs, since it can execute code |
| `readelf -d program` or `objdump -p program` | Show `NEEDED`, `RPATH`, `SONAME` safely |
| `ldconfig` | Rebuilds the loader cache and soname symlinks |
| `ldconfig -p` | Prints the cache |
| `LD_LIBRARY_PATH=/path program` | Temporary extra search path |
| `LD_PRELOAD=lib.so program` | Load a library first, to override functions (debugging, interposition) |
| `file program` | Says "dynamically linked" or "statically linked" |

Libraries can also be loaded **while the program runs**, with `dlopen()`. This is how plugins work (and why a program can load drivers or modules on demand).

---

## 5. Why shared libraries are the default on Linux

| Benefit | Explanation |
|---|---|
| **Security fixes in one place** | When `libssl` has a vulnerability, the distribution ships one patched file and **every** program using it is fixed. This is the biggest reason distributions prefer shared |
| **Smaller programs and disk use** | One copy on disk instead of one per program |
| **Less RAM** | One copy of the library's code in memory, shared by all processes |
| **Update without rebuilding** | Replace the file, restart the program |
| **Plugins** | `dlopen` lets programs load modules at run time |
| **Licensing flexibility** | Dynamic linking to an LGPL library carries lighter obligations than static linking (see below) |

---

## 6. The real reasons to prefer static

This is the half of the question people skip. Give genuine reasons.

| Reason | Explanation |
|---|---|
| **Self-contained and portable** | A single file that runs on any Linux machine of the right architecture, with no dependency on what is installed. Ideal for distributing a tool to unknown systems |
| **No "dependency hell"** | You ship the exact library versions you tested. No "works on my machine", no missing `libfoo.so.1`, no incompatible version installed |
| **Simple deployment** | Copy one file. This is why Go, and Rust with musl, often produce static binaries, and why many container images use `FROM scratch` with one static binary |
| **Works in minimal or early environments** | Rescue tools, `initramfs` programs and BusyBox are often static, since the normal libraries may not be available yet |
| **Predictable behaviour** | The program cannot be broken, or changed, by a library update, `LD_LIBRARY_PATH` or `LD_PRELOAD` |
| **Slightly faster start, some optimisation** | No run-time library lookup and symbol resolution, and link-time optimisation can remove unused code. The gain is usually small |
| **Easier to reproduce** | The behaviour depends only on the binary |

---

## 7. The costs of static, and when to choose which

| Cost of static | Detail |
|---|---|
| **Security patching is harder** | Every program embedding the vulnerable library must be **rebuilt and redeployed**. You must also know which ones contain it. This is the main operational cost |
| **Larger binaries** | Each carries its own copy |
| **No memory sharing** | Each process has its own copy of the library's code in RAM |
| **glibc limits** | Fully static glibc programs struggle with features that load libraries at run time, such as name-service lookups (NSS) and `dlopen`. Alternatives: build against musl, or accept dynamic glibc |
| **Licence obligations** | Statically linking an **LGPL** library generally means you must let users relink your program with a modified library. Dynamic linking makes this easier to satisfy. GPL libraries impose copyleft either way |
| **Duplicated bugs** | Different programs may carry different old copies of the same library |

**Decision guide:**

| Prefer **shared** when | Prefer **static** when |
|---|---|
| You are building a **distribution** or system packages (Ubuntu, Debian) and want central security updates | You are shipping a **standalone tool** to many unknown machines |
| Many programs use the same library | The target is a **minimal container** or early-boot environment |
| Memory and disk use matter at scale | You need **exact, reproducible** behaviour |
| You use a plugin architecture | Deployment simplicity beats update simplicity |

**The modern middle road.** Containers, Snap and Flatpak keep shared libraries *inside* a bundle: the application carries its own libraries, as static linking would, but they are still separate `.so` files. (Lesson 5.3.)

---

## 8. A running-program subtlety

If a library file is replaced while a program is running, the **running process keeps using the old version**: it has the old file mapped by inode, and the package manager typically writes a new file and renames it. The old version stays in use until the process restarts. Ubuntu's `needrestart` tool detects services running with outdated libraries after an update.

---

## 9. Common misconceptions

| What people say | What is true |
|---|---|
| "Shared libraries are always better." | They are better for system-wide patching and memory. Static is better for portability and self-containment. |
| "Static libraries are faster." | Marginally at start-up. The difference is usually small. |
| "A static binary needs nothing." | It still needs a compatible kernel and CPU architecture. |
| "`ldd` is safe." | It can execute code in the program. Use `readelf -d` on unknown files. |
| "`LD_LIBRARY_PATH` is how you install libraries." | It is a temporary override. Install into standard paths and run `ldconfig`. |
| "Shared libraries use the same RAM only if the programs are the same." | Different programs share the library's code pages. |
| "Updating a library updates running programs." | They keep the old version until restarted. |

---

## 10. Tell it like this

**Step 1. Define both (25 seconds).**
> "A library is reusable compiled code. A **shared library**, a `.so` file, is a separate file that programs load at run time through the dynamic loader. Many programs share one copy on disk and its code pages in memory. A **static library**, a `.a` file, is copied into the executable at build time, so the program carries its own copy and needs nothing else at run time."

**Step 2. Why shared is the default (20 seconds).**
> "On a distribution like Ubuntu, shared libraries are the default, mainly because of maintenance: when a library such as OpenSSL has a vulnerability, you patch one file and every program is fixed. They also save disk and memory."

**Step 3. The case for static (35 seconds).**
> "But static is the better choice in some situations. A statically linked program is a single self-contained binary, so it runs on any machine with a compatible kernel, with no dependency problems or version mismatches. That's why it's popular for tools you distribute widely, for minimal container images, like a scratch image with one binary, and for early-boot or rescue environments. It's also predictable: nobody can break it by changing a library or setting `LD_LIBRARY_PATH`."

**Step 4. The trade-off and judgement (20 seconds).**
> "The cost is that security fixes mean rebuilding and redeploying every program that embeds the library, and binaries are larger with no memory sharing. So I'd use shared for system software and static, or bundled libraries, for portable standalone applications."

Total: about 100 seconds.

*Why this works for a question that presupposes "prefer static":* you answer the question that was asked (reasons for static) and show judgement by saying when shared wins.

---

## 11. Self-test

<details>
<summary>1. What is a shared library, and what loads it?</summary>

A `.so` file loaded at run time by the dynamic loader (`ld.so`), shared between programs.
</details>

<details>
<summary>2. Three reasons to prefer static linking?</summary>

Self-contained and portable, no dependency or version problems, simple deployment (single file, scratch containers), works in minimal or early environments, predictable behaviour.
</details>

<details>
<summary>3. The biggest drawback of static linking?</summary>

Security fixes need every affected program rebuilt and redeployed, and you must know which ones embed the library.
</details>

<details>
<summary>4. What does <code>ldconfig</code> do?</summary>

Rebuilds the loader cache (`/etc/ld.so.cache`) and soname symlinks from the configured library directories.
</details>

<details>
<summary>5. What is a soname?</summary>

The compatibility name of a shared library, for example `libssl.so.3`. Programs record it, so any compatible build can satisfy it.
</details>

<details>
<summary>6. What does "cannot open shared object file" mean and how would you debug it?</summary>

The loader could not find a needed library. Check with `ldd` (or `readelf -d` for untrusted files), then install the package, add a path through `ldconfig` configuration, or use `LD_LIBRARY_PATH` temporarily.
</details>

<details>
<summary>7. After updating a shared library, does a running program use the new one?</summary>

No. It keeps the old mapped version until restarted.
</details>

<details>
<summary>8. Why might a statically linked glibc program have trouble?</summary>

Features like name-service lookups and `dlopen` load libraries at run time. Use musl or dynamic linking if needed.
</details>

---

## 12. One-paragraph summary

A shared library is a separate file loaded at run time by the dynamic loader and shared by many programs, which saves disk and memory and lets one update fix every program. A static library is copied into each executable at build time, producing a self-contained, portable binary with no dependency problems, at the cost of larger binaries, no memory sharing and the need to rebuild everything to patch a vulnerability. Distributions prefer shared libraries for central security updates. Static linking is preferred for portable standalone tools, minimal containers and early-boot environments.

**Next:** `interview-prep.md` and `cheatsheet.md`, then Lesson 5.2 (apt and dpkg) and Lesson 5.3 (deb/rpm vs Snap/Flatpak).
