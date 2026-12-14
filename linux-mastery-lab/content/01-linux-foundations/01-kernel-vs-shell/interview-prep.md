# Interview Prep: Kernel vs Shell

## The question

> "What is the difference between the Linux kernel and the Linux shell?"

**Type:** "Difference between A and B". Use the shape: common ground, two or three axes, one example, when each matters. (See `00-roadmap/02-how-to-answer.md`.)

---

## What a weak answer sounds like, and a strong one

|                          | Weak (sounds memorised)                                                                                               | Strong (sounds understood)                                                                                                                                                              |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Say                      | "The kernel is the core and the shell is the interface between the user and the kernel."                              | "The kernel is the privileged core that controls the hardware. The shell is an ordinary user-space program that starts other programs. Programs reach the kernel through system calls." |
| Problem                  | It implies the shell has a special line to the kernel, gives no example, and invites "what do you mean by interface?" | Names the **privilege difference**, the **system call** link and the shell as an **ordinary program**, then proves it with an example                                                   |
| Next question it invites | "Can you explain that more simply?"                                                                                   | "What is a system call?" (which you are ready for)                                                                                                                                      |

The strong answer is not longer. It is more specific.

---

## 30-second answer

> "Both are parts of how you use a Linux system, but they sit at different levels. The kernel is the core of the operating system. It runs with full privilege and manages the hardware: CPU scheduling, memory, devices, filesystems and networking. The shell is an ordinary user-space program, like Bash, that reads the commands you type, expands them, and starts other programs. The shell never touches hardware itself. When a program needs something, it makes a system call and the kernel does it. So if a shell crashes, you lose one session. If the kernel crashes, the whole machine goes down."

## The narrated answer, beat by beat (about 100 seconds)

Read the **Say** column aloud. The **Delivery** column tells you how.

| Beat                                 | Say                                                                                                                                                                                                                                                                                                                                                      | Delivery                                                              |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| **1. Common ground, then the split** | "Both are parts of how you use a Linux system, but they sit at completely different levels. The **kernel** is the core of the operating system, and the **shell** is just a program that you use to talk to it."                                                                                                                                         | Calm, one breath. Pause after "talk to it".                           |
| **2. The kernel**                    | "The kernel runs in privileged mode, it's loaded at boot, and it's the only code that touches the hardware. It schedules processes, manages memory, runs the device drivers, implements filesystems and the network stack, and enforces permissions. Programs can't do those things directly. They ask the kernel through **system calls**."             | Slow down on "system calls". It is your doorway to the next question. |
| **3. The shell**                     | "The shell, like Bash or Zsh, is an ordinary user-space program. It reads the command you type, expands things like variables and wildcards, and either runs a builtin like `cd` itself or starts an external program. To start one, it asks the kernel to create a new process with `fork`, loads the program with `exec`, and waits for it to finish." | Stress "ordinary user-space program".                                 |
| **4. One example**                   | "For example, when I run `cat /etc/hostname`, the shell starts `cat`. Then `cat` calls `open` and `read` on the file, and it's the kernel that checks permissions and reads from the filesystem. The shell never touched the file."                                                                                                                      | Smile slightly on "never touched the file". It is the insight.        |
| **5. The contrast**                  | "A good way to see the difference is what happens when each fails. If a shell crashes, you lose one session and the machine carries on. If the kernel crashes, it's a kernel panic and the whole system goes down. And even root's shell is in user space. Root is just a user ID that the kernel trusts more."                                          | Steady, final. Then stop talking.                                     |

If you only have 30 seconds, use the 30-second answer above.

---

## 2-minute answer (as continuous prose)

> "The kernel is the core of the operating system. It's loaded at boot and stays in memory, and it's the only software running in privileged CPU mode. It has a few main jobs: scheduling processes on the CPU, managing virtual memory, running device drivers, implementing filesystems, and the network stack. It also enforces security, like file permissions and the isolation that containers rely on.
>
> The shell is a normal program that runs in user space. Bash is just a file in `/usr/bin`. It prints a prompt, reads a line, expands things like variables and wildcards, and then either runs a builtin like `cd` itself or starts an external program. To start a program it asks the kernel to create a new process with `fork`, then to load the program with `exec`, and then it waits.
>
> The way they connect is system calls. For example, when I run `cat /etc/hostname`, the shell starts `cat`. `cat` then asks the kernel to open and read the file, and the kernel does the actual filesystem work. The shell didn't read the file at all.
>
> The difference in failure is a good way to see it. A shell is replaceable and many can run at once. If one crashes, the system carries on. The kernel is a single shared core. If it panics, everything stops. And importantly, even root's shell runs in user space. Root is just a user ID that the kernel trusts more. It doesn't run in kernel mode."

---

## Follow-up questions and answers

**Q. Is the shell the only way to talk to the kernel?**
No. Any program can call the kernel through system calls. A graphical desktop, a web server, a Python script and systemd all do it without a shell. The shell is one front end among many.

**Q. What is a system call?**
A controlled entry point that lets a user-space program ask the kernel to perform a privileged operation, such as opening a file or creating a process. The program executes a special CPU instruction that switches into kernel mode at a fixed kernel entry point. The kernel does the work and returns the result. Linux has a few hundred of them.

**Q. What is the difference between user space and kernel space?**
They are two execution modes enforced by the CPU. Kernel mode can run any instruction and access any memory. User mode is restricted, so a program cannot touch hardware or other programs' memory directly. This separation keeps a faulty application from taking down the system.

**Q. Do programs run by root run in kernel space?**
No. They run in user space. Root is user ID 0, which the kernel's permission checks treat as allowed to do almost everything. The program still makes system calls like any other.

**Q. What happens when I type `ls` and press Enter?**
The shell parses the line and sees that `ls` is not a builtin. It searches the directories in `PATH` and finds `/usr/bin/ls`. It calls `fork` to create a child process. The child calls `exec` to load `ls`. `ls` asks the kernel to read the directory, and prints the result to standard output. The parent shell waits, records the exit status, and shows the next prompt.

**Q. Why is `cd` a builtin and not a separate program?**
Because it must change the working directory of the shell process itself. A child process can only change its own directory, so a separate `cd` program would have no effect on your shell.

**Q. What is the difference between a terminal and a shell?**
The terminal is the program that displays text and sends keystrokes. The shell is the program inside it that interprets commands. You can run Bash or Zsh in the same terminal.

**Q. Is the shell part of the kernel?**
No. It is a separate user-space program, and replaceable. Typing `zsh` inside Bash starts a different shell with no change to the kernel.

**Q. What is the difference between Linux and Ubuntu?**
Linux is the kernel. Ubuntu is a distribution: the Linux kernel plus system tools, a shell, the C library, systemd, the apt package manager and other software. People often say "Linux" to mean a complete Linux-based system, but strictly it is the kernel.

**Q. What is a monolithic kernel? Is Linux one?**
A monolithic kernel runs its core services (scheduler, memory management, filesystems, drivers) together in kernel mode, which is fast. Linux is monolithic, but it supports loadable modules, so drivers can be added or removed at run time. A microkernel keeps only a minimal core in kernel mode and runs services as separate user-space processes. That isolates faults better but costs speed from extra messaging.

**Q. Can you replace the kernel without rebooting?**
Normally not. Switching to a new kernel version requires a reboot (or a special mechanism such as `kexec`, which skips firmware startup but still replaces the running kernel). Live patching can fix certain bugs in a running kernel without a reboot, but it does not replace the whole thing.

**Q. Is the kernel a process?**
Not in the usual sense. Kernel code runs on behalf of processes when they make system calls, and in response to hardware interrupts. The kernel also creates kernel threads for background work, which show up in process lists in square brackets.

**Q. Does a container have its own kernel?**
No. A container shares the host's kernel. It has its own isolated view of processes, filesystem and network provided by kernel features (namespaces, cgroups). A virtual machine, by contrast, runs a full guest kernel. (More in Lesson 8.1.)

---

## Traps to avoid

| Trap                                                      | Why it hurts                                                         | Say this instead                                                                                               |
| --------------------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| "The shell is the kernel's interface." and stopping there | Sounds like memorised text, and implies the shell has special access | "The shell is a user program that starts other programs. Every program uses system calls to reach the kernel." |
| "Root runs in the kernel."                                | Factually wrong                                                      | "Root is a user ID. Root programs run in user space."                                                          |
| Calling the terminal the shell                            | A common slip that interviewers notice                               | "The terminal displays text. The shell interprets commands."                                                   |
| Saying Linux is an operating system without qualification | Interviewers may probe it                                            | "Linux strictly is the kernel. Ubuntu is a distribution built around it."                                      |

## If you blank out

Fall back to this one sentence and build from it:

> "The kernel controls the hardware and runs in privileged mode. The shell is a normal program that takes my commands and asks the kernel, through other programs, to do the work."

## Delivery notes

- Use the hotel or the `cat /etc/hostname` example, not both. The `cat` example is stronger in a technical interview because it shows you understand system calls.
- Keep the 30-second version ready. Add the 2-minute detail only if the interviewer leans in.
- Expect "what is a system call?" as the next question. Have that answer ready.
