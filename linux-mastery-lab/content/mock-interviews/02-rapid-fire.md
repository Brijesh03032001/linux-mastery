# Mock Interview 2: Rapid-Fire Round

**What this is:** 64 short questions with one-line answers, grouped by module. The point is speed and precision: a clean one-sentence answer to each, in under 10 seconds.

**How to use it:** cover the right-hand column, read the question aloud, answer in one sentence, then check. Mark the ones you missed and review those lessons.

---

## Foundations and processes

| Question                               | One-line answer                                                                              |
| -------------------------------------- | -------------------------------------------------------------------------------------------- |
| Kernel in one sentence?                | The privileged core of the OS that manages CPU, memory, devices, filesystems and networking. |
| Shell in one sentence?                 | An ordinary user-space program that interprets commands and starts other programs.           |
| What is a system call?                 | The controlled door a user program uses to ask the kernel to do something privileged.        |
| Do root's programs run in kernel mode? | No. Root is user ID 0. They run in user space.                                               |
| Why is `cd` a builtin?                 | It must change the shell process's own working directory.                                    |
| What is PID 1 on Ubuntu?               | systemd.                                                                                     |
| What is initramfs for?                 | Early user space with drivers and tools to find and mount the real root filesystem.          |
| Installed kernel vs running kernel?    | Installing copies files to `/boot`. The new kernel runs only after a reboot.                 |
| What is a zombie?                      | A finished process whose parent has not reaped it.                                           |
| SIGTERM vs SIGKILL?                    | TERM can be caught and allows cleanup. KILL cannot be caught.                                |
| What does state D mean?                | Uninterruptible sleep, usually waiting on I/O.                                               |
| What are fds 0, 1, 2?                  | stdin, stdout, stderr.                                                                       |

## Memory and CPU

| Question                                          | One-line answer                                                                                 |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Feature that lets a 300 GB program run on 256 GB? | Virtual memory with demand paging, using swap.                                                  |
| What is a page fault?                             | The CPU asks the kernel for help with a page not currently mapped to RAM. Normal, not an error. |
| Minor vs major fault?                             | Minor needs no disk I/O. Major reads from disk.                                                 |
| What goes to swap?                                | Only anonymous pages (heap, stack).                                                             |
| What is thrashing?                                | The working set exceeds RAM, so the system constantly pages and does little useful work.        |
| Default overcommit rule?                          | One request bigger than RAM plus swap is refused.                                               |
| How does Linux track recent use?                  | The hardware accessed bit, cleared and sampled, with active and inactive lists.                 |
| Second chance algorithm?                          | If the accessed bit is set, clear it and skip. Otherwise evict.                                 |
| Belady's anomaly?                                 | With FIFO, more frames can cause more page faults.                                              |
| Why is real-time not faster?                      | It bounds the worst case, and the extra preemption and locking cost throughput.                 |
| What did Linux 6.12 add for real-time?            | PREEMPT_RT merged into mainline.                                                                |
| Load average counts what?                         | Runnable tasks plus tasks in uninterruptible sleep.                                             |
| Free vs available memory?                         | Available includes reclaimable cache. It is the number to watch.                                |

## Shell, files and permissions

| Question                                         | One-line answer                                                 |
| ------------------------------------------------ | --------------------------------------------------------------- |
| Environment variable in one sentence?            | A named string a process inherits from its parent as a copy.    |
| Can a script change my shell's variables?        | Not unless sourced. It is a child process.                      |
| Why does `./fo.sh` work but `fo.sh` not?         | A slash skips the `PATH` search, and `.` is not in `PATH`.      |
| Likely cause of "Permission denied" on a script? | No execute bit. New files are 666 minus umask.                  |
| What does umask 022 give?                        | Files 644 and directories 755.                                  |
| What does x mean on a directory?                 | Permission to traverse it.                                      |
| What do you need to delete a file?               | Write and execute on the parent directory.                      |
| Sticky bit?                                      | Only the owner (or directory owner or root) can delete entries. |
| Hard link in one sentence?                       | Another name for the same inode.                                |
| Symlink in one sentence?                         | A file that holds a path.                                       |
| `mkfs` on a volume with data?                    | Destroys it. Mount instead.                                     |
| Why UUID in fstab?                               | Device names can change between boots.                          |

## Libraries, packages and services

| Question                                | One-line answer                                                               |
| --------------------------------------- | ----------------------------------------------------------------------------- |
| Shared library in one sentence?         | A `.so` loaded at run time and shared between programs.                       |
| Main benefit of shared libraries?       | One patch fixes every program.                                                |
| Main reason for static?                 | A self-contained, portable binary.                                            |
| `apt update` vs `apt upgrade`?          | Refresh the index vs install newer versions.                                  |
| `apt` vs `dpkg`?                        | apt resolves dependencies from repositories. dpkg installs one `.deb`.        |
| Snap in one sentence?                   | A sandboxed SquashFS bundle of an app and its dependencies, managed by snapd. |
| Flatpak in one sentence?                | A sandboxed desktop app with a shared runtime, from Flathub or other remotes. |
| systemd in one sentence?                | The init system and service manager, PID 1.                                   |
| stop, disable, mask?                    | Now, boot, never.                                                             |
| What does `mask` link to?               | `/dev/null`.                                                                  |
| Does `daemon-reload` restart a service? | No. It rereads unit files.                                                    |
| What does `Persistent=true` do?         | Runs a missed timer job after downtime.                                       |

## Network, SSH, virtualization and compliance

| Question                                      | One-line answer                                                               |
| --------------------------------------------- | ----------------------------------------------------------------------------- |
| SSH port?                                     | TCP 22.                                                                       |
| How does SSH avoid sending the shared secret? | Diffie-Hellman key exchange.                                                  |
| Does the private key leave your machine?      | Never. Only a signature is sent.                                              |
| Refused vs timed out?                         | Refused: nothing listening. Timed out: no reply.                              |
| Addresses in a /24?                           | 256 (254 usable).                                                             |
| Container vs VM?                              | Shared kernel vs own kernel.                                                  |
| Is a cloud instance a VM or a container?      | A VM.                                                                         |
| WSL 2 in one sentence?                        | A real Linux kernel in a lightweight VM that Windows manages.                 |
| OpenStack in one sentence?                    | An open-source IaaS platform you run on your own hardware.                    |
| Nova, Neutron, Cinder, Glance, Keystone?      | Compute, networking, block storage, images, identity.                         |
| What is cloud-init?                           | The first-boot agent that configures an instance from metadata and user data. |
| FIPS 140 is about what?                       | Validated cryptographic modules, run in approved mode.                        |
| Apache vs GPL?                                | Permissive vs copyleft.                                                       |
| GPL trigger?                                  | Distribution.                                                                 |
| Why codes of conduct?                         | Shared expectations, inclusion, fair process, protecting maintainers.         |

---

## Scoring

Count the answers you gave cleanly in one sentence. **54 or more out of 64:** fast and accurate. **42 to 53:** good, drill the misses. **Under 42:** return to the lessons, then repeat.
