# Lesson 8.1: Containers vs Virtual Machines

> **Interview question (Q14):** "What is the difference between a container and a virtual machine?"
> **Priority:** High. **Reading time:** about 30 minutes.
> **Builds on:** Lesson 1.1 (the kernel). The whole answer rests on one fact: **a VM has its own kernel, a container shares the host's.**
> **Leads into:** Q15 (cloud instances), the likely next question.

## What you will be able to do after this lesson

- State the core difference in one sentence, and defend it.
- Explain how a VM works (hypervisor, virtual hardware) and how a container works (namespaces, cgroups).
- Compare isolation, startup, size, density, portability and security.
- Explain why a Linux container cannot run a Windows or macOS kernel, and what Docker Desktop does about it.
- Pick the right one for a scenario, and mention in-between technologies (microVMs, Kata, LXD).

---

## 1. Start with housing

**A virtual machine is a house on its own plot.** It has its own foundations, walls, plumbing and electrics (its own kernel and operating system). If the neighbour's boiler explodes, your house stands. Building a house takes time and materials.

**A container is a flat in an apartment block.** Every flat has its own front door, its own rooms and its own meter, so residents cannot walk into each other's homes. But they all share one building: the same foundations, plumbing and electrics (the **host kernel**). Flats are quick and cheap to set up. But if the building's foundations fail, every flat is affected.

The one-sentence answer: **a VM virtualizes the hardware and runs a full operating system with its own kernel; a container virtualizes the operating system and runs as isolated processes on the host's kernel.**

![The two stacks side by side](diagrams/stacks.png)

---

## 2. Virtual machines

> A virtual machine is a software-defined computer. A **hypervisor** gives it virtual CPUs, memory, disks and network cards, and it runs a complete **guest operating system, with its own kernel**, on top.

- Modern CPUs help with this: **Intel VT-x** and **AMD-V** let guest code run directly on the CPU at near-native speed, with the hardware trapping privileged operations. Memory is also virtualized in hardware.
- **Hypervisor types:**

| Type | Runs | Examples |
|---|---|---|
| **Type 1** (bare-metal) | Directly on the hardware | Xen, VMware ESXi, Microsoft Hyper-V, **KVM** (a Linux kernel feature that turns Linux into a hypervisor) |
| **Type 2** (hosted) | As an application on a normal OS | VirtualBox, VMware Workstation |

- On Linux the common stack is **KVM + QEMU** (KVM does the CPU and memory virtualization in the kernel, QEMU emulates devices), often managed with **libvirt**.
- A VM boots like a real machine: firmware, bootloader, kernel, init. It takes seconds to minutes.
- Its disk is an image file (qcow2, raw, vmdk) and typically occupies gigabytes.
- It can run **any operating system**, regardless of the host: Windows on a Linux host, or Linux on a Mac.

### What VMs are good at

- **Strong isolation**, enforced by hardware. A compromise inside the guest has to escape the hypervisor, a much smaller attack surface than a whole kernel.
- Running **different operating systems or kernel versions** on one machine.
- Whole-machine **snapshots, live migration** and a stable, familiar "computer" model.

---

## 3. Containers

> A container is an ordinary process (or group of processes) on the host, started with kernel features that give it **an isolated view of the system** and **limits on resources**. There is no guest kernel, and there is no boot.

![What makes a container: namespaces, cgroups and security](diagrams/namespaces-cgroups.png)

Three kernel mechanisms, which you should be able to name:

| Mechanism | Controls | Examples |
|---|---|---|
| **Namespaces** | What the process can **see** | `pid` (its own process tree, where its main process is PID 1), `net` (own network stack and IPs), `mnt` (own filesystem view), `uts` (hostname), `ipc`, `user` (map container root to an unprivileged host user), `cgroup`, `time` |
| **Control groups (cgroups)** | What the process can **use** | CPU, memory (exceeding it triggers the OOM killer), I/O, number of processes |
| **Security layers** | What it is **allowed** to do | Dropped **capabilities**, **seccomp** system-call filters, **AppArmor** or **SELinux** profiles |

- A **container image** is a stack of read-only filesystem **layers** (union-mounted with overlayfs) plus metadata, so images share common layers and download only what changed. A container is a running instance with a thin writable layer on top.
- Because there is no boot, a container starts in **milliseconds to seconds**, and uses **megabytes**, not gigabytes.
- The host runs a **container runtime** (containerd and runc, CRI-O, Docker Engine). **Kubernetes** orchestrates containers across machines.
- **LXC and LXD** (from Canonical) run **system containers**: full-OS-like containers that run a normal `init`, behaving like lightweight machines. This differs from Docker-style **application containers**, which usually run a single process.

### The crucial consequence: containers share the host kernel

- A Linux container needs a **Linux kernel**. An Ubuntu container does not contain a kernel. It brings Ubuntu's *user space* (libraries, tools), and runs on whatever Linux kernel the host has. (`uname -r` inside a container shows the **host's** kernel version.)
- On a **Mac or Windows**, Docker Desktop therefore runs a **hidden lightweight Linux VM**, and containers run inside it. (WSL 2 does the same on Windows. Lesson 8.5.)
- A container cannot run a kernel different from the host's, and cannot load its own kernel modules.

---

## 4. Side by side

| | Virtual machine | Container |
|---|---|---|
| Virtualizes | **Hardware** | **Operating system** |
| Kernel | **Own guest kernel** | **Shares the host kernel** |
| Contains | Full OS, libraries, app | App and its user-space libraries |
| Isolation | **Strong** (hardware boundary, hypervisor) | **Weaker** (shared kernel, namespaces) |
| Start-up | Seconds to minutes (full boot) | Milliseconds to seconds |
| Size | Gigabytes | Megabytes |
| Density per host | Tens | Hundreds to thousands |
| Overhead | Higher (guest OS, virtual devices) | Very low, near native |
| Different OS from host | **Yes** | **No** (same kernel family, so Linux on Linux) |
| Resource limits | Fixed virtual hardware | cgroup limits, can be flexible |
| Portability | Image tied to hypervisor format | Image runs wherever a compatible runtime and kernel exist |
| Typical use | Isolated servers, multi-tenant clouds, legacy or different OS | Microservices, CI, packaging apps, scalable stateless workloads |
| Management | libvirt, OpenStack, VMware, cloud APIs | Docker, Kubernetes, LXD |

---

## 5. Security: the honest picture

- **VM isolation is stronger** because the boundary is virtual hardware, enforced by the CPU and a small hypervisor.
- **Container isolation depends on the shared kernel.** A kernel vulnerability, or a misconfiguration (for example `--privileged`, mounting the Docker socket, running as root without user namespaces), can allow escape to the host.
- This is why **untrusted or multi-tenant** workloads are often run in VMs, or in containers **inside** VMs.
- **Hardening for containers:** run as a non-root user, rootless containers, user namespaces, drop capabilities, a seccomp profile, read-only root filesystem, keep the host kernel patched.
- **In-between technologies** give container ergonomics with VM-style isolation:

| Technology | Idea |
|---|---|
| **Kata Containers** | Each container (or pod) runs in a very small VM with its own kernel |
| **Firecracker** | A minimal KVM-based "microVM" that boots in around a tenth of a second or so, used for serverless platforms |
| **gVisor** | A user-space kernel that intercepts system calls, shrinking the exposed kernel surface |

---

## 6. They are not rivals: containers inside VMs

In practice, the two are layered. A cloud gives you a VM, and you run containers inside it. Kubernetes nodes are very often VMs. This combines the VM's strong boundary between tenants with the container's speed and density within one tenant.

---

## 7. Choosing between them

| Choose a **VM** when | Choose a **container** when |
|---|---|
| You need a **different OS or kernel** | You run **Linux apps on a Linux host** |
| You need **strong isolation** between untrusted tenants | You value **fast start, density, small size** |
| You run **legacy** software that expects a whole machine | You build **microservices** and scalable stateless services |
| You need full-machine snapshots or live migration | You want **identical environments** from laptop to production through images |
| You need kernel modules or kernel tuning | CI jobs, build environments, ephemeral workloads |

---

## 8. Common misconceptions

| What people say | What is true |
|---|---|
| "A container is a lightweight VM." | It is a **process** with isolation. There is no guest OS or kernel. |
| "An Ubuntu container runs the Ubuntu kernel." | It uses the **host's** kernel. It only provides Ubuntu's user space. |
| "Containers are as secure as VMs." | They share a kernel, so the isolation boundary is weaker. |
| "Containers boot faster because they are smaller." | Because they **do not boot** an OS at all. They just start a process. |
| "Docker is the same as a container." | Docker is one tool and format. Containers are kernel features. Others: containerd, Podman, LXD. |
| "A container can run Windows apps on Linux." | Not without a VM or compatibility layer. It needs the matching kernel. |
| "Docker on Mac runs Linux natively." | It runs a hidden Linux VM. |

---

## 9. Tell it like this

**Step 1. The one-sentence difference (15 seconds).**
> "A virtual machine virtualizes hardware and runs a full guest operating system with its own kernel, while a container virtualizes the operating system: it's an isolated process on the host's kernel."

**Step 2. How each works (35 seconds).**
> "A hypervisor like KVM gives a VM virtual hardware, and the guest boots its own kernel, so it can be a different OS entirely. A container has no guest kernel. It's a normal process wrapped in kernel features: namespaces to give it its own view of processes, network and filesystem, cgroups to limit CPU and memory, and security layers like seccomp and capabilities. Its image carries just the app and its user-space libraries."

**Step 3. The consequences (30 seconds).**
> "That makes containers start in milliseconds, use megabytes, and pack hundreds to a host, while VMs take longer to boot, use gigabytes, and run fewer. In exchange, VMs have stronger isolation, because the boundary is hardware, whereas containers share the host kernel, so a kernel bug could affect all of them."

**Step 4. The judgement and the hook (20 seconds).**
> "So I'd use containers for packaging and scaling Linux workloads, and VMs where I need strong isolation or a different OS. In practice they combine: cloud providers give you VMs, and you run containers inside them."

*Why it works:* the last sentence plants Q15, "when you launch a cloud instance, is it a VM or a container?"

Total: about 100 seconds.

---

## 10. Self-test

<details>
<summary>1. The core difference in one sentence?</summary>

A VM runs its own guest kernel on virtualized hardware. A container is an isolated process sharing the host kernel.
</details>

<details>
<summary>2. What three kernel features make a container?</summary>

Namespaces (what it sees), cgroups (what it can use), and security layers like capabilities, seccomp and AppArmor or SELinux (what it is allowed to do).
</details>

<details>
<summary>3. Why does a container start so fast?</summary>

There is no operating system to boot. It just starts a process on the running kernel.
</details>

<details>
<summary>4. Which is more secure for untrusted tenants, and why?</summary>

A VM. The boundary is hardware and a small hypervisor. Containers share the large host kernel.
</details>

<details>
<summary>5. Can an Ubuntu container run on a Windows host kernel?</summary>

No. It needs a Linux kernel, so Docker Desktop and WSL 2 run a Linux VM underneath.
</details>

<details>
<summary>6. What does <code>uname -r</code> show inside a container?</summary>

The host's kernel version, since the container has no kernel of its own.
</details>

<details>
<summary>7. What are Kata Containers and Firecracker?</summary>

Technologies that run containers or functions in lightweight VMs, giving container workflow with VM-grade isolation.
</details>

<details>
<summary>8. What is the difference between an application container and a system container?</summary>

An application container (Docker style) runs usually one process. A system container (LXD) runs a full OS-like userland with its own init.
</details>

---

## 11. One-paragraph summary

A virtual machine uses a hypervisor to virtualize hardware and runs a complete guest OS with its own kernel, giving strong isolation and the ability to run any operating system, at the cost of gigabytes, slower boots and lower density. A container is an isolated process on the host's kernel, built from namespaces, cgroups and security features, which starts in milliseconds and uses megabytes, but shares the host kernel, so isolation is weaker and it must match the host's kernel family. They are complementary, and clouds commonly run containers inside VMs.

**Next:** `interview-prep.md` and `cheatsheet.md`, then Lesson 8.2 (cloud instances).
