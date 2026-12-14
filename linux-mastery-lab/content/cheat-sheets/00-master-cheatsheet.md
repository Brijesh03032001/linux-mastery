# Master Cheat Sheet: All 20 Questions

One screen per question. Each section has a one-sentence answer, the key facts and a link to the full lesson cheat sheet. For the questions word for word, see `00-roadmap/00-real-interview-questions.md`. For every command used in the questions, see [`01-commands-cheatsheet.md`](01-commands-cheatsheet.md).

---

## The 20 answers in one sentence each

| #   | Question                   | One-sentence answer                                                                                                                                                        |
| --- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Your Linux journey         | A true 60 to 90 second story: the start, the growth with one specific example, Ubuntu now, where you are heading.                                                          |
| 2   | Kernel vs shell            | The kernel is the privileged core that manages hardware. The shell is an ordinary user program that starts other programs, which reach the kernel through system calls.    |
| 3   | 300 GB on 256 GB           | Virtual memory with demand paging and swap. It runs, but runs well only if the working set fits in RAM.                                                                    |
| 4   | LRU tracking               | Linux approximates LRU: the hardware sets an accessed bit, the kernel clears and samples it, active and inactive lists, `kswapd` evicts the cold end with a second chance. |
| 5   | Environment variables      | Named strings a process inherits from its parent as a copy. Set by `export`, startup files, `/etc/environment`, systemd `Environment=`.                                    |
| 6   | Shared vs static libraries | Shared: loaded at run time, patched in one place. Static: copied in, portable and self-contained, but every program needs a rebuild to patch.                              |
| 7   | `fo.sh` Permission denied  | No execute bit (666 minus umask). `chmod +x fo.sh`, run `./fo.sh`. Deeper: read bit, directories, `noexec`, AppArmor.                                                      |
| 8   | systemd                    | PID 1, the init system and service manager. Units and targets. `systemctl` and `journalctl`.                                                                               |
| 9   | stop, disable, mask        | Now, boot, never. `mask` links the unit to `/dev/null`.                                                                                                                    |
| 10  | SSH                        | Encrypted remote login on port 22. Key exchange, host key check, then public-key authentication.                                                                           |
| 11  | Hard link vs symlink       | Hard link: another name for the same inode. Symlink: a file containing a path.                                                                                             |
| 12  | Apache vs GPL              | Permissive vs copyleft. GPL's obligation is triggered by distribution.                                                                                                     |
| 13  | Code of conduct            | Public, global, voluntary communities with no HR need shared expectations, inclusion, a fair process and protection for maintainers.                                       |
| 14  | Container vs VM            | A VM has its own kernel on virtual hardware. A container is an isolated process on the host's kernel.                                                                      |
| 15  | Cloud instance             | A VM, because tenants share hardware and need hardware-enforced isolation. Containers run on top.                                                                          |
| 16  | deb/rpm vs Snap/Flatpak    | Shared system libraries and release-bound vs bundled dependencies, sandboxed, cross-distribution.                                                                          |
| 17  | WSL                        | WSL 2 runs a real Linux kernel in a lightweight VM that Windows manages. Answer honestly.                                                                                  |
| 18  | Real-time                  | Predictable, not fast. It bounds the worst case, and the overhead lowers throughput.                                                                                       |
| 19  | OpenStack                  | Open-source IaaS to build your own cloud: Nova, Neutron, Cinder, Glance, Keystone. Answer honestly.                                                                        |
| 20  | FIPS                       | Validated cryptographic modules in approved mode. On Ubuntu, via Ubuntu Pro. Answer honestly.                                                                              |

---

## 1. Your journey

Four beats: **start** (15 s) · **growth with one specific story** (30 s) · **Ubuntu now** (20 s) · **heading** (15 s). Only true things. Your answer is in a private file. [Cheat sheet](../01-linux-foundations/02-your-linux-journey/cheatsheet.md)

## 2. Kernel vs shell

Kernel: ring 0, scheduling, memory, drivers, filesystems, network, security. Shell: ring 3 program, expands, `fork` + `exec` + `wait`. `cd` is a builtin. Root = UID 0, still user space. Crash: shell = one session, kernel = panic. [Cheat sheet](../01-linux-foundations/01-kernel-vs-shell/cheatsheet.md)

## 3. Virtual memory and swap

Pages (4 KiB), page table, page fault (minor/major), demand paging. Swap holds **anonymous** pages only. Cost: 1% faulting = 11x (NVMe) to 1001x (HDD) slower. Thrashing. Overcommit mode 0 refuses one request larger than RAM + swap. OOM killer. Hook: "pages not used recently". [Cheat sheet](../02-memory-and-cpu/01-virtual-memory-and-swap/cheatsheet.md)

## 4. LRU

Exact LRU is too costly. Accessed bit (MMU sets), active/inactive lists, `kswapd` (low watermark), direct reclaim (min watermark), second chance. Clean dropped, dirty written back, anonymous to swap. FIFO 15, LRU 12, OPT 9 faults. MGLRU in 6.1. [Cheat sheet](../02-memory-and-cpu/02-page-replacement-and-lru/cheatsheet.md)

## 5. Environment variables

Inherited **copy**, down only. Shell variable vs exported. Scopes: command, session, permanent (`~/.profile`, `~/.bashrc`, `/etc/environment`), systemd `Environment=`. Cron, scripts and services skip your profile. `source` to affect the current shell. [Cheat sheet](../03-processes-and-environment/02-environment-variables/cheatsheet.md)

## 6. Shared vs static libraries

Shared: `.so`, dynamic loader, RAM sharing, one-place patching. Static: `.a`, portable, scratch containers, early boot. Cost: rebuild to patch, size. `ldd`, `ldconfig`, soname, `LD_LIBRARY_PATH`. Static crypto bypasses FIPS modules. [Cheat sheet](../05-libraries-and-packaging/01-shared-vs-static-libraries/cheatsheet.md)

## 7. Script permission denied

`ls -l` no x. New file 644. `chmod +x`, `./`, shebang, `bash fo.sh`. Then: `r`, parent `x` (`namei -l`), `noexec` (`findmnt`), AppArmor. CRLF gives `bad interpreter ^M`. [Cheat sheet](../03-processes-and-environment/04-script-permission-denied/cheatsheet.md)

## 8. systemd

PID 1. Units (`.service .timer .socket .target`). `/etc/systemd/system` wins. `systemctl status|start|stop|restart|enable|disable|mask|daemon-reload`. `journalctl -u -f -b -p`. Active vs enabled. [Cheat sheet](../06-systemd-and-services/01-systemd-basics/cheatsheet.md)

## 9. stop, disable, mask

|         | now       | boot      | manual      | dependency  |
| ------- | --------- | --------- | ----------- | ----------- |
| stop    | stops     | no change | allowed     | allowed     |
| disable | no change | blocked   | allowed     | allowed     |
| mask    | no change | blocked   | **blocked** | **blocked** |

`disable --now`. `mask --now`. [Cheat sheet](../06-systemd-and-services/02-stop-disable-mask/cheatsheet.md)

## 10. SSH

TCP 22. Agree → key exchange (DH, secret never sent) → server signs with host key, `known_hosts` (TOFU) → symmetric session → user auth (public key: challenge and signature). `~/.ssh` 700, key 600. Refused vs timed out vs publickey. [Cheat sheet](../07-networking-and-ssh/02-ssh/cheatsheet.md)

## 11. Hard link vs symlink

Names live in directories, inodes hold the file. `rm` = `unlink`. Hard: same inode, no cross-FS, no dirs, survives delete. Symlink: path, dangling. [Cheat sheet](../04-files-permissions-storage/02-hard-links-vs-symlinks/cheatsheet.md)

## 12. Apache vs GPL

Permissive (MIT, BSD, Apache 2.0, explicit patent grant) vs copyleft (GPL on distribution, LGPL for libraries, AGPL for network). Apache into GPLv3 yes, GPL into Apache no. Linux kernel is GPLv2. [Cheat sheet](../09-open-source-and-community/01-licenses-apache-vs-gpl/cheatsheet.md)

## 13. Code of conduct

Why: shared expectations, inclusion, fair process, maintainer protection, no HR, trust. Contributor Covenant (Linux 2018). Ubuntu CoC v2.0: considerate, respectful, take responsibility, collaborative. [Cheat sheet](../09-open-source-and-community/02-code-of-conduct/cheatsheet.md)

## 14. Container vs VM

Own kernel vs shared kernel. Namespaces (see), cgroups (use), seccomp/caps/LSM (allowed). Container = process. Docker Desktop and WSL 2 hide a Linux VM. Kata, Firecracker, gVisor in between. [Cheat sheet](../08-virtualization-containers-cloud/01-containers-vs-vms/cheatsheet.md)

## 15. Cloud instance

VM on KVM (AWS Nitro, GCE) or Hyper-V. Bare metal option. ECS/EKS = containers in VMs. Fargate and Lambda = Firecracker microVMs. LXD "instance" = container or VM. [Cheat sheet](../08-virtualization-containers-cloud/02-cloud-instances/cheatsheet.md)

## 16. Packaging

deb/rpm: shared libs, release-bound, central patching. Snap: SquashFS, snapd, AppArmor, auto-update with revert, channels, Ubuntu Core. Flatpak: runtime, bubblewrap, OSTree, portals, Flathub. Trade-off: who patches libraries. [Cheat sheet](../05-libraries-and-packaging/03-deb-rpm-vs-snap-flatpak/cheatsheet.md)

## 17. WSL

WSL 1 translates syscalls. WSL 2: real kernel in a lightweight VM. `/mnt/c` slow, keep projects in Linux. `[boot] systemd=true`. `.wslconfig`, `wsl.conf`. [Cheat sheet](../08-virtualization-containers-cloud/05-wsl/cheatsheet.md)

## 18. Real-time

Worst case, not average. PREEMPT_RT (mainline 6.12): preemptible kernel, rt-mutex + priority inheritance, threaded IRQs. Costs throughput. App needs `SCHED_FIFO`, `mlockall`, isolated CPUs. `cyclictest`. [Cheat sheet](../02-memory-and-cpu/04-real-time-kernel/cheatsheet.md)

## 19. OpenStack

Nova, Neutron, Cinder, Swift, Glance, Keystone, Horizon, Placement; Heat, Ironic. REST + queue + DB. KVM. Ceph. Canonical: MAAS, Juju, Charmed OpenStack. [Cheat sheet](../08-virtualization-containers-cloud/04-openstack/cheatsheet.md)

## 20. FIPS

FIPS 140-3 (140-2 sunsets Sept 2026). Validated module + approved mode. FedRAMP, CMMC, STIG. Ubuntu Pro `fips`. Pitfalls: static or bundled crypto, containers, legacy algorithms. [Cheat sheet](../10-security-and-compliance/01-fips/cheatsheet.md)

---

## Supporting topics

| Topic                     | Cheat sheet                                                                           |
| ------------------------- | ------------------------------------------------------------------------------------- |
| Boot and init             | [1.2](../01-linux-foundations/03-boot-process-and-init/cheatsheet.md)                 |
| Filesystem hierarchy      | [1.3](../01-linux-foundations/04-filesystem-hierarchy/cheatsheet.md)                  |
| Monitoring CPU and memory | [2.3](../02-memory-and-cpu/03-monitoring-cpu-and-memory/cheatsheet.md)                |
| Processes and signals     | [3.1](../03-processes-and-environment/01-processes-and-signals/cheatsheet.md)         |
| PATH                      | [3.3](../03-processes-and-environment/03-path-and-command-lookup/cheatsheet.md)       |
| Shell scripting           | [3.5](../03-processes-and-environment/05-shell-scripting-basics/cheatsheet.md)        |
| Files and text tools      | [4.1](../04-files-permissions-storage/01-files-and-text-tools/cheatsheet.md)          |
| Users, permissions, ACLs  | [4.3](../04-files-permissions-storage/03-users-groups-permissions-acls/cheatsheet.md) |
| Storage                   | [4.4](../04-files-permissions-storage/04-storage-and-filesystems/cheatsheet.md)       |
| Vim                       | [4.5](../04-files-permissions-storage/05-vim-essentials/cheatsheet.md)                |
| apt and dpkg              | [5.2](../05-libraries-and-packaging/02-apt-and-dpkg-basics/cheatsheet.md)             |
| Timers, cron, journald    | [6.3](../06-systemd-and-services/03-timers-cron-and-journald/cheatsheet.md)           |
| Networking                | [7.1](../07-networking-and-ssh/01-networking-basics/cheatsheet.md)                    |
| cloud-init                | [8.3](../08-virtualization-containers-cloud/03-cloud-init-and-images/cheatsheet.md)   |

---

## Ten numbers and facts worth memorising

1. Page size **4 KiB**. Default `swappiness` **60** (range 0 to 200).
2. 1% of accesses faulting: **11x** slower on NVMe swap, **1001x** on spinning disk.
3. Page faults on the classic string, 3 frames: FIFO **15**, LRU **12**, OPT **9**.
4. Default umask **022**: files **644**, directories **755**.
5. SSH port **22**. A `/24` has **256** addresses (254 usable).
6. Signals: TERM **15**, KILL **9**, STOP **19**, CONT **18**, HUP **1**, INT **2**.
7. PREEMPT_RT merged in Linux **6.12**. Multi-gen LRU in **6.1**.
8. FIPS 140-2 sunsets **September 2026**. 140-3 from Ubuntu **22.04**.
9. Real-time tasks are capped at **95%** CPU per second by default.
10. Nice values run **-20 (highest) to 19 (lowest)**.

## Words that signal depth

approximates LRU · accessed bit · second chance · working set · thrashing · overcommit · inode · link count · namespaces · cgroups · shared kernel · soname · dynamic loader · `daemon-reload` · active vs enabled · host key · trust on first use · permissive vs copyleft · validated module · approved mode · priority inheritance · worst-case latency.
