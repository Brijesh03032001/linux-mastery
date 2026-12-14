# Lesson 8.5: WSL (Windows Subsystem for Linux)

> **Interview question (Q17):** "Have you ever worked with WSL in Windows?"
> **Priority:** High (an "experience" question). **Reading time:** about 30 minutes.
> **Builds on:** Lesson 8.1 (VMs and containers), Lesson 6.1 (systemd).
> **Important:** this question asks about _your_ experience. Section 8 shows how to answer honestly at each level.

## What you will be able to do after this lesson

- Explain what WSL is, and the difference between WSL 1 and WSL 2.
- Explain how WSL 2 works (lightweight VM, real Linux kernel) and its file-system boundary.
- Describe systemd in WSL, interoperability, and common uses and limits.
- Answer the "have you used it?" question truthfully, with substance.

---

## 1. The problem: Linux tools on a Windows computer

You are a Windows user who sometimes needs a Linux environment: a shell, `apt`, Linux build tools, a Linux-only program. Your options used to be:

- **Dual boot**: install both systems and restart into Linux. You lose Windows while you are in Linux.
- **A full virtual machine**: heavy, set up by hand from an installer, in a separate window.
- **Docker Desktop**: containers only, not a Linux desktop or shell to live in.

> **Analogy** WSL is a **well-furnished guest room inside your Windows house**. You walk through a door (`wsl` in a terminal) and you are in a real Ubuntu shell, in seconds, with no separate window, no ISO to install and no reboot. Files can be passed between the rooms. Windows manages the room for you. Where it breaks: the room's foundations (the Linux kernel) are supplied by Microsoft, not by you, so you cannot rebuild them the way you could on your own Linux machine.

> **Key idea** WSL lets you run a genuine Linux environment directly on Windows, with Linux command-line tools and applications, and without a traditional virtual machine setup.

A **distribution** (or _distro_) is a complete packaged Linux system such as Ubuntu or Debian: the tools, libraries and package manager, everything except (in WSL's case) the kernel.

---

## 2. WSL 1 and WSL 2

There have been two designs, and the difference between them is the one fact every interviewer expects. It is the same question as [Lesson 8.1](../01-containers-vs-vms/lesson.md): **is there a real Linux kernel, or not?**

![The two architectures](diagrams/wsl-architecture.png)

|                                         | WSL 1 (2016)                                                                    | WSL 2 (2019, the default now)                                                                         |
| --------------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Linux kernel                            | **None.** A translation layer converts Linux system calls into Windows NT calls | **A real Linux kernel**, built and shipped by Microsoft, running in a lightweight VM                  |
| Technology                              | Emulation of the Linux system-call interface                                    | A managed **lightweight utility VM** on the Hyper-V platform                                          |
| Linux compatibility                     | Partial (some system calls and features missing)                                | **Full system-call compatibility**, including Docker, `systemd` and most kernel features              |
| Performance on files inside Linux       | Slower                                                                          | **Much faster** (a real ext4 filesystem on a virtual disk)                                            |
| Performance on Windows files (`/mnt/c`) | Faster                                                                          | Slower, since access crosses the VM boundary                                                          |
| Memory                                  | Shares Windows memory                                                           | A VM that, by default, can use up to a share of host RAM (the docs give 50% by default), configurable |

Two terms in that table:

- A **system call** is a request a program makes to the kernel ("open this file", "send these bytes"). WSL 1 had no Linux kernel to receive these, so it **translated** each one into the nearest Windows equivalent. Calls with no good equivalent did not work, which is why compatibility was partial.
- A **utility VM** is a VM that Windows creates and manages itself, with no installer, settings window or boot menu for you to handle.

In WSL 2 the distribution's files live inside a virtual disk file (`ext4.vhdx`). The VM starts in a second or two, shuts itself down when idle, and Windows manages it. You can set limits (`memory`, `processors`, `swap`) in `%UserProfile%\.wslconfig`.

**The answer to "is WSL a VM?":** WSL 1 is not. WSL 2 is, but a very light one that Windows runs for you. This links directly back to Q14: **WSL 2 runs a real Linux kernel in a VM, and Linux distributions inside it share that kernel.**

> **Try it** In the [playground](/playground), run `uname -r`. It prints a release ending in `-generic`, the name Ubuntu gives its own kernel. In Ubuntu on WSL 2, the same command prints a release containing `microsoft-standard-WSL2`: the distribution is Ubuntu, but the kernel underneath is Microsoft's, shared by every distro you install. That is the container idea from Lesson 8.1 again, one level up.

---

## 3. How you use it

- Install a distribution (Ubuntu is the usual choice) with `wsl --install`, then run `wsl` or open the Ubuntu app.
- Manage it from Windows: `wsl --list --verbose` (shows state and version), `wsl --shutdown` (stops the VM), `wsl --terminate <distro>`, `wsl --set-version <distro> 2`.
- Everything inside is normal Linux: [`apt`](/commands/apt), `bash`, [`ssh`](/commands/ssh), compilers, Python, Node, Docker.
- **GUI apps** (WSLg) and **GPU** support work in recent versions.

### Files across the boundary

| Direction                 | Path                              | Note                                                                         |
| ------------------------- | --------------------------------- | ---------------------------------------------------------------------------- |
| Linux sees Windows drives | `/mnt/c`, `/mnt/d`                | Mounted by **DrvFs**. Convenient but slower in WSL 2. Permissions are mapped |
| Windows sees Linux files  | `\\wsl.localhost\Ubuntu\home\you` | A network-style share served by WSL                                          |

Why is `/mnt/c` slow in WSL 2? The Windows drive is outside the VM. Every file the Linux side opens there becomes a request passed across the VM boundary to Windows and back. One large file is fine. A build that touches thousands of small files pays that cost thousands of times.

```mermaid title="Which side should your files live on?"
flowchart LR
  LT["Linux tools in WSL 2"] -->|"fast"| LF["Linux files: ~/project"]
  LT -->|"slow: crosses the VM boundary"| WF["Windows files: /mnt/c"]
  WA["Windows apps"] -->|"fast"| WF
  WA -->|"slower: network-style share"| LF
```

**Good practice:** keep your projects **inside the Linux filesystem** (`~/project`), not on `/mnt/c`, for speed and correct permissions.

> **Common mistake** Cloning a repository to `C:\Users\you\code` and building it from WSL through `/mnt/c`. It works, but slowly, and Linux file permissions (such as the execute bit from [`chmod`](/commands/chmod)) may not behave as on a real Linux disk. Clone inside WSL instead, for example to `~/code`.

### Interoperability

- Run Windows programs from Linux (`explorer.exe .`, `notepad.exe file`), and Linux commands from Windows (`wsl ls -l`).
- Linux's `PATH` includes Windows directories by default (`appendWindowsPath`).
- Pipes work across both worlds.

### systemd in WSL

Ubuntu expects `systemd` as PID 1 (the first process, which starts and supervises services; see [Lesson 6.1](../../06-systemd-and-services/01-systemd-basics/lesson.md)). Recent WSL versions support it. Per Microsoft's documentation, you enable it by adding to `/etc/wsl.conf`:

```text
[boot]
systemd=true
```

then restart with `wsl.exe --shutdown`. After that [`systemctl`](/commands/systemctl) works, and services and snaps can run. Without it, WSL starts a small init of its own instead of systemd. Microsoft's documentation also notes that the current Ubuntu installed by `wsl --install` has systemd turned on already; for other distros, check.

> **Try it** On a Windows machine with WSL, open Ubuntu and run `ps -p 1 -o comm=`. If it prints `systemd`, systemd is PID 1. If it prints something else, WSL's own init is running, and the setting above is off. (In the [playground](/playground), the same command prints `systemd`, as on any normal Ubuntu.)

### Configuration files

| File                       | Where              | Scope                                                                              |
| -------------------------- | ------------------ | ---------------------------------------------------------------------------------- |
| `/etc/wsl.conf`            | Inside each distro | Per-distro settings: automount, network, interop, default user, systemd            |
| `%UserProfile%\.wslconfig` | On Windows         | Global WSL 2 VM settings: memory, processors, swap, networking mode, custom kernel |

Changes apply after the VM fully stops and restarts. Closing the terminal window is not enough: run `wsl --shutdown`, then start the distro again.

### Networking

WSL 2 uses **NAT** by default (the VM has its own virtual network), with `localhost` forwarding so services in Linux can be reached from Windows. **NAT** (network address translation) means the VM sits on a small private network behind Windows, which forwards traffic for it, much as a home router does for your laptop. A **mirrored** networking mode (Windows 11 22H2 and later) makes WSL share Windows' network interfaces. Docker Desktop on Windows can also use the WSL 2 backend.

---

## 4. Why people use it

| Use                                                 | Reason                                                                                     |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| **Development** for Linux targets from a Windows PC | Same tools, shell and packages as production                                               |
| **Learning Linux**                                  | A real Ubuntu without dual boot or a VM                                                    |
| **Docker and Kubernetes** tooling                   | WSL 2 backend for Docker Desktop                                                           |
| **Running Linux-only tools**                        | `grep`, `awk`, `make`, `ssh`, `rsync`, build chains                                        |
| **Testing** scripts and packages on Ubuntu          | Including with systemd enabled                                                             |
| **Machine learning with GPUs**                      | GPU compute support (the GPU is shared with Windows, not handed over to Linux exclusively) |

## 5. Limits and gotchas

- **It is not a full Linux machine.** The kernel is Microsoft's, not Ubuntu's, so you cannot choose or install a distribution kernel as a normal Ubuntu would, and some kernel features or modules need a custom kernel.
- **No normal boot.** The VM is started by Windows. There is no bootloader or firmware to configure.
- **Performance trap:** working on `/mnt/c` in WSL 2 is slow for file-heavy operations.
- **Networking:** NAT can complicate inbound connections from other machines unless you forward ports or use mirrored mode.
- **Resource use:** the VM can hold memory. Limit it in `.wslconfig`.
- **Not a production server platform.** It is a developer convenience.
- **Windows 10 and 11.** Some options (mirrored networking, `autoMemoryReclaim`) need Windows 11.

---

## 6. How WSL compares

|                                     | WSL 2                           | Full VM (Hyper-V, VirtualBox) | Dual boot                  | Docker Desktop      |
| ----------------------------------- | ------------------------------- | ----------------------------- | -------------------------- | ------------------- |
| Real Linux kernel                   | Yes (Microsoft's)               | Yes (your choice)             | Yes                        | Yes, in a hidden VM |
| Setup effort                        | Minutes                         | Install an ISO, configure     | Partition, install, reboot | Install             |
| Start                               | A second or two                 | Boot                          | Reboot                     | Seconds             |
| Integration with Windows            | Very high                       | Low                           | None while booted          | Medium              |
| Choose your own kernel/distro fully | Limited                         | Yes                           | Yes                        | n/a                 |
| Containers                          | Yes, and Docker Desktop uses it | Yes                           | Yes                        | Yes                 |

---

## 7. Common misconceptions

| What people say                              | What is true                                                                    |
| -------------------------------------------- | ------------------------------------------------------------------------------- |
| "WSL is an emulator."                        | WSL 1 translated system calls. WSL 2 runs a real Linux kernel in a VM.          |
| "WSL 2 is just Docker."                      | Different. WSL gives a full Linux distro shell. Docker uses WSL 2 as a backend. |
| "WSL has no VM."                             | WSL 2 uses a lightweight VM that Windows manages.                               |
| "Files on `/mnt/c` are as fast as in Linux." | They cross the VM boundary and are much slower.                                 |
| "WSL cannot run systemd."                    | It can, when `[boot] systemd=true` is set.                                      |
| "WSL is the same as Cygwin or Git Bash."     | Those are Windows ports of tools. WSL runs real Linux binaries.                 |

---

## 8. How to answer "Have you ever worked with WSL?"

This is an experience question. Do not bluff. Pick the honest tier that fits you (see [how to answer experience questions](../../00-roadmap/02-how-to-answer.md), section 4). An interviewer who hears a claim will ask a follow-up about it, so the safest answer is always the true one.

**If you have used it:**

> "Yes. I used WSL 2 with Ubuntu on my Windows machine for [development, learning, running Docker]. I kept my projects in the Linux filesystem for speed, enabled systemd through `/etc/wsl.conf`, and used `.wslconfig` to limit memory. One thing I noticed was [something specific, for example that `/mnt/c` was slow, or how `localhost` forwarding worked]."

**If you have not used it but know it:**

> "I haven't used it day to day, but I understand how it works. WSL 2 runs a real Linux kernel in a lightweight VM that Windows manages, so Ubuntu runs with full system-call compatibility, and you can enable systemd through `wsl.conf`. WSL 1 was a translation layer. It's a convenient way to get Ubuntu on Windows, and I'm comfortable working with Ubuntu elsewhere, so I'd pick it up quickly."

Fill in the first one only with things that are true for you. If you did not do one of the things it mentions (for example, you never touched `.wslconfig`), remove that part rather than keep it.

---

## 9. Tell it like this (the "know it" version)

**Step 1. What it is (15 seconds).**

> "WSL is the Windows Subsystem for Linux. It lets you run a real Linux environment, like Ubuntu, directly on Windows, with a native Linux shell and tools."

**Step 2. How it works (25 seconds).**

> "WSL 1 translated Linux system calls to Windows. WSL 2, the default, runs a real Linux kernel in a lightweight VM that Windows manages, so it has full compatibility, including Docker and systemd. The distro lives on a virtual ext4 disk, and Windows drives show up under `/mnt/c`."

**Step 3. The practical points (20 seconds).**

> "I'd keep project files inside the Linux filesystem because `/mnt/c` is slower, and configure limits in `.wslconfig`. It's great for development and learning, though it isn't a replacement for a real Linux server."

**Step 4. Your experience, honestly (15 seconds).**

> Use one of the two statements in section 8.

---

## 10. Self-test

<details>
<summary>1. What is WSL?</summary>

A Windows feature that runs a real Linux environment, such as Ubuntu, directly on Windows.
</details>

<details>
<summary>2. WSL 1 versus WSL 2?</summary>

WSL 1 translates Linux system calls to Windows, with no Linux kernel. WSL 2 runs a real Linux kernel inside a lightweight VM, with full compatibility and faster Linux filesystem performance.
</details>

<details>
<summary>3. Where should you keep project files in WSL 2, and why?</summary>

In the Linux filesystem (`~/project`). Files on `/mnt/c` cross the VM boundary and are much slower, with different permission handling.
</details>

<details>
<summary>4. How do you enable systemd in WSL?</summary>

Add `[boot]` and `systemd=true` to `/etc/wsl.conf`, then run `wsl --shutdown` and restart.
</details>

<details>
<summary>5. What are <code>wsl.conf</code> and <code>.wslconfig</code>?</summary>

`/etc/wsl.conf` configures one distro (automount, network, interop, systemd). `.wslconfig` on Windows configures global WSL 2 VM settings such as memory and processors.
</details>

<details>
<summary>6. Is WSL 2 a virtual machine?</summary>

Yes, a lightweight utility VM that Windows manages, running a real Linux kernel shared by the installed distributions.
</details>

<details>
<summary>7. In Ubuntu on WSL 2, <code>uname -r</code> shows a release containing <code>microsoft-standard-WSL2</code>, not an Ubuntu kernel. Why?</summary>

All WSL 2 distros run on the one Linux kernel that Microsoft ships inside the utility VM. Ubuntu supplies only the user space (tools, libraries, `apt`). It is the same pattern as a container: the distro shares a kernel it did not bring.
</details>

<details>
<summary>8. A build of a project stored under <code>/mnt/c/Users/you/app</code> is very slow in WSL 2. What do you change, and why does it help?</summary>

Move (or clone) the project into the Linux filesystem, for example `~/app`. Files there live on the VM's own ext4 disk, so the build no longer sends every file access across the VM boundary to Windows.
</details>

<details>
<summary>9. You set a memory limit in <code>.wslconfig</code>, closed the terminal and reopened it, but the limit is not applied. What did you forget?</summary>

The VM must fully stop before new settings apply. Closing a terminal does not stop it. Run `wsl --shutdown`, then start the distro again.
</details>

---

## 11. One-paragraph summary

WSL runs a real Linux environment on Windows. WSL 1 translated Linux system calls to Windows, while WSL 2, the default, runs a real Linux kernel in a lightweight VM that Windows manages, giving full compatibility, systemd support through `wsl.conf`, fast access to files inside the Linux filesystem and slower access to Windows files under `/mnt/c`. It is a convenient development and learning tool and not a server platform. Answer the experience question honestly, with specifics if you have used it and with accurate understanding if you have not.

**Next:** `interview-prep.md` and `cheatsheet.md`, then Lesson 9.1 (open-source licences).
