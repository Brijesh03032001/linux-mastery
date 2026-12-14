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
- Follow one command, `cat /etc/hostname`, from your keyboard to the hardware and back.
- Answer the follow-up questions an interviewer is likely to ask next.

---

## 1. Start with a hotel

Picture a large hotel. Deep in the back office sits the management team. They hold the master keys, run the electricity and the water, and decide who gets which room. Guests never walk into the back office. If a guest wants anything, they have to ask, and they ask using a small fixed set of request forms: "book a room", "open this door", "send this parcel".

Now meet the concierge. The concierge stands in the lobby and talks to guests in plain language: "Get me a taxi at eight and a table for two." The concierge turns that wish into the right request forms and sends them to the back office. The important detail is that the concierge has **no master key**. When the concierge needs something done, they fill in the same forms every other guest fills in.

Map it to Linux:

| Hotel | Linux |
|---|---|
| Back office management | **Kernel** |
| Request forms | **System calls** |
| Guests | **Programs** (your editor, your browser, a Python script) |
| Concierge | **Shell** |

Keep this picture in your head. It carries the whole answer: the kernel is the powerful core that controls the machine, and the shell is a helpful program that turns your typed words into requests to that core.

Where the analogy breaks: a hotel has one concierge, but a Linux system can run many shells at once, and you can replace the concierge (switch from `bash` to `zsh`) without touching the back office at all.

Here is the same picture drawn for a real Linux system. Read it from top to bottom. Notice that the shell sits in the same box as ordinary programs, and that everything crosses the same single door to reach the kernel.

![The layers of a Linux system: user space, the system call door, the kernel, and the hardware](diagrams/layers.png)

### See it on your own computer (2 minutes)

You do not need Linux for this. Your Mac is Unix-based, so it shows the same split. Open Terminal and run these. The output below is real, from a Mac.

```
$ uname -sr                  # the KERNEL: name, version
Darwin 27.2.0

$ echo $0                    # which SHELL you are using
/bin/zsh

$ ps -p $$ -o pid,ppid,comm  # the shell is a normal process
  PID  PPID COMM
85601 73083 /bin/zsh

$ ls -l /bin/zsh             # and a plain file on disk
-rwxr-xr-x ... wheel  2045440 ... /bin/zsh

$ type cd ls                 # cd is built in, ls is separate
cd is a shell builtin
ls is /bin/ls
```

What each line proves:

| Command | What it shows |
|---|---|
| `uname -sr` | The **kernel** has a name and a version number. (On your Mac it prints `Darwin`, which is the name of macOS's operating-system core, whose kernel is called XNU. On Ubuntu it prints `Linux 6.x.x-generic`.) |
| `echo $0` | The **shell** is a separate thing, and you can name it. (On Ubuntu this prints `bash`, or `-bash` for a login shell.) |
| `ps -p $$ ...` | The shell has a **PID like any other program**. It has no special rank |
| `ls -l /bin/zsh` | The shell is an **ordinary executable file**, about 2 MB. You could delete or replace it |
| `type cd ls` | Some commands live **inside the shell** (`cd`), and others are **separate programs** (`ls`) |

The kernel has a version number, and the shell has a process ID and a file. That is already the whole difference between them.

---

## 2. The kernel, in detail

### 2.1 One-sentence definition

> The kernel is the core program of the operating system. It is the only software that runs with full privilege on the CPU, and it controls access to the hardware: processor time, memory, disks, network cards and other devices.

### 2.2 The six jobs of the kernel

1. **Process management and scheduling.** A machine with 4 CPU cores might have 300 programs wanting to run. The kernel gives each a very short slice of CPU time, often a few milliseconds, and switches between them so quickly that they all appear to run at once.
2. **Memory management.** Each program gets its own private view of memory, called a virtual address space. The kernel maps those private views onto the real RAM. One program cannot read another program's memory. (Lesson 2.1 goes deep on this.)
3. **Device drivers.** Disks, keyboards, graphics cards and network cards all speak different "languages". Drivers inside the kernel translate between them and a uniform interface, so programs can write to a file without caring which brand of disk stores it.
4. **Filesystems.** The kernel turns raw blocks on a disk into the files and directories you know. A layer called the Virtual File System (VFS) gives every filesystem (ext4, XFS, NFS, a USB stick) the same interface. This is why `ls` works the same everywhere.
5. **Networking.** The TCP/IP stack lives in the kernel. When a program wants to connect to a website, it asks the kernel to open a connection. The kernel handles packets, retransmission and routing details.
6. **Security and isolation.** The kernel enforces file permissions, user IDs, and features such as namespaces and cgroups that make containers possible. Ubuntu also uses AppArmor, a kernel security module, to restrict what some programs may do.

**Worked example. You press Save in a text editor.**
The editor does not touch the disk. It asks the kernel: "write these bytes to this file." The kernel checks that you are allowed to write there, finds the filesystem that holds the file, arranges the disk write, and then replies "done". The editor never sees the hardware. This pattern, *program asks, kernel does*, is the heart of how Linux works.

### 2.3 User space and kernel space

The CPU itself has privilege levels. On x86 processors, the highest is called ring 0 and applications run in ring 3. (ARM uses different names but the same idea.)

- **Kernel mode** (ring 0): any CPU instruction is allowed, any memory can be accessed.
- **User mode** (ring 3): restricted. A program cannot touch hardware directly and cannot read kernel memory.

If a user-mode program tries something forbidden, the CPU raises a fault and the kernel usually terminates the program. That is the "segmentation fault" message you may have seen. It is the CPU hardware that enforces this boundary, not a politeness rule.

The reward is stability. A buggy application can crash itself, but it cannot crash the whole machine. Only a bug inside the kernel (or a kernel driver) can do that.

**"User space" and "kernel space" are not folders.** They describe two execution environments. You cannot `cd` into either.

### 2.4 System calls: the request forms

A **system call** is the only approved way for a user program to ask the kernel to do something.

How it works, in four steps:
1. The program puts the call number and its arguments into specific CPU registers.
2. It executes a special CPU instruction (`syscall` on x86-64).
3. The CPU switches to kernel mode and jumps to a fixed entry point inside the kernel.
4. The kernel does the work, puts the result back, and switches the CPU back to user mode.

Linux offers a few hundred system calls. Examples you should recognise:

| System call | What it asks the kernel to do |
|---|---|
| `openat` | Open a file |
| `read` / `write` | Read or write bytes through an open file |
| `clone` (used by `fork`) | Create a new process |
| `execve` | Replace the current program with another |
| `mmap` | Map memory or a file into the address space |
| `socket`, `connect` | Create and use a network connection |
| `kill` | Send a signal to a process |

Most programmers never write these calls directly. They call the C library (glibc), and the library makes the system call. For example, `printf` eventually ends in a `write`.

### 2.5 What the kernel physically is

- It is a file on disk, normally `/boot/vmlinuz-<version>` on Ubuntu.
- At boot, the bootloader loads it into RAM, and it stays there until shutdown.
- `uname -r` prints its version, for example `6.8.0-xx-generic` (an example, yours will differ).
- Linux is a **monolithic kernel with loadable modules**. "Monolithic" means the core parts (scheduler, memory manager, filesystems, drivers) all run together in kernel mode inside one address space, which is fast. "Loadable modules" means a driver can be added or removed while the system is running (`modprobe`, `lsmod`) without a reboot. The opposite design is a **microkernel**, which keeps only a tiny core in kernel mode and runs drivers as separate user-mode services. That is more isolated but usually slower because of extra message passing.

### 2.6 The kernel is not "a process"

This surprises people. You will not find "the kernel" in a list of processes. Kernel code runs in two situations:
- on behalf of a process, when that process makes a system call, and
- in response to hardware interrupts, such as "a key was pressed" or "a network packet arrived".

The kernel also creates **kernel threads** for background housekeeping. In `ps` output they appear in square brackets, such as `[kthreadd]` or `[kworker/0:1]`. These are the closest thing to "the kernel running by itself".

---

## 3. The shell, in detail

### 3.1 One-sentence definition

> The shell is a user-space program that reads the commands you type (or that a script contains), interprets them, and starts other programs. It is both a command interpreter and a small programming language.

### 3.2 It is an ordinary program

Bash is simply a file, `/usr/bin/bash`. When you open a terminal, a process starts from that file. It has a PID like any other process, it runs in user mode, and it has no special power over the kernel.

**Even root's shell runs in user space.** Root is special only because the kernel's permission checks treat user ID 0 as allowed to do nearly everything. Being root does not move the program into kernel mode. This is a classic follow-up: "If root can do anything, does a root program run in the kernel?" No. It runs in user space and makes system calls like everyone else. The kernel simply says yes more often.

### 3.3 What the shell does on every line

The shell runs the same loop forever:

1. Print the prompt.
2. Read a line.
3. **Parse** it: split it into words, handle quotes.
4. **Expand** it: variables (`$HOME`), wildcards (`*.txt`), the tilde (`~`), and command substitution (`$(date)`).
5. Set up **redirections** and **pipes**.
6. **Execute**: either run a builtin inside itself, or start an external program.
7. **Wait** for it to finish, store its exit status in `$?`, and go back to step 1.

**Worked example. Who handles the wildcard?**
Suppose a directory contains `a.txt` and `b.txt`, and you type `echo *.txt`. The program `echo` never sees the star. The **shell** matches the pattern first and hands `echo` two arguments: `a.txt` and `b.txt`. The same applies to `rm *.log`. The shell expands the pattern, and `rm` receives a plain list of names. That is why typing a wildcard in the wrong directory is dangerous: the shell has already decided what the names are before `rm` runs.

### 3.4 Builtins versus external programs

- **External programs** are separate files: `ls`, `cat`, `grep` live under `/usr/bin`. The shell starts them as new processes.
- **Builtins** are implemented inside the shell itself: `cd`, `export`, `exit`, `echo` (in Bash), `pwd`.

Why is `cd` a builtin? Because a child process cannot change its parent's working directory. If `cd` were a separate program, it would change the directory of its own short-lived process, exit, and your shell would be exactly where it started. So `cd` has to run inside the shell itself.

### 3.5 fork and exec, in plain English

To run an external command such as `ls`, the shell uses two system calls in sequence:

1. **fork**: the shell makes a near-copy of itself. Now there are two shell processes, the original (the parent) and the copy (the child). On modern Linux, the library's `fork` is implemented with the `clone` system call.
2. **exec** (`execve`): the child replaces its own program with `ls`. Same process, new program.

The parent, meanwhile, calls **wait** and pauses until the child finishes.

Think of it as the shell cloning itself. The clone changes jobs and goes off to do the task, while the original waits at its desk and reads the next instruction when the clone returns. The kernel provides all three operations; the shell merely orchestrates them.

![fork, exec and wait: how the shell runs ls](diagrams/fork-exec-wait.png)

### 3.6 Redirection and pipes are done by the shell

The shell decides **where a program's output goes before the program starts**. The program never knows.

- `ls > out.txt` means "run `ls`, but put its output in the file `out.txt` instead of the screen". The shell opens the file and points the program's output at it, then starts `ls`. To `ls`, nothing changed. It just writes its list as usual.
- `ls | grep txt` means "give the output of `ls` to `grep txt` as its input". The shell asks the kernel for a **pipe**, a small in-memory tube, and connects the two programs to it. Both run at the same time.

These are shell features, but they are built from kernel system calls (`open`, `pipe`, `dup2`). Again: the shell orchestrates, and the kernel does the work. A step-by-step version with real output is in Part C of the [commands cheat sheet](../../cheat-sheets/01-commands-cheatsheet.md).

### 3.7 Varieties of shell

| Shell | Where you meet it |
|---|---|
| `bash` | Default interactive shell on Ubuntu |
| `dash` | On Ubuntu, `/bin/sh` points to dash: small, fast, used for system scripts |
| `zsh` | Default on macOS (your Mac) |
| `fish` | Friendly alternative with auto-suggestions |

Two facts that are easy to remember:
- Your **login shell** is the last field of your entry in `/etc/passwd`. `/etc/shells` lists shells allowed as login shells.
- A script chooses its interpreter with the first line, the **shebang**, such as `#!/bin/bash`.

### 3.8 The shell is not the only front door

The shell is one way to use the kernel. A graphical desktop, a web server, a Python script and the `systemd` service manager all talk to the kernel through system calls, and none of them needs a shell to do so.

---

## 4. Putting it together: following one command

Take the command `cat /etc/hostname`, which prints the machine's name.

| Step | Who | What happens |
|---|---|---|
| 1 | You and the terminal | You type. The terminal window passes your keystrokes to the shell through a pseudo-terminal, a channel provided by the kernel. |
| 2 | Shell | Parses the line. `cat` is not a builtin, so the shell searches the directories listed in `PATH` and finds `/usr/bin/cat`. |
| 3 | Shell and kernel | The shell calls `fork` (via `clone`). The kernel creates a child process. |
| 4 | Child and kernel | The child calls `execve("/usr/bin/cat", ...)`. The kernel loads the `cat` program into the child. |
| 5 | `cat` and kernel | `cat` calls `openat("/etc/hostname")`. The kernel checks permissions, finds the file through the filesystem, and returns a small number called a file descriptor, such as 3. |
| 6 | `cat` and kernel | `cat` calls `read(3, ...)`. The kernel fetches the bytes (from disk or its cache) and copies them into `cat`'s memory. |
| 7 | `cat` and kernel | `cat` calls `write(1, ...)`. Descriptor 1 is standard output, connected to the terminal. The kernel delivers the bytes and they appear on screen. |
| 8 | `cat` and kernel | `cat` calls `exit`. The kernel cleans up the process and notifies the parent. |
| 9 | Shell | `wait` returns, the shell records the exit status, and prints a new prompt. |

The same story as a picture. Follow the arrows and notice who talks to whom: the shell never talks to the disk.

![cat /etc/hostname, step by step](diagrams/cat-hostname-trace.png)

Here is what a system-call tracer such as `strace` would show for steps 5 to 8. This is a trimmed illustration, and exact numbers vary:

```
openat(AT_FDCWD, "/etc/hostname", O_RDONLY) = 3
read(3, "ubuntu-dev\n", 131072)             = 11
write(1, "ubuntu-dev\n", 11)                = 11
read(3, "", 131072)                         = 0
close(3)                                    = 0
exit_group(0)                               = ?
```

**What to notice:** the shell never touched the file. It started `cat` and waited. `cat` asked, and the kernel did the filesystem work. Everyone except the kernel was in user mode the whole time.

---

## 5. Kernel and shell side by side

| Aspect | Kernel | Shell |
|---|---|---|
| What it is | Core of the OS, privileged code | Ordinary user program |
| CPU mode | Kernel mode | User mode |
| When it starts | At boot, stays in RAM until shutdown | When a terminal opens or a user logs in; many can run at once |
| Talks to hardware | Yes, through drivers | Never directly |
| Interface offered | System calls | Command line and scripting language |
| Replaceable while running | No. A new kernel normally needs a reboot (live patching can fix some bugs) | Yes. Type `zsh` and you are in a different shell |
| If it crashes | Kernel panic: the whole system stops | Only that session ends; the rest of the system keeps running |
| Where the file lives | `/boot/vmlinuz-*` | `/usr/bin/bash` |
| Examples | Linux (also XNU inside macOS's Darwin, and NT on Windows) | bash, zsh, dash, fish |

---

## 6. Terms people confuse with these two

- **Terminal (emulator):** the window that displays text and sends your keystrokes. It is not the shell. You can run `bash` or `zsh` inside the same terminal.
- **TTY / pty:** the kernel's abstraction of a terminal device. A terminal emulator uses a pseudo-terminal to talk to the shell.
- **Console:** the keyboard and screen directly attached to a machine.
- **Distribution (distro):** a complete operating system assembled around the kernel. Ubuntu is the Linux kernel plus GNU tools, a shell, the C library, systemd, the apt package system and more.
- **"Linux":** strictly the kernel. In everyday talk, people say "Linux" for a whole Linux-based system.
- **Kernel flavours:** Ubuntu ships several builds of the kernel for different jobs, such as `generic`, `aws`, `azure`, `lowlatency` and a real-time variant. That is relevant to Lesson 2.4.

---

## 7. Common misconceptions

| What people say | What is true |
|---|---|
| "The shell is a layer wrapped around the kernel." | A textbook phrase, and fine as a first picture. Precisely, the shell is one program that uses system calls like any other. It has no private line to the kernel. |
| "Programs talk to the shell, and the shell talks to the kernel." | Programs call the kernel directly. The shell only starts them. |
| "Root runs in kernel mode." | No. Root is a user ID the kernel trusts more. Root programs still run in user mode. |
| "If I delete bash, Linux stops." | No. Other shells exist, and running processes continue. Only things that explicitly need `/bin/bash`, such as scripts with that shebang, break. |
| "Terminal and shell are the same." | The terminal displays text; the shell interprets commands. |
| "Kernel, Linux and Ubuntu are the same." | The kernel is one component. Ubuntu is a full distribution. |
| "`cd` is a program in `/bin`." | In Bash, `cd` is a builtin. It has to be, because a child process cannot change its parent's directory. |

---

## 8. One level deeper (for follow-up questions)

- **Why separate user mode and kernel mode?** Stability and security. A bug or malicious program in user mode is contained. The CPU enforces the boundary in hardware.
- **System calls are not free.** Crossing into the kernel costs time. If a program reads a file one byte per call, a million calls cost far more than reading in 4 KB chunks. This is why programs buffer their input and output.
- **Interrupts.** Hardware signals the kernel when something happens, such as a key press or a packet arrival. The kernel pauses what it was doing, handles the event, and resumes.
- **The first user-space program.** After the kernel finishes starting up, it launches exactly one user-space program, called init (PID 1). On Ubuntu that is systemd. Everything else descends from it. (Lesson 1.2.)
- **The shell in containers.** Inside a container there is no separate kernel. The container's shell talks to the host's kernel. (Lesson 8.1.)

---

## 9. Tell it like this

This is the narration for Q2. Say it in your own voice, but keep the order. Each step has a job.

**Step 1. Common ground, then the split (10 seconds).**
> "Both are parts of how you use a Linux system, but they sit at completely different levels. The **kernel** is the core of the operating system, and the **shell** is just a program that you use to talk to it."

*Why it works:* a "difference between A and B" answer should start by showing you know why they get compared. One calm sentence does it.

**Step 2. The kernel (25 seconds).**
> "The kernel runs in privileged mode, it's loaded at boot, and it's the only code that touches the hardware. It schedules processes on the CPU, manages memory, runs the device drivers, implements filesystems and the network stack, and enforces permissions. Programs can't do those things directly. They ask the kernel through **system calls**."

*Why it works:* a list of responsibilities with the term "system calls" planted at the end. If the interviewer wants more, "system calls" is your doorway.

**Step 3. The shell (25 seconds).**
> "The shell, like Bash or Zsh, is an ordinary user-space program. It reads the command you type, expands things like variables and wildcards, and either runs a builtin like `cd` itself or starts an external program. To start one, it asks the kernel to create a new process with `fork`, loads the program with `exec`, and waits for it to finish."

*Why it works:* "ordinary user-space program" is the key phrase, and `fork` and `exec` show you know what happens under the hood.

**Step 4. One example that ties them together (25 seconds).**
> "For example, when I run `cat /etc/hostname`, the shell starts `cat`. Then `cat` calls `open` and `read` on the file, and it's the kernel that checks permissions and reads from the filesystem. The shell never touched the file."

*Why it works:* a concrete example shows you understand it instead of reciting definitions. Use this one, not the hotel analogy, in a technical interview.

**Step 5. The memorable contrast (15 seconds).**
> "A good way to see the difference is what happens when each fails. If a shell crashes, you lose one session and the machine carries on. If the kernel crashes, it's a kernel panic and the whole system goes down. Even root's shell is in user space. Root is just a user ID that the kernel trusts more."

*Why it works:* the failure contrast is easy to remember, and the root line heads off a common follow-up.

Total: about 100 seconds. If you only have 30 seconds, say steps 1, a one-line version of 2 and 3, and the failure contrast.

---

## 10. Self-test

Try to answer aloud before opening each answer.

<details>
<summary>1. In one sentence, what is the difference between the kernel and the shell?</summary>

The kernel is the privileged core of the operating system that controls the hardware and resources, and the shell is an ordinary user-space program that reads commands and asks the kernel, through other programs and system calls, to carry them out.
</details>

<details>
<summary>2. Does the shell read the file when you run <code>cat notes.txt</code>?</summary>

No. The shell starts `cat`. `cat` asks the kernel to open and read the file through system calls, and the kernel does the filesystem work.
</details>

<details>
<summary>3. Why is <code>cd</code> a shell builtin?</summary>

It must change the working directory of the shell process itself. A separate program would only change its own directory and then exit.
</details>

<details>
<summary>4. Root can do almost anything. Do root's programs run in kernel mode?</summary>

No. They run in user mode and make system calls. The kernel's permission checks are more permissive for user ID 0.
</details>

<details>
<summary>5. What happens if the shell crashes? What if the kernel crashes?</summary>

If the shell crashes, only that session ends and the system keeps running. If the kernel crashes, there is a kernel panic and the whole system stops.
</details>

<details>
<summary>6. When you type <code>rm *.log</code>, who expands <code>*.log</code>?</summary>

The shell. `rm` receives the list of matching file names as plain arguments.
</details>

---

## 11. The 30-second summary

The kernel is the core of the operating system. It runs with full CPU privilege and manages the hardware: CPU scheduling, memory, devices, filesystems and networking. The shell is an ordinary user-space program that reads commands, expands them, and starts other programs. When a program needs something from the hardware, it makes a system call, and only the kernel can carry it out. A shell crash ends one session. A kernel crash stops the machine.

**Next:** `interview-prep.md` and `cheatsheet.md` in this folder, then Lesson 1.2 (boot process).
