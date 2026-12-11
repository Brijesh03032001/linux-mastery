# Cheat Sheet: Containers vs VMs (Q14)

## The answer in one line
**A VM virtualizes hardware and runs its own guest kernel. A container virtualizes the OS: an isolated process on the host kernel.**

![Stacks](diagrams/stacks.png)

## Side by side

| | VM | Container |
|---|---|---|
| Virtualizes | Hardware | Operating system |
| Kernel | Own guest kernel | Shared host kernel |
| Isolation | Strong (hardware) | Weaker (shared kernel) |
| Start | Seconds to minutes (boot) | Milliseconds to seconds (no boot) |
| Size | GB | MB |
| Density | Tens per host | Hundreds+ |
| Other OS than host | Yes | No (same kernel family) |
| Tools | KVM/QEMU, libvirt, ESXi, Hyper-V, OpenStack | Docker, containerd, runc, Podman, LXD, Kubernetes |

## What makes a container

![Namespaces and cgroups](diagrams/namespaces-cgroups.png)

| Feature | Controls |
|---|---|
| **Namespaces** (`pid`, `net`, `mnt`, `uts`, `ipc`, `user`, `cgroup`, `time`) | What it **sees** |
| **cgroups** | What it can **use** (CPU, memory, I/O, pids). Over memory = OOM kill |
| **capabilities, seccomp, AppArmor/SELinux** | What it is **allowed** |

Image = read-only **layers** (overlayfs) + metadata. Container = image + thin writable layer.

## VM facts
Intel **VT-x** / AMD-V. **KVM** (Linux kernel hypervisor) + **QEMU** (devices) + libvirt. Type 1 (Xen, ESXi, Hyper-V, KVM) vs Type 2 (VirtualBox).

## Key facts
- `uname -r` in a container = **host** kernel.
- Docker Desktop on Mac and WSL 2 on Windows run a hidden **Linux VM**.
- Container escape risk: kernel bug, `--privileged`, Docker socket mounted, root without user namespaces.
- Harden: non-root, rootless, drop caps, seccomp, read-only rootfs, patched host.
- Middle ground: **Kata** (VM per pod), **Firecracker** (microVM), **gVisor** (user-space kernel).
- **LXD**: system containers (full init) and VMs. **Docker**: application containers.
- Clouds give **VMs**; containers run **inside** them.

## Choose
VM: other OS, untrusted tenants, legacy, kernel modules. Container: Linux apps on Linux, microservices, CI, fast scale.

## Four-beat narration
1. Own kernel vs shared kernel
2. Hypervisor + guest OS vs namespaces + cgroups + security
3. Consequences: speed, size, density vs isolation
4. Judgement + hook: containers inside VMs

## Do not say
- "A container is a small VM."
- "An Ubuntu container uses the Ubuntu kernel."
