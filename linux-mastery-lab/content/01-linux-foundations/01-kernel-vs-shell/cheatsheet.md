# Cheat Sheet: Kernel vs Shell (Q2)

## The answer in one line

**The kernel is the privileged core that controls the hardware. The shell is an ordinary user-space program that reads commands and starts other programs. Programs reach the kernel through system calls.**

![Layers of a Linux system](diagrams/layers.png)

## Side by side

|                       | Kernel                                                 | Shell                                   |
| --------------------- | ------------------------------------------------------ | --------------------------------------- |
| Is                    | Core of the OS, privileged code                        | Ordinary user program                   |
| CPU mode              | Kernel mode (ring 0 on x86)                            | User mode (ring 3)                      |
| Starts                | At boot, stays in RAM                                  | At login or terminal open; many at once |
| Touches hardware      | Yes, via drivers                                       | Never directly                          |
| Interface             | System calls                                           | Command line, scripts                   |
| Replace while running | No (reboot, or `kexec`; live patching fixes some bugs) | Yes: type `zsh`                         |
| On crash              | Kernel panic, whole system stops                       | One session ends                        |
| File                  | `/boot/vmlinuz-*`                                      | `/usr/bin/bash`                         |
| Examples              | Linux (XNU on macOS, NT on Windows)                    | bash, zsh, dash, fish                   |

## Six jobs of the kernel

| Job                    | One line                                                             |
| ---------------------- | -------------------------------------------------------------------- |
| Scheduling             | Shares CPU time between processes, a few milliseconds at a time      |
| Memory                 | Gives each process a private virtual address space                   |
| Device drivers         | Translate between hardware and a uniform interface                   |
| Filesystems            | Turn disk blocks into files; VFS gives all filesystems one interface |
| Networking             | The TCP/IP stack                                                     |
| Security and isolation | Permissions, user IDs, namespaces, cgroups, AppArmor                 |

## System calls to recognise

| Call                    | Does                             |
| ----------------------- | -------------------------------- |
| `openat`                | Open a file                      |
| `read`, `write`         | Move bytes through an open file  |
| `clone` (behind `fork`) | Create a process                 |
| `execve`                | Replace the program in a process |
| `wait4`                 | Wait for a child                 |
| `mmap`                  | Map memory or a file             |
| `socket`, `connect`     | Network                          |
| `kill`                  | Send a signal                    |
| `exit_group`            | End the process                  |

## How the shell runs `ls`

1. Parse, expand (`$VAR`, `*.txt`, `~`), set up redirections and pipes.
2. Builtin? Run it inside the shell. Otherwise find the file through `PATH`.
3. `fork`: copy of the shell. `exec`: the copy becomes `ls`. `wait`: the parent waits.
4. Save the exit status in `$?`, print a new prompt.

## Commands that show the split

| Command                     | Shows                                                            |
| --------------------------- | ---------------------------------------------------------------- |
| `uname -r`                  | Kernel version                                                   |
| `echo $0`                   | Which shell you are in                                           |
| `ps -p $$ -o pid,ppid,comm` | The shell is a normal process with a PID                         |
| `type cd cat`               | Builtin vs external program                                      |
| `ls -l /boot`               | The kernel file, `vmlinuz-*`                                     |
| `ps -ef \| head`            | PID 1 (`/sbin/init`, systemd) and kernel threads in `[brackets]` |

## Facts to have ready

- **`cd` is a builtin** because a child cannot change its parent's directory.
- **The shell expands wildcards**, not the program: `rm *.log` receives a list of names.
- **Redirection and pipes** are set up by the shell with `open`, `pipe`, `dup2` before the program starts.
- **Root is a user ID (0), not a CPU mode.** Root programs run in user space.
- **Linux is a monolithic kernel with loadable modules** (`lsmod`, `modprobe`). The alternative is a microkernel.
- **Kernel threads** show as `[kthreadd]`, `[kworker/0:1]` in `ps`. The kernel itself is not a process.
- **The first user program** (PID 1) is systemd on Ubuntu. The kernel starts it at the end of boot.
- On Ubuntu, `/bin/sh` is `dash`; the interactive shell is `bash`. macOS uses `zsh`.
- Login shell = last field of the user's line in `/etc/passwd`. `/etc/shells` lists the valid ones.

## Terms

| Term     | Means                                                |
| -------- | ---------------------------------------------------- |
| Terminal | The window that shows text and sends keystrokes      |
| Shell    | The program that interprets commands                 |
| Console  | Keyboard and screen attached directly to the machine |
| Distro   | Kernel + userland (Ubuntu)                           |
| "Linux"  | Strictly, the kernel                                 |

## Five-beat narration

1. Common ground, then the split
2. Kernel: privileged, hardware, **system calls**
3. Shell: ordinary program, `fork` and `exec`
4. Example: `cat /etc/hostname`, the shell never touches the file
5. Failure contrast: shell crash vs kernel panic, and root is in user space

## Do not say

- "Root runs in the kernel."
- "The shell is the kernel's interface" and stop there.
- "Terminal and shell are the same thing."
