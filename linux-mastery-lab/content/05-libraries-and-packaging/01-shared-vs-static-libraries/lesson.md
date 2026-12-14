# Lesson 5.1: Shared Libraries vs Static Libraries

> **Interview question (Q6):** "What are shared libraries, and why would you prefer using static libraries over shared libraries?"
> **Priority:** High. **Reading time:** about 35 minutes.
> **Builds on:** Lesson 3.2 (`LD_LIBRARY_PATH`), Lesson 2.1 (pages, sharing memory).
> **Note the wording:** the question assumes you _would_ prefer static. A strong answer gives the real reasons for static **and** says when shared is the better choice.

## What you will be able to do after this lesson

- Define a library, a static library and a shared library.
- Explain, step by step, how a shared library is found and loaded when a program starts.
- Give the genuine reasons to prefer static linking, and the genuine costs.
- Explain why distributions like Ubuntu prefer shared libraries.
- Handle the follow-ups: `ldd`, `ldconfig`, `LD_LIBRARY_PATH`, soname, "dependency hell".

---

## 1. The problem: every program needs the same code

Here is a complete C program that prints "hello":

```c
#include <stdio.h>
int main(void){ printf("hello\n"); return 0; }
```

You wrote two lines. The code that actually turns `printf` into characters on the screen is hundreds of lines, and you did not write it. It lives in a **library**: a collection of ready-made, compiled code that many programs borrow. On Linux, functions such as `printf` come from the **C library**, called **glibc** on Ubuntu, which nearly every program uses.

So every program faces the same question: **how does it get the library's code?** There are exactly two answers.

1. **Copy the code into the program** when the program is built. That is a **static library**.
2. **Leave a note in the program** ("I need `printf`, from the file `libc.so.6`") and fetch the code from that separate file **each time the program starts**. That is a **shared library**.

> **Key idea** A static library is copied _into_ the program at build time. A shared library stays a _separate file_ that is loaded when the program runs, and one copy serves many programs.

### A cookbook picture

Many recipes use the same sub-recipe, say "how to make béchamel sauce".

- **Static**: you **print the béchamel recipe inside every cookbook**. Each book is self-contained and works in any kitchen. But 50 books carry 50 copies, and if the recipe has an error you must reprint all 50.
- **Shared**: you keep **one béchamel card** in the kitchen drawer, and every book says "see the card". Books are thin, and fixing the card fixes every dish. But if the card is missing, or someone swaps in a different version, the dishes go wrong.

Where the picture breaks: a cook reads the card only when needed, but a program loads its shared libraries **at start-up**, before `main()` runs. If a card is missing, the program does not start at all.

That is the whole trade-off: **self-containment versus sharing**.

---

## 2. Some words you need

Building a C program happens in two stages, and the vocabulary comes from them.

| Term               | Meaning                                                                                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Compile**        | Turn one source file (`hello.c`) into machine code. The result is an **object file** (`hello.o`): real machine code, but not yet a runnable program           |
| **Symbol**         | A named function or variable, such as `printf` or `main`                                                                                                      |
| **Link**           | The final build step. The **linker** joins object files and libraries into one **executable** (a runnable program), and settles where every symbol comes from |
| **Static library** | `libfoo.a`: an archive of object files. The linker **copies** the pieces your program uses into the executable                                                |
| **Shared library** | `libfoo.so` ("shared object"; `.dll` on Windows, `.dylib` on macOS). A separate file loaded **at run time**                                                   |
| **Dynamic loader** | The small program (`ld-linux-x86-64.so.2`, also called `ld.so`) that finds and loads shared libraries when a program starts                                   |

![Static and shared linking compared](diagrams/static-vs-shared.png)

Read the picture left to right. On the static side, each program carries its own copy of the library. On the shared side, both programs point at one file.

---

## 3. See it on a real Linux machine

You need a compiler for this, which Ubuntu does not install by default (`sudo apt install build-essential` provides it). Build the same program twice:

```bash
$ gcc hello.c -o hello                    # the normal way: shared
$ gcc -static hello.c -o hello-static     # copy libc into the program
```

Now ask the system what each one needs.

```bash
$ ldd hello
	linux-vdso.so.1 (0x00007ffd5a3f2000)
	libc.so.6 => /lib/x86_64-linux-gnu/libc.so.6 (0x00007f3c1e200000)
	/lib64/ld-linux-x86-64.so.2 (0x00007f3c1e4a5000)
$ ldd hello-static
	not a dynamic executable
```

The hexadecimal numbers are memory addresses. They change on every run, so yours will differ. Read the three lines of the first answer one at a time:

1. `linux-vdso.so.1` is a tiny library the **kernel** places into every process. There is no file for it on disk, which is why no path is shown.
2. `libc.so.6 => /lib/x86_64-linux-gnu/libc.so.6` says: "the program needs `libc.so.6`, and the loader found it at this path".
3. `/lib64/ld-linux-x86-64.so.2` is the **dynamic loader** itself.

The static program needs nothing, so `ldd` has nothing to list.

Two more checks make the difference visible:

- **Size.** `ls -l hello hello-static` shows the shared build at roughly 16 KB and the static one close to 1 MB, because the static one carries a copy of the C library code it uses. (Exact sizes depend on your compiler version.)
- **The note inside the program.** [`file`](/commands/file) `hello` reports _dynamically linked_, and `file hello-static` reports _statically linked_. The "note" itself is visible with `readelf -d`:

```bash
$ readelf -d hello | grep NEEDED
 0x0000000000000001 (NEEDED)             Shared library: [libc.so.6]
```

That one line is the entire link between your program and the C library: a file name, to be found later.

> **Try it** In the [playground](/playground), run `ldd /usr/bin/ls`. Besides `libc.so.6` you will see `libselinux.so.1` and `libpcre2-8.so.0`: [`ls`](/commands/ls) borrows code from three libraries. Then run `ldd /usr/bin/openssl` and find `libssl.so.3` and `libcrypto.so.3`, the OpenSSL libraries.

### Many programs, one file

Run `ldd` on almost any program in `/usr/bin` on Ubuntu and `libc.so.6` appears. If every program carried its own copy of a 2 MB library, a thousand programs would spend about 2 GB of disk on identical code. Shared, it is **one** 2 MB file (these sizes are illustrative). Memory benefits the same way, as section 5 explains.

### Proof that the difference is real

This worked example makes the "note" fail on purpose. Create two small files:

```c
/* greet.c: the library */
#include <stdio.h>
void greet(void) { printf("hello from libgreet\n"); }
```

```c
/* main.c: the program */
void greet(void);
int main(void) { greet(); return 0; }
```

Now build and run, step by step:

```bash
$ gcc -shared -fPIC -o libgreet.so greet.c       # 1. build a shared library
$ gcc main.c -L. -lgreet -o app                  # 2. link: record "I need libgreet.so"
$ ./app                                          # 3. run it
./app: error while loading shared libraries: libgreet.so: cannot open shared object file: No such file or directory
$ LD_LIBRARY_PATH=. ./app                        # 4. tell the loader where to look
hello from libgreet
```

1. `-shared` makes a shared library. `-fPIC` makes **position-independent code**, code that works at whatever memory address the loader puts it.
2. `-L.` tells the **linker** to look in the current directory, and `-lgreet` means "the library `libgreet`". The linker finds it, but does not copy it. It writes the note.
3. At run time the **loader** searches the standard places, not the current directory. It fails, and the program never starts.
4. `LD_LIBRARY_PATH` adds a directory to the loader's search for this one command. Now it works.

Now the static version of the same library:

```bash
$ gcc -c greet.c                          # compile to the object file greet.o
$ ar rcs libgreet.a greet.o               # pack it into a static library
$ gcc main.c libgreet.a -o app-static     # copy greet()'s code into the program
$ rm libgreet.so
$ ./app-static
hello from libgreet
```

Deleting `libgreet.so` breaks `app` for good, but `app-static` still runs, because the code is inside it. (Notice that `app-static` still uses the shared C library for `printf`. Only `libgreet` was copied in. `gcc -static` copies every library, as in `hello-static`.)

### Where you meet this in real life

| Where                                                                                                      | What it is                                                                                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A Windows error "`VCRUNTIME140.dll` was not found", or an installer that adds "Visual C++ Redistributable" | `.dll` files are Windows **shared libraries**. The program needed one that was not installed                                                                                                                                                                                |
| Linux: `error while loading shared libraries: libfoo.so.1: cannot open shared object file`                 | The same problem on Linux. The program needs a `.so` file the loader cannot find                                                                                                                                                                                            |
| **A security patch to OpenSSL** (`libssl`)                                                                 | `curl`, `git`, `apt` and Python all use it. Because it is **shared**, the distribution fixes **one file** and every program benefits. (Running services must be restarted to load the new file.) With **static** linking, every one of those programs would need rebuilding |
| Python's `import sqlite3`                                                                                  | Python loads the compiled part of the module, a `.so` file in its `lib-dynload` directory, **only when you import it**. A shared library used as a **plugin**                                                                                                               |
| A Go tool shipped as **one single file** you download and run                                              | Go makes it easy to build a **static** binary, so it needs nothing installed                                                                                                                                                                                                |
| A Docker image `FROM scratch` containing one program                                                       | Usually static: the image has no libraries, so the program must carry everything                                                                                                                                                                                            |
| BusyBox in rescue tools                                                                                    | Often built static, because the normal libraries may not be available                                                                                                                                                                                                       |

---

## 4. Static libraries

A static library (`libfoo.a`, an archive of object files) is **copied into the executable at link time**. The finished program contains the library code it needs and has no run-time dependency on the library file.

- Built with `gcc ... -static`, or by linking against `.a` files.
- The program is **larger**, since it carries its own copy.
- It runs on any machine with a compatible **kernel** and **CPU architecture**, whether or not the library is installed there.
- To update the library, you must **relink and redeploy** the program.

---

## 5. Shared libraries

A shared library (`libfoo.so`) is a **separate file loaded at run time**. Many programs use the same file.

- The executable stores only a **list of needed libraries** (the `NEEDED` entries you saw above) and the names of the functions it still needs.
- When it starts, the **dynamic loader** finds each library, maps it into the process's memory, and connects the program's calls to the library's functions.
- The library's **code pages** (its machine code, in 4 KB pages) are mapped read-only into every process that uses it, so the **same physical RAM** serves all of them. This is the page sharing of Lesson 2.1. Each process still gets its own copy of the library's writable data.
- To update the library, you replace **one file**. Running programs need a restart to use it (section 9).

### What happens when you run a dynamically linked program

```mermaid title="Starting a program that uses shared libraries"
flowchart TD
  A["You run ./app"] --> B["Kernel reads the program header"]
  B --> C["Kernel loads app and its loader, ld-linux-x86-64.so.2"]
  C --> D["Loader reads the NEEDED list"]
  D --> E{"Each library found?"}
  E -->|yes| F["Map it into memory, connect calls to functions"]
  F --> G["Jump to main()"]
  E -->|no| H["error while loading shared libraries"]
```

1. The **kernel** reads the program's header. It names an **interpreter**: the path of the dynamic loader.
2. The kernel loads the program **and the loader**, and starts the loader first.
3. The loader reads the `NEEDED` list.
4. For each name, it searches a fixed list of places (next section). The first match wins.
5. It maps each library into memory and links each function call to the right address.
6. Only then does your `main()` run. If any library is missing, step 4 fails and `main()` never runs.

### Where the loader looks, in order

```mermaid title="The loader's search order for each library"
flowchart TD
  S1["Step 1: RPATH stored in the program (old style, ignored if RUNPATH exists)"] --> S2["Step 2: LD_LIBRARY_PATH"]
  S2 --> S3["Step 3: RUNPATH stored in the program"]
  S3 --> S4["Step 4: /etc/ld.so.cache, built by ldconfig"]
  S4 --> S5["Step 5: default directories /lib and /usr/lib"]
  S5 --> X["Still not found: the program does not start"]
```

1. **RPATH**: a search path baked into the program at link time, in the old style. It is used only if the program has no RUNPATH.
2. **`LD_LIBRARY_PATH`**: an environment variable (Lesson 3.2) listing extra directories. Programs that run with raised privileges (setuid) ignore it, for safety.
3. **RUNPATH**: the modern form of a baked-in path. Ubuntu's linker writes RUNPATH when you ask for one (`-Wl,-rpath,DIR`), so in practice `LD_LIBRARY_PATH` is searched first.
4. **`/etc/ld.so.cache`**: an index of the libraries in the configured directories. **`ldconfig`** rebuilds it from `/etc/ld.so.conf` and `/etc/ld.so.conf.d/*.conf`. On Ubuntu this is where the multiarch directories such as `/usr/lib/x86_64-linux-gnu`, and `/usr/local/lib`, are listed.
5. The **default directories**, `/lib` and `/usr/lib`.

If no step finds the library, you get the error from the worked example:

```text
error while loading shared libraries: libfoo.so.1: cannot open shared object file: No such file or directory
```

> **Common mistake** Copying a new library into `/usr/local/lib` and expecting it to work at once. The loader reads the **cache**, and the cache does not know the new file yet. Run `sudo ldconfig` after installing a library by hand. (When `apt` installs a library, the package system runs `ldconfig` for you.)

### Naming and versioning (a favourite follow-up)

A library's interface can change in a way that breaks old programs. Linux handles this with three names per library. Using zlib, the compression library, on Ubuntu 22.04:

| Name             | What it is                                                                            | Used by                               |
| ---------------- | ------------------------------------------------------------------------------------- | ------------------------------------- |
| `libz.so.1.2.11` | The real file, with the full version                                                  | Nothing directly                      |
| `libz.so.1`      | The **soname**: the compatibility level. A symlink to the real file                   | **Programs record this** at link time |
| `libz.so`        | The **linker name**, a symlink to the current soname, installed by the `-dev` package | The compiler, when building           |

(On Ubuntu 24.04 the real file is `libz.so.1.3`. The soname, `libz.so.1`, is the same, so programs did not need rebuilding.)

A program built against soname `libssl.so.3` accepts any compatible `3.x` build, so security fixes drop in. It will **not** accept `libssl.so.4`, whose interface changed. That is how a distribution updates a library without breaking programs. Some libraries, OpenSSL 3 among them, ship the real file under the soname itself, with no longer name. Many `lib...` packages, such as `libssl3`, carry the soname number in the package name.

> **Check yourself** Why does the program record `libz.so.1` and not `libz.so.1.2.11`? _(Because then any compatible future build, such as `libz.so.1.3`, satisfies it.)_

### Tools

| Tool                                         | Does                                                                                                                                               |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ldd program`                                | Lists the shared libraries a program needs and where each is found. Caution: it may run code from the program, so do not use it on untrusted files |
| `readelf -d program` or `objdump -p program` | Show `NEEDED`, `RPATH`, `RUNPATH` and `SONAME` safely, without running anything                                                                    |
| `ldconfig`                                   | Rebuilds the loader cache and the soname symlinks                                                                                                  |
| `ldconfig -p`                                | Prints the cache                                                                                                                                   |
| `LD_LIBRARY_PATH=/path program`              | A temporary extra search directory                                                                                                                 |
| `LD_PRELOAD=lib.so program`                  | Load a library first, so its functions override others (debugging, interposition)                                                                  |
| [`file`](/commands/file) `program`           | Says "dynamically linked" or "statically linked"                                                                                                   |

Libraries can also be loaded **while the program runs**, with the `dlopen()` function. That is how plugins work: a program decides at run time which extra `.so` files to load.

---

## 6. Why shared libraries are the default on Linux

| Benefit                           | Explanation                                                                                                                                                                |
| --------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Security fixes in one place**   | When `libssl` has a vulnerability, the distribution ships one patched file and **every** program using it is fixed. This is the biggest reason distributions prefer shared |
| **Smaller programs and disk use** | One copy on disk instead of one per program                                                                                                                                |
| **Less RAM**                      | One copy of the library's code in memory, shared by all processes                                                                                                          |
| **Update without rebuilding**     | Replace the file, restart the program                                                                                                                                      |
| **Plugins**                       | `dlopen` lets programs load modules at run time                                                                                                                            |
| **Licensing flexibility**         | Dynamic linking to an LGPL library carries lighter obligations than static linking (section 8)                                                                             |

---

## 7. The real reasons to prefer static

This is the half of the question people skip. Give genuine reasons.

| Reason                                       | Explanation                                                                                                                                                     |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Self-contained and portable**              | A single file that runs on any Linux machine of the right architecture, whatever is installed. Ideal for distributing a tool to unknown systems                 |
| **No "dependency hell"**                     | **Dependency hell** is when programs need conflicting versions of a library, or a needed library is missing. Static linking ships the exact versions you tested |
| **Simple deployment**                        | Copy one file. This is why Go, and Rust with musl, often produce static binaries, and why many container images are `FROM scratch` with one static binary       |
| **Works in minimal or early environments**   | Rescue tools and early-boot programs are often static, since the normal libraries may not be available yet                                                      |
| **Predictable behaviour**                    | A library update, `LD_LIBRARY_PATH` or `LD_PRELOAD` cannot break or change the program                                                                          |
| **Slightly faster start, some optimisation** | No run-time library lookup, and the linker can drop unused code. The gain is usually small                                                                      |
| **Easier to reproduce**                      | The behaviour depends only on the binary                                                                                                                        |

---

## 8. The costs of static, and when to choose which

| Cost of static                  | Detail                                                                                                                                                                                                                                                                                   |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Security patching is harder** | Every program embedding the vulnerable library must be **rebuilt and redeployed**. You must also know which ones contain it. This is the main operational cost                                                                                                                           |
| **Larger binaries**             | Each carries its own copy                                                                                                                                                                                                                                                                |
| **No memory sharing**           | Each process has its own copy of the library's code in RAM                                                                                                                                                                                                                               |
| **glibc limits**                | Fully static glibc programs struggle with features that load libraries at run time, such as name-service lookups (NSS, used to look up users and host names) and `dlopen`. Alternatives: build against **musl** (a small C library designed for static linking), or accept dynamic glibc |
| **Licence obligations**         | Statically linking an **LGPL** library generally means you must let users relink your program with a modified library. Dynamic linking makes this easier to satisfy. GPL libraries impose copyleft either way (Lesson 9.1)                                                               |
| **Duplicated bugs**             | Different programs may carry different old copies of the same library                                                                                                                                                                                                                    |

**Decision guide:**

| Prefer **shared** when                                                                                    | Prefer **static** when                                          |
| --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| You are building a **distribution** or system packages (Ubuntu, Debian) and want central security updates | You are shipping a **standalone tool** to many unknown machines |
| Many programs use the same library                                                                        | The target is a **minimal container** or early-boot environment |
| Memory and disk use matter at scale                                                                       | You need **exact, reproducible** behaviour                      |
| You use a plugin architecture                                                                             | Deployment simplicity beats update simplicity                   |

**The modern middle road.** Containers, Snap and Flatpak keep shared libraries _inside_ a bundle: the application carries its own libraries, as static linking would, but they are still separate `.so` files (Lesson 5.3).

---

## 9. A running-program subtlety

Suppose `apt` installs a fixed `libssl` while a web server is running. Does the web server now use the fixed code? **No.**

1. The package manager writes the new library as a new file and renames it over the old name.
2. The running process still has the **old file** mapped into its memory. The old file has no name any more, but its data stays on disk while it is in use. (A file's _inode_, its record on disk, is freed only when no name points to it **and** no process has it open, [Lesson 4.2](../../04-files-permissions-storage/02-hard-links-vs-symlinks/lesson.md).)
3. The process keeps running the old, vulnerable code until it is **restarted**.

On a real Linux machine you can see this: in `/proc/<PID>/maps`, the old library's line ends in `(deleted)`. Ubuntu's `needrestart` tool checks for exactly this after an upgrade and offers to restart the affected services.

> **Key idea** Updating a shared library fixes programs **the next time they start**. A security update is not finished until the services using the library have been restarted.

---

## 10. Common misconceptions

| What people say                                                        | What is true                                                                                                |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| "Shared libraries are always better."                                  | They are better for system-wide patching and memory. Static is better for portability and self-containment. |
| "Static libraries are faster."                                         | Marginally at start-up. The difference is usually small.                                                    |
| "A static binary needs nothing."                                       | It still needs a compatible kernel and CPU architecture.                                                    |
| "`ldd` is safe."                                                       | It can execute code in the program. Use `readelf -d` on unknown files.                                      |
| "`LD_LIBRARY_PATH` is how you install libraries."                      | It is a temporary override. Install into a standard directory and run `ldconfig`.                           |
| "Shared libraries use the same RAM only if the programs are the same." | Different programs share the library's code pages.                                                          |
| "Updating a library updates running programs."                         | They keep the old version until restarted.                                                                  |

---

## 11. Tell it like this

**Step 1. Define both (25 seconds).**

> "A library is reusable compiled code. A **shared library**, a `.so` file, is a separate file that programs load at run time through the dynamic loader. Many programs share one copy on disk and its code pages in memory. A **static library**, a `.a` file, is copied into the executable at build time, so the program carries its own copy and needs nothing else at run time."

**Step 2. Why shared is the default (20 seconds).**

> "On a distribution like Ubuntu, shared libraries are the default, mainly because of maintenance: when a library such as OpenSSL has a vulnerability, you patch one file and every program is fixed. They also save disk and memory."

**Step 3. The case for static (35 seconds).**

> "But static is the better choice in some situations. A statically linked program is a single self-contained binary, so it runs on any machine with a compatible kernel, with no dependency problems or version mismatches. That's why it's popular for tools you distribute widely, for minimal container images, like a scratch image with one binary, and for early-boot or rescue environments. It's also predictable: nobody can break it by changing a library or setting `LD_LIBRARY_PATH`."

**Step 4. The trade-off and judgement (20 seconds).**

> "The cost is that security fixes mean rebuilding and redeploying every program that embeds the library, and binaries are larger with no memory sharing. So I'd use shared for system software and static, or bundled libraries, for portable standalone applications."

Total: about 100 seconds.

_Why this works for a question that presupposes "prefer static":_ you answer the question that was asked (reasons for static) and show judgement by saying when shared wins.

---

## 12. Self-test

<details>
<summary>1. What is a shared library, and what loads it?</summary>

A `.so` file that programs load at run time, shared between programs. The dynamic loader (`ld.so`, `ld-linux-x86-64.so.2`) finds and loads it when the program starts.
</details>

<details>
<summary>2. Three reasons to prefer static linking?</summary>

Any three of: self-contained and portable, no dependency or version problems, simple deployment (one file, scratch containers), works in minimal or early environments, predictable behaviour.
</details>

<details>
<summary>3. The biggest drawback of static linking?</summary>

Security fixes need every affected program rebuilt and redeployed, and you must know which ones embed the library.
</details>

<details>
<summary>4. What does <code>ldconfig</code> do?</summary>

Rebuilds the loader cache (`/etc/ld.so.cache`) and the soname symlinks from the configured library directories (`/etc/ld.so.conf` and `/etc/ld.so.conf.d/`).
</details>

<details>
<summary>5. What is a soname?</summary>

The compatibility name of a shared library, for example `libssl.so.3` or `libz.so.1`. Programs record it at link time, so any compatible build with that soname satisfies them.
</details>

<details>
<summary>6. What does "cannot open shared object file" mean and how would you debug it?</summary>

The loader could not find a needed library, so the program never started. Check with `ldd` (or `readelf -d` for untrusted files) to see which library is missing. Then install the package that provides it, or add its directory through `/etc/ld.so.conf.d/` and run `sudo ldconfig`. Use `LD_LIBRARY_PATH` only as a temporary test.
</details>

<details>
<summary>7. After updating a shared library, does a running program use the new one?</summary>

No. It keeps the old file mapped until it is restarted.
</details>

<details>
<summary>8. Why might a statically linked glibc program have trouble?</summary>

Features like name-service lookups (NSS) and `dlopen` load libraries at run time, which a fully static glibc program cannot do cleanly. Use musl, or dynamic linking, if you need them.
</details>

<details>
<summary>9. You set <code>LD_LIBRARY_PATH=/opt/new</code>, and a program built with a RUNPATH of <code>/opt/old</code> loads the library from <code>/opt/new</code>. Why?</summary>

The loader searches `LD_LIBRARY_PATH` before RUNPATH. Only the old-style RPATH is searched before `LD_LIBRARY_PATH`, and RPATH is ignored when a RUNPATH is present.
</details>

<details>
<summary>10. You copied <code>libgreet.so</code> into <code>/usr/local/lib</code>, but the program still fails with "cannot open shared object file". What did you forget, and why does it matter?</summary>

`sudo ldconfig`. The loader finds libraries in `/usr/local/lib` through the cache `/etc/ld.so.cache`, and the cache is only rebuilt when `ldconfig` runs.
</details>

<details>
<summary>11. <code>apt upgrade</code> has just installed a patched OpenSSL. Is a web server started last week protected yet? What do you do?</summary>

Not yet. It still runs the old library code it mapped at start-up. Restart the web server (and any other service using `libssl`). `needrestart` lists the services that need it.
</details>

---

## 13. One-paragraph summary

A shared library is a separate file that the dynamic loader finds and loads when a program starts, and many programs share it, which saves disk and memory and lets one update fix every program once they restart. A static library is copied into each executable at build time, producing a self-contained, portable binary with no dependency problems, at the cost of larger binaries, no memory sharing and the need to rebuild everything to patch a vulnerability. Distributions prefer shared libraries for central security updates. Static linking is preferred for portable standalone tools, minimal containers and early-boot environments.

**Next:** `interview-prep.md` and `cheatsheet.md`, then Lesson 5.2 (apt and dpkg) and Lesson 5.3 (deb/rpm vs Snap/Flatpak).
