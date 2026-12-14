# Interview Prep: Containers vs Virtual Machines (Q14)

## The question, word for word

> "What is the difference between a container and a virtual machine?"

**Type:** "A vs B". Shape: one-sentence difference (kernel), how each works, consequences, judgement. Plant the hook for Q15 at the end.

**What the interviewer is listening for:** "shares the host kernel" vs "own kernel", namespaces and cgroups, isolation vs density trade-off, and that you know containers are processes.

---

## The 30-second answer

> "A virtual machine virtualizes the hardware and runs a full guest operating system with its own kernel. A container virtualizes the operating system: it's an isolated process on the host's kernel, using namespaces for isolation and cgroups for resource limits. So containers start in milliseconds and are small and dense, while VMs are heavier but give stronger isolation, since the boundary is hardware rather than a shared kernel."

---

## The narrated answer (about 100 seconds)

| Beat                      | Say                                                                                                                                                                                                                                                                                                                                                                                                                                         | Delivery                                               |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| **1. One sentence**       | "A virtual machine virtualizes hardware and runs a full guest operating system with its own kernel, while a container virtualizes the operating system: it's an isolated process on the host's kernel."                                                                                                                                                                                                                                     | Stress "its own kernel" and "host's kernel".           |
| **2. How each works**     | "A hypervisor like KVM gives a VM virtual hardware, and the guest boots its own kernel, so it can be a different OS entirely. A container has no guest kernel. It's a normal process wrapped in kernel features: namespaces to give it its own view of processes, network and filesystem, cgroups to limit CPU and memory, and security layers like seccomp and capabilities. Its image carries just the app and its user-space libraries." | Name the three: namespaces, cgroups, security layers.  |
| **3. Consequences**       | "That makes containers start in milliseconds, use megabytes, and pack hundreds to a host, while VMs take longer to boot, use gigabytes, and run fewer. In exchange, VMs have stronger isolation, because the boundary is hardware, whereas containers share the host kernel, so a kernel bug could affect all of them."                                                                                                                     | A balanced "in exchange".                              |
| **4. Judgement and hook** | "So I'd use containers for packaging and scaling Linux workloads, and VMs where I need strong isolation or a different OS. In practice they combine: cloud providers give you VMs, and you run containers inside them."                                                                                                                                                                                                                     | The last sentence is the hook for Q15. Say it clearly. |

---

## Follow-up questions and answers

**Q. What is a namespace?**
A kernel feature that gives a process its own isolated view of a global resource. Types include `pid`, `net`, `mnt`, `uts`, `ipc`, `user`, `cgroup` and `time`. In a PID namespace, the container's first process sees itself as PID 1.

**Q. What is a cgroup?**
A kernel feature that groups processes and limits and accounts their resources: CPU, memory, I/O, process count. When a container exceeds its memory limit, the OOM killer ends a process inside it, even if the host has free memory.

**Q. What is a container image?**
A stack of read-only filesystem layers plus metadata. Containers add a thin writable layer. Layers are shared between images, so pulls and storage are efficient.

**Q. What is the difference between an image and a container?**
An image is the template. A container is a running instance of it.

**Q. Does a container have its own kernel?**
No. It uses the host's kernel. `uname -r` inside a container shows the host's version.

**Q. Can you run a Windows container on a Linux host?**
Not on the Linux kernel. Windows containers need a Windows kernel. Linux containers on Windows or macOS run inside a Linux VM.

**Q. How does Docker Desktop work on a Mac?**
It runs a lightweight Linux VM and starts the containers inside that VM.

**Q. Why are containers considered less secure?**
They share the host kernel, so a kernel vulnerability or a misconfiguration (privileged mode, the Docker socket mounted in, running as root) can lead to host compromise.

**Q. How do you harden containers?**
Non-root user, rootless runtime, user namespaces, drop capabilities, seccomp and AppArmor profiles, read-only root filesystem, minimal images, and a patched host kernel.

**Q. What are Kata Containers and Firecracker?**
Kata runs each container or pod in a small VM with its own kernel. Firecracker is a minimal KVM-based microVM used for serverless platforms. Both give container ergonomics with VM-style isolation.

**Q. What is a hypervisor, and what is KVM?**
Software that creates and runs VMs. KVM is a Linux kernel module that uses CPU virtualization extensions to turn Linux into a hypervisor. QEMU emulates the devices.

**Q. What is LXD?**
Canonical's manager for system containers and virtual machines. A system container runs a whole OS userland with its own init, behaving like a lightweight machine.

**Q. When would you choose a VM over a container?**
Different OS or kernel, strong tenant isolation, legacy software expecting a full machine, kernel module needs, or live migration.

**Q. Why is a container "just a process"?**
`ps` on the host shows the container's processes like any others. The isolation is applied by the kernel to those processes through namespaces and cgroups.

**Q. What is the difference between Docker and Kubernetes?**
Docker packages and runs containers on one machine. Kubernetes orchestrates containers across many machines: scheduling, scaling, networking, self-healing.

---

## Traps to avoid

| Trap                                          | Say this instead                                                         |
| --------------------------------------------- | ------------------------------------------------------------------------ |
| "A container is a small VM."                  | "A container is an isolated process. There is no guest OS."              |
| "Containers are less secure, full stop."      | "Weaker isolation because of the shared kernel, and it can be hardened." |
| "An Ubuntu container uses the Ubuntu kernel." | "It uses the host kernel and ships Ubuntu's user space."                 |
| Listing differences with no structure         | Lead with the kernel, then isolation, then speed and size                |
| Treating them as exclusive                    | Mention that containers commonly run inside VMs                          |

## If you blank out

> "A VM has its own kernel on virtual hardware. A container shares the host kernel and is just an isolated process, so it's lighter and faster but less isolated."

## Delivery notes

- The kernel is the key idea. Say it early and repeat it.
- The hook ("clouds give you VMs, you run containers in them") invites Q15. Have its answer ready.
