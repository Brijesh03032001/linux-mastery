# Interview Prep: Shared vs Static Libraries (Q6)

## The question, word for word

> "What are shared libraries, and why would you prefer using static libraries over shared libraries?"

**Type:** "What is X?" plus a **loaded premise** ("why would you prefer static"). Define shared libraries, answer the premise honestly with real reasons for static, then show judgement by saying when shared is better.

**What the interviewer is listening for:** `.so` loaded at run time by the dynamic loader; real reasons for static (portability, no dependency problems, containers); the main cost (security patching); and balanced judgement.

---

## The 30-second answer

> "A shared library is a `.so` file that programs load at run time through the dynamic loader, so many programs share one copy on disk and in memory, and one update fixes them all. A static library is copied into the executable at build time. I'd prefer static when I want a self-contained, portable binary with no dependency or version problems, like a tool I ship to many machines or a minimal container image. The cost is that security fixes mean rebuilding everything, so for system software I'd stay with shared."

---

## The narrated answer (about 100 seconds)

| Beat                             | Say                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Delivery                                                    |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| **1. Define both**               | "A library is reusable compiled code. A **shared library**, a `.so` file, is a separate file that programs load at run time through the dynamic loader. Many programs share one copy on disk and its code pages in memory. A **static library**, a `.a` file, is copied into the executable at build time, so the program carries its own copy and needs nothing else at run time."                                                                                                                | Clear and even. Two definitions, balanced.                  |
| **2. Why shared is the default** | "On a distribution like Ubuntu, shared libraries are the default, mainly because of maintenance: when a library such as OpenSSL has a vulnerability, you patch one file and every program is fixed. They also save disk and memory."                                                                                                                                                                                                                                                               | Say "one file" with emphasis.                               |
| **3. The case for static**       | "But static is the better choice in some situations. A statically linked program is a single self-contained binary, so it runs on any machine with a compatible kernel, with no dependency problems or version mismatches. That's why it's popular for tools you distribute widely, for minimal container images, like a scratch image with one binary, and for early-boot or rescue environments. It's also predictable: nobody can break it by changing a library or setting `LD_LIBRARY_PATH`." | This beat answers what was asked. Give it your best energy. |
| **4. Trade-off and judgement**   | "The cost is that security fixes mean rebuilding and redeploying every program that embeds the library, and binaries are larger with no memory sharing. So I'd use shared for system software and static, or bundled libraries, for portable standalone applications."                                                                                                                                                                                                                             | Final, balanced. Then stop.                                 |

---

## Follow-up questions and answers

**Q. How does a program find its shared libraries?**
The kernel starts the dynamic loader named in the program's interpreter header. The loader reads the list of needed libraries and searches the old-style `RPATH` (only if there is no `RUNPATH`), then `LD_LIBRARY_PATH`, then `RUNPATH`, then the cache `/etc/ld.so.cache`, then the defaults `/lib` and `/usr/lib`. If one is missing, the program fails with "cannot open shared object file".

**Q. What does `ldd` do?**
Prints the shared libraries a program needs and where each resolves. It can execute code in the program, so do not run it on untrusted files. `readelf -d` is safe.

**Q. What does `ldconfig` do?**
Rebuilds `/etc/ld.so.cache` and the soname symlinks from the directories listed in `/etc/ld.so.conf` and `/etc/ld.so.conf.d`.

**Q. What is a soname?**
The compatibility name of a library, like `libssl.so.3`. Programs record it at link time. Any build with that soname satisfies them, which lets security updates drop in. A new soname, like `libssl.so.4`, signals an incompatible interface.

**Q. What is `LD_LIBRARY_PATH` and why is it discouraged for permanent use?**
An environment variable adding directories to the loader's search. It affects every program started from that environment, can pick unintended versions, and is a security risk. For permanent additions use `ldconfig` configuration or `RPATH`.

**Q. What is `LD_PRELOAD`?**
Loads a given library first so its functions override later ones. Used for debugging, profiling and interposition. Setuid programs ignore it.

**Q. What is `dlopen`?**
Loads a shared library at run time, when the program decides, which is how plugin systems work.

**Q. After a library update, why might a service still be vulnerable?**
Running processes keep the old library mapped until restarted. Tools like `needrestart` detect services using outdated libraries.

**Q. Do shared libraries really save RAM?**
Yes. The read-only code pages of a library are mapped into every process that uses it, sharing the same physical frames. Writable data is per process.

**Q. What is "dependency hell"?**
The situation where programs need conflicting versions of libraries, or a library is missing. Static linking, containers, Snap and Flatpak avoid it by bundling the versions each program needs.

**Q. What are the licensing implications?**
For LGPL libraries, dynamic linking is generally simpler to comply with, since users can swap the library. Static linking usually requires providing the means to relink. GPL libraries apply copyleft either way. (Lesson 9.1.)

**Q. Why do Go and Rust programs often come as static binaries?**
It makes deployment trivial: one file, no dependency on the host's libraries. Go can avoid the C library entirely, and Rust can target musl for a static build.

**Q. Can you fully statically link a C program on Ubuntu?**
Yes, with `gcc -static` and the static glibc, but features that load libraries at run time (NSS name lookups, `dlopen`) can misbehave. musl is an alternative libc.

**Q. How do containers relate to this?**
A container image bundles an application with its own userland libraries, so it behaves like a static bundle with respect to the host, while inside it still uses shared libraries.

---

## Traps to avoid

| Trap                                         | Say this instead                                                    |
| -------------------------------------------- | ------------------------------------------------------------------- |
| Only defending shared, ignoring the question | Give real reasons for static first, then judgement                  |
| "Static is faster."                          | "Slightly at start-up. The real benefit is portability."            |
| "Static means no dependencies at all."       | "No library dependencies. Still needs a compatible kernel and CPU." |
| Forgetting the security cost                 | Always state it: rebuild everything to patch                        |
| "`ldd` is safe."                             | "Use `readelf -d` on files you do not trust."                       |

## If you blank out

> "Shared libraries are loaded at run time and shared between programs. Static ones are built into the executable. I'd pick static for a portable, self-contained binary, and shared when I want central security updates."

## Delivery notes

- The question's premise is a small test. Answer it, then show you know the other side.
- Have `ldd`, `ldconfig` and the soname ready. They are the usual follow-ups.
