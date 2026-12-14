# Cheat Sheet: Containers vs VMs (Q14)

## The answer in one line

**A VM virtualizes hardware and runs its own guest kernel. A container virtualizes the OS: an isolated process on the host kernel.**

![Stacks](diagrams/stacks.png)

## Side by side

|                    | VM                                          | Container                                         |
| ------------------ | ------------------------------------------- | ------------------------------------------------- |
| Virtualizes        | Hardware                                    | Operating system                                  |
| Kernel             | Own guest kernel                            | Shared host kernel                                |
| Isolation          | Strong (hardware, small hypervisor)         | Weaker (shared kernel)                            |
| Start              | Seconds to minutes (full boot)              | Milliseconds to seconds (no boot)                 |
| Size               | GB                                          | MB                                                |
| Density            | Tens per host                               | Hundreds or more                                  |
| Other OS than host | Yes                                         | No (same kernel family)                           |
| Tools              | KVM/QEMU, libvirt, ESXi, Hyper-V, OpenStack | Docker, containerd, runc, Podman, LXD, Kubernetes |

## What makes a container

![Namespaces and cgroups](diagrams/namespaces-cgroups.png)

| Feature                                                                      | Controls               | One-line meaning                                                       |
| ---------------------------------------------------------------------------- | ---------------------- | ---------------------------------------------------------------------- |
| **Namespaces** (`pid`, `net`, `mnt`, `uts`, `ipc`, `user`, `cgroup`, `time`) | What it **sees**       | Private copy of a global resource; first process is PID 1              |
| **cgroups**                                                                  | What it can **use**    | CPU, memory, I/O, pids. Over the memory limit = OOM kill in that group |
| **Capabilities**                                                             | What it is **allowed** | Root's power split into separate privileges; most are dropped          |
| **seccomp**                                                                  | What it is **allowed** | Filter on system calls                                                 |
| **AppArmor / SELinux**                                                       | What it is **allowed** | Mandatory access rules, even for root                                  |

| Term         | Meaning                                                                      |
| ------------ | ---------------------------------------------------------------------------- |
| Image        | Read-only **layers** (stacked with overlayfs) + metadata. No kernel          |
| Container    | Running instance: image + thin writable layer (copy-on-write)                |
| Runtime      | Creates namespaces and cgroup, starts the process (containerd + runc, CRI-O) |
| Orchestrator | Places and heals containers across many machines (Kubernetes)                |

## VM facts

| Term                 | Meaning                                                                             |
| -------------------- | ----------------------------------------------------------------------------------- |
| Hypervisor           | Software that creates VMs and gives them virtual hardware                           |
| Type 1               | On the hardware: Xen, ESXi, Hyper-V, KVM                                            |
| Type 2               | An app on a normal OS: VirtualBox, VMware Workstation                               |
| Intel VT-x / AMD-V   | CPU support: guest code runs natively, privileged operations trap to the hypervisor |
| KVM + QEMU + libvirt | Linux stack: kernel CPU/memory virtualization + device emulation + management API   |

## Commands to see it (on a real Linux machine)

| Command                               | Shows                                                   |
| ------------------------------------- | ------------------------------------------------------- |
| [`uname -r`](/commands/uname)         | Running kernel; inside a container it is the **host's** |
| `readlink /proc/$$/ns/pid`            | Which PID namespace your shell is in                    |
| `grep -E -c 'vmx\|svm' /proc/cpuinfo` | Above 0 = CPU supports hardware virtualization          |
| [`ps`](/commands/ps) on the host      | Container processes appear like any others              |

## Key facts

- Docker Desktop on Mac and WSL 2 on Windows run a hidden **Linux VM**.
- Container escape risk: kernel bug, `--privileged`, Docker socket mounted, root without user namespaces.
- Harden: non-root, rootless, drop caps, seccomp, read-only rootfs, patched host.
- Middle ground: **Kata** (VM per pod), **Firecracker** (microVM), **gVisor** (user-space kernel).
- **LXD**: system containers (full init) and VMs. **Docker**: application containers.
- Clouds give **VMs**; containers run **inside** them.

## Choose

| VM                                            | Container                            |
| --------------------------------------------- | ------------------------------------ |
| Other OS or kernel, kernel modules            | Linux apps on a Linux host           |
| Untrusted tenants                             | Microservices, CI, fast scale        |
| Legacy whole-machine software, live migration | Same image from laptop to production |

## Four-beat narration

1. Own kernel vs shared kernel
2. Hypervisor + guest OS vs namespaces + cgroups + security
3. Consequences: speed, size, density vs isolation
4. Judgement + hook: containers inside VMs

## Do not say

- "A container is a small VM."
- "An Ubuntu container uses the Ubuntu kernel."
- "Containers are insecure." (Say: weaker boundary, can be hardened.)
