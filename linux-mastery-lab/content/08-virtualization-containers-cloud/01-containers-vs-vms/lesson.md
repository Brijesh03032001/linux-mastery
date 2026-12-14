# Lesson 8.1: Containers vs Virtual Machines

> **Interview question (Q14):** "What is the difference between a container and a virtual machine?"
> **Priority:** High. **Reading time:** about 40 minutes.
> **Builds on:** Lesson 1.1 (the kernel). The whole answer rests on one fact: **a VM has its own kernel, a container shares the host's.**
> **Leads into:** Q15 (cloud instances), the likely next question.

## What you will be able to do after this lesson

- State the core difference in one sentence, and defend it.
- Explain how a VM works (hypervisor, virtual hardware) and how a container works (namespaces, cgroups).
- Compare isolation, startup, size, density, portability and security.
- Explain why a Linux container cannot run a Windows or macOS kernel, and what Docker Desktop does about it.
- Pick the right one for a scenario, and mention in-between technologies (microVMs, Kata, LXD).

---

## 1. The problem both of them solve

Imagine you look after one powerful server, and five teams each want to run an application on it. You face three problems at once:

1. **Interference.** One application may use all the memory, or crash in a way that takes the others down.
2. **Conflicting needs.** Team A needs version 1 of a library, team B needs version 2.
3. **Trust.** You do not want team C's bug, or an attacker inside team C's app, to read team D's data.

You want each application to believe it has a machine to itself, while you still pack them all onto one physical computer. There are two ways to create that illusion, and they differ in **where** the illusion is made.

- **Fake the hardware.** Give each application a whole pretend computer, with its own operating system. That is a **virtual machine (VM)**.
- **Fake the operating system's view.** Keep one operating system, but make each application see only its own files, processes and network. That is a **container**.

To see why the difference matters, recall the **kernel** from [Lesson 1.1](../../01-linux-foundations/01-kernel-vs-shell/lesson.md): the core of the operating system that controls the CPU, memory and devices, and that every program asks (through _system calls_) when it needs anything done. A VM brings **its own kernel**. A container **borrows the host's kernel**. Almost every other difference follows from that one fact.

> **Key idea** A VM virtualizes the hardware and runs a full operating system with its own kernel. A container virtualizes the operating system and runs as isolated processes on the host's kernel.

---

## 2. Start with housing

**A virtual machine is a house on its own plot.** It has its own foundations, walls, plumbing and electrics (its own kernel and operating system). If the neighbour's boiler explodes, your house stands. Building a house takes time and materials.

**A container is a flat in an apartment block.** Every flat has its own front door, its own rooms and its own meter, so residents cannot walk into each other's homes. But they all share one building: the same foundations, plumbing and electrics (the **host kernel**). Flats are quick and cheap to set up. But if the building's foundations fail, every flat is affected.

Where the analogy breaks: real houses on separate plots share nothing, but VMs on one server still share the physical CPU and memory, divided up by the hypervisor. The analogy is about **what is duplicated** (a whole operating system per VM) and **what is shared** (one kernel for all containers).

![The two stacks side by side](diagrams/stacks.png)

Read the picture from the bottom up. On the left, each application sits on its **own** guest kernel. On the right, every application sits on **one** shared kernel.

---

## 3. Virtual machines

### What a VM is

A **virtual machine** is a software-defined computer. A program called a **hypervisor** gives it virtual CPUs, memory, disks and network cards. On top of that pretend hardware, the VM runs a complete **guest operating system, with its own kernel**. The real machine underneath is called the **host**.

The guest kernel does not know, and mostly does not care, that its hardware is pretend. It boots exactly as it would on a physical computer.

### How the CPU helps

Running a whole operating system inside another sounds slow. Modern CPUs make it fast:

- **Intel VT-x** and **AMD-V** add a special CPU mode for guests. Guest code runs **directly on the real CPU**, at near-native speed.
- When the guest tries a **privileged operation** (for example, talking to hardware), the CPU **traps**: it pauses the guest and hands control to the hypervisor, which handles the request safely.
- Memory is virtualized in hardware too (Intel calls it EPT, AMD calls it NPT), so the guest's memory addresses are translated without the hypervisor checking every access.

> **Try it** On a real Linux machine, run `grep -E -c 'vmx|svm' /proc/cpuinfo`. It counts the CPU entries that advertise Intel (`vmx`) or AMD (`svm`) virtualization support. A number above 0 means the CPU can run hardware-accelerated VMs. Inside a cloud VM it is often 0, because the provider does not pass the feature on. [`lscpu`](/commands/lscpu) shows the same thing in its `Virtualization` line.

### Two kinds of hypervisor

| Type                    | Runs                             | Examples                                                                                                 |
| ----------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------- |
| **Type 1** (bare-metal) | Directly on the hardware         | Xen, VMware ESXi, Microsoft Hyper-V, **KVM** (a Linux kernel feature that turns Linux into a hypervisor) |
| **Type 2** (hosted)     | As an application on a normal OS | VirtualBox, VMware Workstation                                                                           |

KVM is usually counted as Type 1, because the Linux kernel itself becomes the hypervisor.

On Linux the common stack has three parts:

| Part        | Job                                                                                         |
| ----------- | ------------------------------------------------------------------------------------------- |
| **KVM**     | Kernel module that does the CPU and memory virtualization, using VT-x or AMD-V              |
| **QEMU**    | User-space program that emulates the devices: disk controllers, network cards, the firmware |
| **libvirt** | Management layer and API on top, so tools (and clouds) can create, start and stop VMs       |

### What follows from "it has its own kernel"

- A VM **boots** like a real machine: firmware, bootloader, kernel, init (the full chain from [Lesson 1.2](../../01-linux-foundations/03-boot-process-and-init/lesson.md)). That takes seconds to minutes.
- Its disk is an **image file** (formats such as qcow2, raw or vmdk) and typically occupies gigabytes.
- It can run **any operating system**, regardless of the host: Windows on a Linux host, or Linux on a Mac.

### What VMs are good at

- **Strong isolation**, enforced by hardware. An attacker inside the guest must escape the hypervisor, a much smaller attack surface than a whole shared kernel.
- Running **different operating systems or kernel versions** on one machine.
- Whole-machine **snapshots** (save the exact state and roll back later), **live migration** (move a running VM to another host without stopping it), and a stable, familiar "computer" model.

---

## 4. Containers

### What a container is

A **container** is an ordinary process (or group of processes) on the host. It is started with kernel features that give it **an isolated view of the system** and **limits on resources**. There is no guest kernel, and there is no boot.

That first sentence surprises most students, so read it again. If you run [`ps`](/commands/ps) on the host, the processes inside a container appear in the list like any others. What makes them a "container" is how the kernel treats them.

![What makes a container: namespaces, cgroups and security](diagrams/namespaces-cgroups.png)

### The three kernel mechanisms

You should be able to name these three:

| Mechanism                    | Controls                     | Examples                                                                                                                                                                                                                           |
| ---------------------------- | ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Namespaces**               | What the process can **see** | `pid` (its own process tree, where its main process is PID 1), `net` (own network stack and IPs), `mnt` (own filesystem view), `uts` (hostname), `ipc`, `user` (map container root to an unprivileged host user), `cgroup`, `time` |
| **Control groups (cgroups)** | What the process can **use** | CPU, memory (exceeding it triggers the OOM killer), I/O, number of processes                                                                                                                                                       |
| **Security layers**          | What it is **allowed** to do | Dropped **capabilities**, **seccomp** system-call filters, **AppArmor** or **SELinux** profiles                                                                                                                                    |

The terms, one at a time:

- A **namespace** gives a process its own private copy of one kind of global resource. In its own `pid` namespace, a container's first process sees itself as PID 1 and cannot see host processes at all. In its own `net` namespace, it has its own network interfaces and IP address.
- A **cgroup** (control group) puts processes in a group and limits and counts what the group uses. If a container has a 512 MB memory limit and goes over it, the kernel's **OOM killer** (out-of-memory killer) ends a process in that container, even if the host has plenty of free memory.
- **Capabilities** split root's power into about 40 separate privileges (for example, `CAP_NET_ADMIN` to change network settings). A container normally gets only a short list of them.
- **seccomp** ("secure computing mode") is a filter on **system calls**. It blocks calls a container should never need, such as loading kernel modules.
- **AppArmor** (used by Ubuntu) and **SELinux** (used by Red Hat) are **mandatory access control** systems: rules that confine what a program may touch, even if it runs as root.

> **Try it** On a real Linux machine, run `readlink /proc/$$/ns/pid` and `readlink /proc/$$/ns/net`. Each prints the namespace your shell belongs to, as a type and a number, such as `pid:[4026531836]` (your numbers may differ). Every process in the same namespace shows the same number. A process inside a container shows a different one.

### Images and layers

A **container image** is the template a container starts from. It holds an application and the **user-space** files it needs (libraries, tools, configuration), but **no kernel**.

- The image is a stack of read-only filesystem **layers** plus metadata (which command to run, which ports to expose).
- On the host, the layers are stacked with **overlayfs**, a Linux filesystem that shows several directories as one combined tree.
- A running container adds one thin **writable layer** on top. When it changes a file from a lower layer, the file is first copied up into the writable layer (_copy-on-write_), so the image itself never changes.
- Images that share layers (for example, two images built on the same Ubuntu base) store and download those layers only once.

### Who starts containers

- The host runs a **container runtime**: containerd and runc, CRI-O, or Docker Engine (which uses containerd and runc underneath). The runtime creates the namespaces and cgroup, mounts the image layers and starts the process.
- **Kubernetes** is an **orchestrator**: it decides which of many machines runs each container, restarts failed ones and scales them up and down.
- **LXD** (created by Canonical, built on **LXC**) runs **system containers**: full-OS-like containers that run a normal `init`, so they behave like lightweight machines. This differs from Docker-style **application containers**, which usually run a single process.

### Starting each one, step by step

The two start-up paths show why containers are so fast:

```mermaid title="What happens when each one starts"
flowchart LR
  V0["Start a VM"] --> V1["Hypervisor creates virtual hardware"] --> V2["Firmware and bootloader"] --> V3["Guest kernel boots"] --> V4["init starts services"] --> V5["Your app runs"]
  C0["Start a container"] --> C1["Runtime creates namespaces and a cgroup"] --> C2["Mounts image layers"] --> C3["Your app runs as a host process"]
```

The VM path repeats a whole boot. The container path skips every step that involves a kernel, because the kernel is already running.

### The crucial consequence: containers share the host kernel

- A Linux container needs a **Linux kernel**. An Ubuntu container does not contain a kernel. It brings Ubuntu's _user space_ (libraries, tools), and runs on whatever Linux kernel the host has. ([`uname -r`](/commands/uname) inside a container shows the **host's** kernel version.)
- On a **Mac or Windows**, Docker Desktop therefore runs a **hidden lightweight Linux VM**, and containers run inside it. (WSL 2 does the same on Windows. Lesson 8.5.)
- A container cannot run a kernel different from the host's, and cannot load its own kernel modules: any module would be loaded into the one shared kernel, which is why runtimes block it by default.

> **Try it** In the [playground](/playground), run `uname -r` and `cat /proc/version`. Both describe the **running kernel**. On a real Linux machine with Docker installed, compare `uname -r` on the host with `docker run --rm ubuntu uname -r`: they print the same version, because the container has no kernel of its own.

> **Common mistake** Thinking that changing the base image changes the kernel. Moving from an `ubuntu:22.04` image to `ubuntu:24.04` changes the libraries and tools inside the container, never the kernel. If an application needs a newer kernel feature, you must upgrade the **host**, or use a VM.

---

## 5. Side by side

|                        | Virtual machine                                               | Container                                                       |
| ---------------------- | ------------------------------------------------------------- | --------------------------------------------------------------- |
| Virtualizes            | **Hardware**                                                  | **Operating system**                                            |
| Kernel                 | **Own guest kernel**                                          | **Shares the host kernel**                                      |
| Contains               | Full OS, libraries, app                                       | App and its user-space libraries                                |
| Isolation              | **Strong** (hardware boundary, hypervisor)                    | **Weaker** (shared kernel, namespaces)                          |
| Start-up               | Seconds to minutes (full boot)                                | Milliseconds to seconds                                         |
| Size                   | Gigabytes                                                     | Megabytes                                                       |
| Density per host       | Tens                                                          | Hundreds to thousands                                           |
| Overhead               | Higher (guest OS, virtual devices)                            | Very low, near native                                           |
| Different OS from host | **Yes**                                                       | **No** (same kernel family, so Linux on Linux)                  |
| Resource limits        | Fixed virtual hardware                                        | cgroup limits, can be flexible                                  |
| Portability            | Image tied to hypervisor format                               | Image runs wherever a compatible runtime and kernel exist       |
| Typical use            | Isolated servers, multi-tenant clouds, legacy or different OS | Microservices, CI, packaging apps, scalable stateless workloads |
| Management             | libvirt, OpenStack, VMware, cloud APIs                        | Docker, Kubernetes, LXD                                         |

The density and size figures are typical ranges, not limits: they depend on the workload and the machine.

---

## 6. Security: the honest picture

- **VM isolation is stronger** because the boundary is virtual hardware, enforced by the CPU and a small hypervisor.
- **Container isolation depends on the shared kernel.** A kernel vulnerability, or a misconfiguration, can allow escape to the host. The classic misconfigurations:
  - `--privileged`, which gives the container all capabilities and access to host devices, and switches off most confinement.
  - Mounting the Docker socket (`/var/run/docker.sock`) into a container. Whoever can talk to that socket can start a privileged container, so it is equivalent to root on the host.
  - Running as root without user namespaces, so root inside is root outside.
- This is why **untrusted or multi-tenant** workloads (code from customers you do not control) are often run in VMs, or in containers **inside** VMs.
- **Hardening for containers:** run as a non-root user, rootless containers (the runtime itself runs as an ordinary user), user namespaces, drop capabilities, a seccomp profile, read-only root filesystem, keep the host kernel patched.

> **Common mistake** Saying "containers are insecure". The accurate statement is: the isolation boundary is weaker because the kernel is shared, and it can be hardened a long way. Interviewers want the trade-off, not a slogan.

**In-between technologies** give container ergonomics with VM-style isolation:

| Technology          | Idea                                                                                                        |
| ------------------- | ----------------------------------------------------------------------------------------------------------- |
| **Kata Containers** | Each container (or pod) runs in a very small VM with its own kernel                                         |
| **Firecracker**     | A minimal KVM-based "microVM" that boots in around a tenth of a second or so, used for serverless platforms |
| **gVisor**          | A user-space kernel that intercepts system calls, shrinking the exposed kernel surface                      |

---

## 7. They are not rivals: containers inside VMs

In practice, the two are layered. A cloud gives you a VM, and you run containers inside it. Kubernetes nodes are very often VMs. This combines the VM's strong boundary between tenants with the container's speed and density within one tenant.

```mermaid title="The usual layering in a cloud"
flowchart TD
  HW["Physical server"] --> HV["Hypervisor"]
  HV --> VM1["VM for customer A"]
  HV --> VM2["VM for customer B"]
  VM1 --> K1["Linux kernel A"]
  VM2 --> K2["Linux kernel B"]
  K1 --> CA["Containers of customer A"]
  K2 --> CB["Containers of customer B"]
```

Customers are separated by the hypervisor. One customer's own containers share that customer's kernel, which is acceptable because they trust each other.

---

## 8. Choosing between them

| Choose a **VM** when                                     | Choose a **container** when                                                  |
| -------------------------------------------------------- | ---------------------------------------------------------------------------- |
| You need a **different OS or kernel**                    | You run **Linux apps on a Linux host**                                       |
| You need **strong isolation** between untrusted tenants  | You value **fast start, density, small size**                                |
| You run **legacy** software that expects a whole machine | You build **microservices** and scalable stateless services                  |
| You need full-machine snapshots or live migration        | You want **identical environments** from laptop to production through images |
| You need kernel modules or kernel tuning                 | CI jobs, build environments, ephemeral workloads                             |

The same reasoning as a short decision path:

```mermaid title="VM or container?"
flowchart TD
  Q1{"Need a different OS or your own kernel?"} -->|yes| VM["Use a VM"]
  Q1 -->|no| Q2{"Running untrusted code from other tenants?"}
  Q2 -->|yes| ISO["VM, container inside a VM, or Kata"]
  Q2 -->|no| CT["Use a container"]
```

---

## 9. Common misconceptions

| What people say                                    | What is true                                                                                               |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| "A container is a lightweight VM."                 | It is a **process** with isolation. There is no guest OS or kernel.                                        |
| "An Ubuntu container runs the Ubuntu kernel."      | It uses the **host's** kernel. It only provides Ubuntu's user space.                                       |
| "Containers are as secure as VMs."                 | They share a kernel, so the isolation boundary is weaker.                                                  |
| "Containers boot faster because they are smaller." | Because they **do not boot** an OS at all. They start a process.                                           |
| "Docker is the same as a container."               | Docker is one tool and format. Containers are built from kernel features. Others: containerd, Podman, LXD. |
| "A container can run Windows apps on Linux."       | Not without a VM or compatibility layer. It needs the matching kernel.                                     |
| "Docker on Mac runs Linux natively."               | It runs a hidden Linux VM.                                                                                 |

---

## 10. Tell it like this

**Step 1. The one-sentence difference (15 seconds).**

> "A virtual machine virtualizes hardware and runs a full guest operating system with its own kernel, while a container virtualizes the operating system: it's an isolated process on the host's kernel."

**Step 2. How each works (35 seconds).**

> "A hypervisor like KVM gives a VM virtual hardware, and the guest boots its own kernel, so it can be a different OS entirely. A container has no guest kernel. It's a normal process wrapped in kernel features: namespaces to give it its own view of processes, network and filesystem, cgroups to limit CPU and memory, and security layers like seccomp and capabilities. Its image carries just the app and its user-space libraries."

**Step 3. The consequences (30 seconds).**

> "That makes containers start in milliseconds, use megabytes, and pack hundreds to a host, while VMs take longer to boot, use gigabytes, and run fewer. In exchange, VMs have stronger isolation, because the boundary is hardware, whereas containers share the host kernel, so a kernel bug could affect all of them."

**Step 4. The judgement and the hook (20 seconds).**

> "So I'd use containers for packaging and scaling Linux workloads, and VMs where I need strong isolation or a different OS. In practice they combine: cloud providers give you VMs, and you run containers inside them."

_Why it works:_ the last sentence plants Q15, "when you launch a cloud instance, is it a VM or a container?"

Total: about 100 seconds.

---

## 11. Self-test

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

There is no operating system to boot. The runtime sets up namespaces and a cgroup and starts a process on the kernel that is already running.
</details>

<details>
<summary>4. Which is more secure for untrusted tenants, and why?</summary>

A VM. The boundary is hardware and a small hypervisor. Containers share the large host kernel, so one kernel bug can expose every container on the host.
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

<details>
<summary>9. An application in a container needs a kernel feature the host does not have. Will switching the base image from ubuntu:22.04 to ubuntu:24.04 fix it?</summary>

No. The image changes only user space (libraries and tools). The kernel is always the host's, so you must upgrade the host kernel, or run the application in a VM with a suitable kernel.
</details>

<details>
<summary>10. On the host, <code>ps</code> shows a container's nginx process as PID 4210, but inside the container it is PID 1. How can both be true?</summary>

The container has its own PID namespace. The kernel gives the process one number in the host's namespace and another in the container's, where it is the first process and so gets PID 1. It is one process seen through two namespaces.
</details>

<details>
<summary>11. A container with a 512 MB memory limit is killed while the host still has gigabytes free. What happened?</summary>

The container's cgroup reached its memory limit, so the OOM killer ended a process inside that cgroup. The limit applies to the group, regardless of how much memory the host has left.
</details>

---

## 12. One-paragraph summary

A virtual machine uses a hypervisor to virtualize hardware and runs a complete guest OS with its own kernel, giving strong isolation and the ability to run any operating system, at the cost of gigabytes, slower boots and lower density. A container is an isolated process on the host's kernel, built from namespaces, cgroups and security features, which starts in milliseconds and uses megabytes, but shares the host kernel, so isolation is weaker and it must match the host's kernel family. They are complementary, and clouds commonly run containers inside VMs.

**Next:** `interview-prep.md` and `cheatsheet.md`, then Lesson 8.2 (cloud instances).
