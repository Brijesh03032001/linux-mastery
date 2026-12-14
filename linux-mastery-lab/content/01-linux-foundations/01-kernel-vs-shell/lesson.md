# Lesson 1.1: The Kernel and the Shell

> **Interview question (Q2):** "What is the difference between the Linux kernel and the Linux shell?"
> **Priority:** High (asked directly). **Reading time:** about 30 minutes.
>
> **What the interviewer is really testing:** not whether you can recite two definitions, but whether you know that **the shell is an ordinary program with no special powers**, that **only the kernel touches the hardware**, and that programs reach the kernel through **system calls**. One concrete example is what separates a strong answer from a memorised one.

## The whole answer in three sentences

1. The **kernel** is the privileged core of the operating system. It controls the hardware: CPU time, memory, disks and networking.
2. The **shell** is an ordinary program that reads the commands you type and starts other programs.
3. Programs reach the kernel only through **system calls**, which is the one controlled door into it.

Everything else in this lesson is the reasoning behind those three sentences, and the examples that prove them.

## What you will be able to do after this lesson

- Define the kernel and the shell in one sentence each.
- Explain why the shell is an ordinary program with no special powers.
- Explain what a system call is and why programs cannot skip it.
- Follow one command, `cat /etc/hostname`, from your keyboard to the hardware and back.
- Answer the follow-up questions an interviewer is likely to ask next.

---

## 1. Start with a hotel

Before any definitions, a picture.

A large hotel has a back office. The management team there holds the master keys, runs the electricity and water, and decides who gets which room. Guests never walk into the back office. A guest who wants something fills in one of a small, fixed set of request forms: "book a room", "open this door", "send this parcel".

In the lobby stands a concierge. The concierge listens to guests in plain language ("a taxi at eight and a table for two") and turns that wish into the right request forms. The important detail: the concierge has **no master key**. When the concierge needs something done, they fill in the same forms every guest fills in.

Map it to Linux:

| Hotel                  | Linux                                                     |
| ---------------------- | --------------------------------------------------------- |
| Back office management | **Kernel**                                                |
| Request forms          | **System calls**                                          |
| Guests                 | **Programs** (your editor, your browser, a Python script) |
| Concierge              | **Shell**                                                 |

The kernel is the powerful core that controls the machine. The shell is a helpful program that turns your typed words into work for that core, and it uses the same forms as everyone else.

> **Analogy** Where it breaks: a hotel has one concierge, but Linux can run many shells at once, and you can swap the concierge (switch from `bash` to `zsh`) without touching the back office at all.

Here is the same picture drawn for a real Linux system. Read it from top to bottom. The shell sits in the same box as ordinary programs, and everything crosses the same single door to reach the kernel.

![The layers of a Linux system: user space, the system call door, the kernel, and the hardware](diagrams/layers.png)

> **Key idea** The kernel _does_; every other program, the shell included, _asks_.

### See it for yourself (5 minutes)

You can check these claims in a few seconds. Open the [playground](/playground) (a simulated Ubuntu terminal in your browser) or a terminal on a real Linux machine, and run these commands one at a time. Lines that start with `$ ` are what you type.

```bash
$ uname -sr
$ echo $0
$ ps -p $$ -o pid,ppid,comm
$ ls -l /usr/bin/bash
$ type cd cat
```

What each command shows:

| Command                                       | What you see, and what it proves                                                                                                                        |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`uname`](/commands/uname) `-sr`              | `Linux` and a version such as `5.15.0-91-generic` (yours will differ; Ubuntu 24.04 starts with `6.8`). The **kernel** has a name and a version number.  |
| [`echo`](/commands/echo) `$0`                 | `bash`, or `-bash` (the dash marks a login shell). The **shell** is a separate thing you can name.                                                      |
| [`ps`](/commands/ps) `-p $$ -o pid,ppid,comm` | A `PID`, a `PPID` and `bash`. `$$` is the shell's own process ID: the shell has a **PID like any other program**, and a parent. It has no special rank. |
| [`ls`](/commands/ls) `-l /usr/bin/bash`       | A line starting `-rwxr-xr-x` and owned by `root`. The shell is an **ordinary executable file** of about a megabyte.                                     |
| [`type`](/commands/type) `cd cat`             | `cd is a shell builtin` and `cat is /usr/bin/cat`. Some commands live **inside the shell**; others are **separate programs**.                           |

The kernel has a version number; the shell has a process ID and a file on disk. That is already the whole difference.

> **Note** On a Mac, the same commands work in the Terminal app. `uname -sr` prints `Darwin` and a version: Darwin is the name of macOS's operating-system core, whose kernel is called XNU. `echo $0` names `zsh`, the default macOS shell.

---

## 2. The kernel, in detail

### 2.1 One-sentence definition

> The kernel is the core program of the operating system. It is the only software that runs with full privilege on the CPU, and it controls access to the hardware: processor time, memory, disks, network cards and other devices.

### 2.2 The six jobs of the kernel

1. **Process management and scheduling.** A machine with 4 CPU cores might have 300 programs wanting to run. The kernel gives each a very short slice of CPU time, often a few milliseconds, and switches between them so quickly that they all appear to run at once.
2. **Memory management.** Each program gets its own private view of memory, called a _virtual address space_. The kernel maps those private views onto the real RAM, so one program cannot read another program's memory. (Lesson 2.1 goes deep on this.)
3. **Device drivers.** Disks, keyboards, graphics cards and network cards all speak different "languages". A _driver_ is kernel code that translates between one device and a uniform interface, so a program can write to a file without caring which brand of disk stores it.
4. **Filesystems.** The kernel turns raw blocks on a disk into the files and directories you know. A layer called the _Virtual File System_ (VFS) gives every filesystem (ext4, XFS, NFS, a USB stick) the same interface. This is why `ls` works the same everywhere.
5. **Networking.** The TCP/IP stack lives in the kernel. When a program wants to connect to a website, it asks the kernel to open a connection, and the kernel handles packets, retransmission and routing.
6. **Security and isolation.** The kernel enforces file permissions and user IDs, and provides _namespaces_ and _cgroups_, the features that make containers possible. Ubuntu also uses AppArmor, a kernel security module, to restrict what some programs may do.

**Worked example: you press Save in a text editor.**

1. The editor does not touch the disk. It asks the kernel: "write these bytes to this file."
2. The kernel checks that you are allowed to write there.
3. It finds the filesystem that holds the file and arranges the disk write.
4. It replies "done".

The editor never sees the hardware. This pattern, _program asks, kernel does_, is the heart of how Linux works.

### 2.3 User mode and kernel mode

Why can't the editor write to the disk itself? Because the CPU will not let it.

The CPU has built-in _privilege levels_. On x86 processors the most privileged is called ring 0 and applications run in ring 3. (ARM uses different names for the same idea.)

- **Kernel mode** (ring 0): any CPU instruction is allowed, and any memory can be accessed.
- **User mode** (ring 3): restricted. A program cannot touch hardware directly and cannot read kernel memory.

If a user-mode program tries something forbidden, the CPU raises a fault. The kernel then sends the program a signal that normally ends it, and your shell prints a message such as `Segmentation fault`. The boundary is enforced by the CPU hardware; it is not a politeness rule.

The reward is stability. A buggy application can crash itself, but it cannot crash the whole machine. Only a bug inside the kernel (or a kernel driver) can do that.

> **Common mistake** Thinking "user space" and "kernel space" are folders. They are two execution environments, not places on disk. You cannot `cd` into either.

### 2.4 System calls: the request forms

A **system call** is the only approved way for a user program to ask the kernel to do something. It works in four steps:

1. The program puts a call number (which request) and its arguments into specific CPU registers.
2. It executes a special CPU instruction (`syscall` on x86-64).
3. The CPU switches to kernel mode and jumps to a fixed entry point inside the kernel. The program cannot choose where it lands.
4. The kernel checks the request, does the work, puts the result back, and switches the CPU back to user mode.

```mermaid title="One system call"
sequenceDiagram
  participant P as Program (user mode)
  participant C as CPU
  participant K as Kernel (kernel mode)
  P->>C: call number and arguments in registers
  P->>C: syscall instruction
  C->>K: switch to kernel mode, fixed entry point
  K->>K: check permissions, do the work
  K-->>P: result, back in user mode
```

Linux offers a few hundred system calls. These are the ones worth recognising:

| System call              | What it asks the kernel to do               |
| ------------------------ | ------------------------------------------- |
| `openat`                 | Open a file                                 |
| `read` / `write`         | Read or write bytes through an open file    |
| `clone` (used by `fork`) | Create a new process                        |
| `execve`                 | Replace the current program with another    |
| `mmap`                   | Map memory or a file into the address space |
| `socket`, `connect`      | Create and use a network connection         |
| `kill`                   | Send a signal to a process                  |

Most programmers never write these calls directly. They call the C library (glibc on Ubuntu), and the library makes the system call. For example, `printf` eventually ends in a `write`.

> **Key idea** A system call is the single, checked door from a program into the kernel. Every program, from the shell to a web server, uses the same door.

### 2.5 What the kernel physically is

- It is a file on disk, normally `/boot/vmlinuz-<version>` on Ubuntu.
- At boot, the bootloader loads it into RAM, and it stays there until shutdown.
- `uname -r` prints its version, for example `6.8.0-xx-generic` (yours will differ).
- Linux is a **monolithic kernel with loadable modules**. _Monolithic_ means the core parts (scheduler, memory manager, filesystems, drivers) all run together in kernel mode inside one address space, which is fast. _Loadable modules_ means a driver can be added or removed while the system runs (`modprobe`, `lsmod`), with no reboot.
- The opposite design is a **microkernel**, which keeps only a tiny core in kernel mode and runs drivers as separate user-mode services. That is better isolated but usually slower, because the parts must pass messages to each other.

### 2.6 The kernel is not "a process"

This surprises people. You will not find "the kernel" in a list of processes. Kernel code runs in two situations:

- on behalf of a process, when that process makes a system call, and
- in response to hardware _interrupts_, signals from devices such as "a key was pressed" or "a network packet arrived".

The kernel also creates **kernel threads** for background housekeeping. In `ps` output they appear in square brackets, such as `[kthreadd]` or `[kworker/0:1]`. These are the closest thing to "the kernel running by itself".

> **Try it** In the [playground](/playground), run `ls -l /boot` to see the kernel file (`vmlinuz-...`) on disk. Then run `ps -ef | head -5`. PID 1 is listed as `/sbin/init`, which on Ubuntu is systemd, the first ordinary program. PID 2 is `[kthreadd]`, a kernel thread, shown in square brackets.

---

## 3. The shell, in detail

### 3.1 One-sentence definition

> The shell is a user-space program that reads the commands you type (or that a script contains), interprets them, and starts other programs. It is both a command interpreter and a small programming language.

### 3.2 It is an ordinary program

Bash is a file, `/usr/bin/bash`. When you open a terminal, a process starts from that file. It has a PID like any other process, it runs in user mode, and it has no special power over the kernel.

**Even root's shell runs in user space.** _Root_ is the administrator account, user ID 0. Root is special only because the kernel's permission checks treat user ID 0 as allowed to do nearly everything. Being root does not move a program into kernel mode. A root program still makes system calls like everyone else; the kernel says yes more often.

> **Common mistake** "Root runs in kernel mode." No. Root is a user ID the kernel trusts more, not a CPU mode. This is a classic interview follow-up.

### 3.3 What the shell does with every line

The shell runs the same loop for as long as it lives:

1. Print the prompt.
2. Read a line.
3. **Parse** it: split it into words and handle quotes.
4. **Expand** it: variables (`$HOME`), wildcards (`*.txt`), the tilde (`~`) and command substitution (`$(date)`).
5. Set up **redirections** and **pipes**.
6. **Execute**: either run a builtin inside itself, or start an external program.
7. **Wait** for it to finish, store its exit status in `$?`, and go back to step 1.

```mermaid title="The shell's loop"
flowchart TD
  A[Print prompt] --> B[Read a line]
  B --> C[Parse into words]
  C --> D["Expand $HOME, *.txt, ~"]
  D --> E[Set up redirections and pipes]
  E --> F{Builtin?}
  F -->|yes| G[Run it inside the shell]
  F -->|no| H["fork, exec, wait"]
  G --> I["Save exit status in $?"]
  H --> I
  I --> A
```

**Worked example: who handles the wildcard?**

Suppose a directory contains `a.txt` and `b.txt`, and you type `echo *.txt`.

1. The shell sees `*.txt` and matches it against the file names in the directory.
2. It replaces the pattern with the matches: the command becomes `echo a.txt b.txt`.
3. `echo` runs and receives two plain arguments. It never sees the star.

The same happens with `rm *.log`: the shell expands the pattern, and `rm` receives a plain list of names.

> **Common mistake** Typing `rm *.log` in the wrong directory. The shell has already decided which names match before `rm` even starts, so `rm` cannot warn you. Run `ls *.log` first to see exactly what the pattern expands to.

### 3.4 Builtins versus external programs

- **External programs** are separate files: [`ls`](/commands/ls), [`cat`](/commands/cat) and [`grep`](/commands/grep) live under `/usr/bin`. The shell starts each one as a new process.
- **Builtins** are implemented inside the shell itself: [`cd`](/commands/cd), [`export`](/commands/export), `exit`, `echo` (in Bash) and [`pwd`](/commands/pwd).

Why is `cd` a builtin? Every process has its own _working directory_ (the folder that relative paths start from), and a process can change only its own. If `cd` were a separate program, it would change the directory of its own short-lived process, exit, and leave your shell exactly where it started. So `cd` has to run inside the shell.

> **Try it** In the [playground](/playground), run `type cd pwd cat ls`. You will see which names are builtins and which are files. `ls` is usually reported as an _alias_ (a shortcut the shell expands, here adding `--color=auto`), which is one more thing the shell handles before any program runs.

### 3.5 fork and exec, in plain words

To run an external command such as `ls`, the shell uses two system calls in sequence:

1. **fork**: the shell makes a near-copy of itself. Now there are two shell processes, the original (the _parent_) and the copy (the _child_). On modern Linux, the library's `fork` is implemented with the `clone` system call.
2. **exec** (`execve`): the child replaces its own program with `ls`. Same process, new program.

Meanwhile the parent calls **wait** and pauses until the child finishes.

Think of it as the shell cloning itself. The clone changes jobs and goes off to do the task, while the original waits at its desk and reads the next instruction when the clone reports back. The kernel performs all three operations; the shell only orchestrates them.

![fork, exec and wait: how the shell runs ls](diagrams/fork-exec-wait.png)

### 3.6 Redirection and pipes are done by the shell

The shell decides **where a program's output goes before the program starts**. The program never knows.

- `ls > out.txt` means "run `ls`, but put its output in the file `out.txt` instead of on the screen". The shell opens the file, points the program's output at it, and then starts `ls`. To `ls`, nothing changed: it writes its list as usual.
- `ls | grep txt` means "give the output of `ls` to `grep txt` as its input". The shell asks the kernel for a **pipe**, a small in-memory channel, and connects the two programs to it. Both run at the same time.

These are shell features, but they are built from kernel system calls (`open`, `pipe`, `dup2`). Again: the shell orchestrates, and the kernel does the work. A step-by-step version with real output is in Part C of the [commands cheat sheet](../../cheat-sheets/01-commands-cheatsheet.md).

> **Try it** In the [playground](/playground), run `ls / > out.txt`, then `cat out.txt`. Nothing appeared on screen the first time because the shell had pointed `ls`'s output at the file. Then run `ls / | wc -l` to count the entries through a pipe.

### 3.7 Varieties of shell

| Shell  | Where you meet it                                                            |
| ------ | ---------------------------------------------------------------------------- |
| `bash` | Default interactive shell on Ubuntu                                          |
| `dash` | On Ubuntu, `/bin/sh` points to dash: small and fast, used for system scripts |
| `zsh`  | Default on macOS                                                             |
| `fish` | Friendly alternative with auto-suggestions                                   |

Two facts worth remembering:

- Your **login shell** (the one started when you log in) is the last field of your line in `/etc/passwd`. `/etc/shells` lists the shells allowed as login shells.
- A script chooses its interpreter with its first line, the **shebang**, such as `#!/bin/bash`.

> **Try it** In the [playground](/playground), run `grep root /etc/passwd`. The line ends in `/bin/bash`: that is root's login shell.

### 3.8 The shell is not the only front door

The shell is one way to use the kernel, not the only one. A graphical desktop, a web server, a Python script and the `systemd` service manager all talk to the kernel through system calls, and none of them needs a shell to do so.

---

## 4. Putting it together: following one command

Take the command `cat /etc/hostname`, which prints the machine's name. Here is every step, and who does it.

| Step | Who                  | What happens                                                                                                                                                                   |
| ---- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1    | You and the terminal | You type. The terminal window passes your keystrokes to the shell through a _pseudo-terminal_, a channel provided by the kernel.                                               |
| 2    | Shell                | Parses the line. `cat` is not a builtin, so the shell searches the directories listed in the `PATH` variable and finds `/usr/bin/cat`.                                         |
| 3    | Shell and kernel     | The shell calls `fork` (via `clone`). The kernel creates a child process.                                                                                                      |
| 4    | Child and kernel     | The child calls `execve("/usr/bin/cat", ...)`. The kernel loads the `cat` program into the child.                                                                              |
| 5    | `cat` and kernel     | `cat` calls `openat("/etc/hostname")`. The kernel checks permissions, finds the file through the filesystem, and returns a small number called a _file descriptor_, such as 3. |
| 6    | `cat` and kernel     | `cat` calls `read(3, ...)`. The kernel fetches the bytes (from disk or its cache) and copies them into `cat`'s memory.                                                         |
| 7    | `cat` and kernel     | `cat` calls `write(1, ...)`. Descriptor 1 is _standard output_, here connected to the terminal. The kernel delivers the bytes and they appear on screen.                       |
| 8    | `cat` and kernel     | `cat` calls `exit`. The kernel cleans up the process and notifies the parent.                                                                                                  |
| 9    | Shell                | `wait` returns, the shell records the exit status, and prints a new prompt.                                                                                                    |

The same story as a picture. Follow the arrows and notice who talks to whom: the shell never talks to the disk.

![cat /etc/hostname, step by step](diagrams/cat-hostname-trace.png)

On a real Linux machine, a system-call tracer called `strace` can show these requests (`strace cat /etc/hostname`). Here is a trimmed illustration of steps 5 to 8; the hostname, buffer size and other numbers vary:

```text
openat(AT_FDCWD, "/etc/hostname", O_RDONLY) = 3
read(3, "ubuntu-dev\n", 131072)             = 11
write(1, "ubuntu-dev\n", 11)                = 11
read(3, "", 131072)                         = 0
close(3)                                    = 0
exit_group(0)                               = ?
```

Read it line by line: open the file (the kernel answers "descriptor 3"), read 11 bytes, write those 11 bytes to descriptor 1 (the screen), read again and get 0 bytes (end of file), close, exit.

> **Key idea** The shell never touched the file. It started `cat` and waited. `cat` asked, and the kernel did the filesystem work. Everyone except the kernel stayed in user mode the whole time.

---

## 5. Kernel and shell side by side

| Aspect                    | Kernel                                                                     | Shell                                                         |
| ------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------- |
| What it is                | Core of the OS, privileged code                                            | Ordinary user program                                         |
| CPU mode                  | Kernel mode                                                                | User mode                                                     |
| When it starts            | At boot; stays in RAM until shutdown                                       | When a terminal opens or a user logs in; many can run at once |
| Talks to hardware         | Yes, through drivers                                                       | Never directly                                                |
| Interface offered         | System calls                                                               | Command line and scripting language                           |
| Replaceable while running | No. A new kernel normally needs a reboot (live patching can fix some bugs) | Yes. Type `zsh` and you are in a different shell              |
| If it crashes             | Kernel panic: the whole system stops                                       | Only that session ends; the rest of the system keeps running  |
| Where the file lives      | `/boot/vmlinuz-*`                                                          | `/usr/bin/bash`                                               |
| Examples                  | Linux (also XNU inside macOS's Darwin, and NT on Windows)                  | bash, zsh, dash, fish                                         |

---

## 6. Terms people confuse with these two

- **Terminal (emulator):** the window that displays text and sends your keystrokes. It is not the shell. You can run `bash` or `zsh` inside the same terminal.
- **TTY / pty:** the kernel's model of a terminal device. A terminal emulator uses a pseudo-terminal (pty) to talk to the shell.
- **Console:** the keyboard and screen directly attached to a machine.
- **Distribution (distro):** a complete operating system assembled around the kernel. Ubuntu is the Linux kernel plus GNU tools, a shell, the C library, systemd, the apt package system and more.
- **"Linux":** strictly, the kernel. In everyday talk, people say "Linux" for a whole Linux-based system.
- **Kernel flavours:** Ubuntu ships several builds of the kernel for different jobs, such as `generic`, `aws`, `azure`, `lowlatency` and a real-time variant. Lesson 2.4 returns to this.

> **Common mistake** Calling the terminal window "the shell". The terminal draws text and sends keystrokes; the shell is the program inside it that interprets your commands.

---

## 7. Common misconceptions

| What people say                                                  | What is true                                                                                                                                                                     |
| ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "The shell is a layer wrapped around the kernel."                | A textbook phrase, fine as a first picture. Precisely, the shell is one program that uses system calls like any other. It has no private line to the kernel.                     |
| "Programs talk to the shell, and the shell talks to the kernel." | Programs call the kernel directly. The shell only starts them.                                                                                                                   |
| "Root runs in kernel mode."                                      | No. Root is a user ID the kernel trusts more. Root programs still run in user mode.                                                                                              |
| "If I delete bash, Linux stops."                                 | No. Other shells exist, and running processes continue. Only things that explicitly need `/bin/bash` break, such as scripts with that shebang and users whose login shell it is. |
| "Terminal and shell are the same."                               | The terminal displays text; the shell interprets commands.                                                                                                                       |
| "Kernel, Linux and Ubuntu are the same."                         | The kernel is one component. Ubuntu is a full distribution.                                                                                                                      |
| "`cd` is a program in `/bin`."                                   | In Bash, `cd` is a builtin. It has to be, because a child process cannot change its parent's directory.                                                                          |

---

## 8. One level deeper (for follow-up questions)

- **Why separate user mode and kernel mode?** Stability and security. A bug or malicious program in user mode is contained, and the CPU enforces the boundary in hardware.
- **System calls are not free.** Crossing into the kernel costs time. A program that reads a file one byte per call makes a million calls for a megabyte; reading 4 KB per call needs only about 250. This is why programs _buffer_ their input and output: they collect bytes in memory and move them in large chunks.
- **Interrupts.** Hardware signals the kernel when something happens, such as a key press or a packet arrival. The kernel pauses what it was doing, handles the event, and resumes.
- **The first user-space program.** After the kernel finishes starting up, it launches exactly one user-space program, called _init_ (PID 1). On Ubuntu that is systemd. Everything else descends from it. (Lesson 1.2.)
- **The shell in containers.** A container has no kernel of its own. The container's shell talks to the host's kernel. (Lesson 8.1.)

---

## 9. Tell it like this

This is the narration for Q2. Say it in your own voice, but keep the order. Each step has a job.

**Step 1. Common ground, then the split (10 seconds).**

> "Both are parts of how you use a Linux system, but they sit at completely different levels. The **kernel** is the core of the operating system, and the **shell** is just a program that you use to talk to it."

_Why it works:_ a "difference between A and B" answer should start by showing you know why they get compared. One calm sentence does it.

**Step 2. The kernel (25 seconds).**

> "The kernel runs in privileged mode, it's loaded at boot, and it's the only code that touches the hardware. It schedules processes on the CPU, manages memory, runs the device drivers, implements filesystems and the network stack, and enforces permissions. Programs can't do those things directly. They ask the kernel through **system calls**."

_Why it works:_ a list of responsibilities with the term "system calls" planted at the end. If the interviewer wants more, "system calls" is your doorway.

**Step 3. The shell (25 seconds).**

> "The shell, like Bash or Zsh, is an ordinary user-space program. It reads the command you type, expands things like variables and wildcards, and either runs a builtin like `cd` itself or starts an external program. To start one, it asks the kernel to create a new process with `fork`, loads the program with `exec`, and waits for it to finish."

_Why it works:_ "ordinary user-space program" is the key phrase, and `fork` and `exec` show you know what happens under the hood.

**Step 4. One example that ties them together (25 seconds).**

> "For example, when I run `cat /etc/hostname`, the shell starts `cat`. Then `cat` calls `open` and `read` on the file, and it's the kernel that checks permissions and reads from the filesystem. The shell never touched the file."

_Why it works:_ a concrete example shows you understand it instead of reciting definitions. Use this one, not the hotel analogy, in a technical interview.

**Step 5. The memorable contrast (15 seconds).**

> "A good way to see the difference is what happens when each fails. If a shell crashes, you lose one session and the machine carries on. If the kernel crashes, it's a kernel panic and the whole system goes down. Even root's shell is in user space. Root is just a user ID that the kernel trusts more."

_Why it works:_ the failure contrast is easy to remember, and the root line heads off a common follow-up.

Total: about 100 seconds. If you only have 30 seconds, say step 1, a one-line version of steps 2 and 3, and the failure contrast.

---

## 10. Self-test

Try to answer aloud before opening each answer.

<details>
<summary>1. In one sentence, what is the difference between the kernel and the shell?</summary>

The kernel is the privileged core of the operating system that controls the hardware and resources; the shell is an ordinary user-space program that reads commands and starts other programs, which then ask the kernel for what they need through system calls.
</details>

<details>
<summary>2. Does the shell read the file when you run <code>cat notes.txt</code>?</summary>

No. The shell starts `cat`. `cat` asks the kernel to open and read the file through system calls, and the kernel does the filesystem work.
</details>

<details>
<summary>3. Why is <code>cd</code> a shell builtin?</summary>

It must change the working directory of the shell process itself. A separate program could only change its own directory, and then it would exit, leaving the shell where it was.
</details>

<details>
<summary>4. Root can do almost anything. Do root's programs run in kernel mode?</summary>

No. They run in user mode and make system calls like any other program. The kernel's permission checks are more permissive for user ID 0.
</details>

<details>
<summary>5. What happens if the shell crashes? What if the kernel crashes?</summary>

If the shell crashes, only that session ends and the system keeps running. If the kernel crashes, there is a kernel panic and the whole system stops.
</details>

<details>
<summary>6. When you type <code>rm *.log</code>, who expands <code>*.log</code>?</summary>

The shell. `rm` receives the list of matching file names as plain arguments and never sees the `*`.
</details>

<details>
<summary>7. You run <code>ls > out.txt</code>. Who opens <code>out.txt</code>, and does <code>ls</code> know its output is going to a file?</summary>

The shell opens `out.txt` (through the kernel) and connects it to the child's standard output before running `ls`. `ls` writes to descriptor 1 exactly as it always does, so it does not need to know where the bytes end up.
</details>

<details>
<summary>8. A buggy photo editor crashes, and so does a buggy network-card driver. Why does only the second one take the machine down?</summary>

The photo editor runs in user mode, so the CPU and kernel contain the damage to that one process. A driver is part of the kernel and runs in kernel mode, where there is no protective boundary above it, so its crash is a kernel crash.
</details>

<details>
<summary>9. You type <code>zsh</code> inside Bash, look around, then type <code>exit</code>. What changed in the kernel?</summary>

Nothing about the kernel itself. Bash asked the kernel to start a new process running zsh, waited, and carried on when zsh exited. Switching shells means starting and stopping an ordinary program.
</details>

---

## 11. The 30-second summary

The kernel is the core of the operating system. It runs with full CPU privilege and manages the hardware: CPU scheduling, memory, devices, filesystems and networking. The shell is an ordinary user-space program that reads commands, expands them, and starts other programs. When a program needs something from the hardware, it makes a system call, and only the kernel can carry it out. A shell crash ends one session. A kernel crash stops the machine.

**Next:** `interview-prep.md` and `cheatsheet.md` in this folder, then Lesson 1.2 (boot process).
