# Lesson 8.2: Cloud Instances: VM or Container?

> **Interview question (Q15):** "When you launch an instance in a cloud, are you launching a virtual machine or a container?"
> **Priority:** High. **Reading time:** about 20 minutes.
> **Builds on:** Lesson 8.1 (containers vs VMs). This is the natural follow-up, so keep both fresh.

## What you will be able to do after this lesson

- Answer in one sentence, then add the nuances that show depth.
- Explain *why* clouds use VMs for instances (tenant isolation).
- Describe bare metal, and managed container services (ECS, EKS, Fargate, Lambda) correctly.
- Know the word "instance" has more than one meaning, including in LXD.

---

## 1. Start with the answer

> **A virtual machine.** In the main compute services of the big clouds (AWS EC2, Google Compute Engine, Azure Virtual Machines, OpenStack Nova), an **instance** is a virtual machine running on the provider's hypervisor.

"Instance" is simply the cloud industry's word for a VM you have launched from an image.

A one-line reason: **the provider is running strangers' workloads side by side on the same physical servers, so it needs the strong, hardware-enforced isolation that a VM gives. Sharing one kernel between different customers is a much riskier boundary.**

![What you actually get when you launch an instance](diagrams/what-you-get.png)

---

## 2. What really happens when you launch one

1. You choose an **image** (an AMI on AWS, or Ubuntu cloud image), an **instance type** (vCPUs and RAM), storage, a network and a key pair.
2. The cloud's control plane picks a **physical host** with spare capacity.
3. The host's **hypervisor** creates a VM with the virtual CPUs, memory, disk and network you chose. At the largest clouds this is KVM-based (AWS says its Nitro hypervisor is based on core KVM technology, and Google Compute Engine uses KVM) or Hyper-V on Azure.
4. The VM's disk is made from the image. The VM **boots its own kernel**, like a normal computer.
5. On first boot, an initialisation agent, **cloud-init** on Ubuntu images, reads **metadata** and **user data** from the cloud and configures the instance: hostname, your SSH key, networking, and any scripts. (Lesson 8.3.)
6. You connect by SSH. You have a full machine with root access to a Linux kernel that is **yours**.

Evidence that it is a VM: it has its own kernel (`uname -r`), runs `systemd` as PID 1, boots through a bootloader, shows virtual hardware (`lscpu` often reports the hypervisor, `dmidecode` shows the platform), and you can load kernel modules.

---

## 3. The nuances that make the answer complete

| Case | What it is | Notes |
|---|---|---|
| **Standard instance** (EC2, GCE, Azure VM, OpenStack Nova) | **A VM** | The default and what the question means |
| **Bare-metal instance** (for example EC2 `.metal`) | **A whole physical server**, no hypervisor layer for you | For workloads needing direct hardware access or their own hypervisor. Still called an instance |
| **Managed containers on VMs you control** (ECS or EKS on EC2, GKE nodes) | **Containers running inside VMs** | The nodes are VM instances. Your containers are on top |
| **Serverless containers** (AWS Fargate, Google Cloud Run, Azure Container Instances) | **Containers, but with the VM hidden** | The provider wraps them in isolation. Fargate and Lambda use **Firecracker microVMs**, so each task or function still gets VM-grade isolation |
| **LXD instances** (Canonical) | **Either a system container or a VM** | In LXD, "instance" is the word for both. `lxc launch image --vm` creates a VM, without `--vm` a container |

So the full, accurate answer is: **a VM by default, sometimes bare metal, and containers are sold as a separate service, typically running on top of VMs or microVMs.**

---

## 4. Why not just give everyone a container?

| Reason | Detail |
|---|---|
| **Isolation between tenants** | Customers who do not trust each other should not share a kernel. A kernel flaw would expose all of them |
| **Customers want a whole machine** | Their own kernel, kernel modules, any Linux version or Windows, custom networking, root access |
| **Resource guarantees** | A VM's CPU and memory are fixed and billable |
| **Live migration and snapshots** | Natural for VMs |
| **Compatibility** | Customers bring images of existing servers |

Containers are layered **on top**: you rent VMs for the strong boundary and run your own containers inside for speed and density.

---

## 5. Related vocabulary

| Term | Meaning |
|---|---|
| **Instance** | A running VM (or in some products, a container or bare-metal host) |
| **Image** (AMI) | The template disk a VM boots from |
| **Instance type** | Size and shape: vCPUs, RAM, network, storage |
| **Hypervisor** | The software that creates and runs VMs |
| **Nitro** | AWS's system of dedicated hardware cards plus a lightweight KVM-based hypervisor, so most work is offloaded from the host CPU |
| **Region / availability zone** | Geographic location / isolated data centre within it |
| **Cloud-init** | Ubuntu's first-boot configuration tool for cloud instances |

---

## 6. Common misconceptions

| What people say | What is true |
|---|---|
| "Cloud instances are containers." | Standard instances are VMs. |
| "Instance and VM are different things." | In IaaS, an instance **is** a VM. |
| "Serverless means no servers or VMs." | There are still servers, and often microVMs underneath. |
| "Fargate is containers, so no VM isolation." | Fargate tasks run in Firecracker microVMs. |
| "Bare metal is not an instance." | It is an instance type with no hypervisor layer for you. |
| "My cloud instance shares the host's kernel." | It has its own kernel. |

---

## 7. Tell it like this

**Step 1. The answer (10 seconds).**
> "A virtual machine. In IaaS clouds like EC2, Google Compute Engine, Azure, or OpenStack, an instance is a VM running on the provider's hypervisor, which is KVM-based on AWS and Google, and Hyper-V on Azure."

**Step 2. Why (20 seconds).**
> "The reason is isolation. The provider runs many customers' workloads on the same physical servers, so it uses VMs, where the boundary is enforced by hardware and a small hypervisor, rather than letting different customers share one kernel the way containers do. And customers expect a whole machine: their own kernel, root access, and a normal boot."

**Step 3. The nuances (30 seconds).**
> "There are some variations. There are bare-metal instances with no hypervisor layer. Container services are a separate product: on ECS or EKS your containers run inside VM instances you manage, and with serverless services like Fargate or Lambda the provider hides the VM, and in AWS's case uses Firecracker microVMs, so you still get VM-level isolation. And in LXD, Canonical's tool, 'instance' can be either a system container or a VM."

Total: about 60 seconds. This is a short question, so do not pad it.

---

## 8. Self-test

<details>
<summary>1. In one sentence, what is a cloud instance?</summary>

A virtual machine running on the provider's hypervisor, created from an image.
</details>

<details>
<summary>2. Why do clouds use VMs for customer instances?</summary>

Hardware-enforced isolation between tenants who share physical servers, and customers expect a whole machine with their own kernel.
</details>

<details>
<summary>3. What is a bare-metal instance?</summary>

A whole physical server rented as an instance, with no hypervisor layer for the customer.
</details>

<details>
<summary>4. What does Fargate use under the hood?</summary>

Firecracker microVMs, giving each task VM-level isolation.
</details>

<details>
<summary>5. How do you know from inside an instance that it is a VM?</summary>

It boots its own kernel and `systemd` as PID 1, and tools such as `lscpu`, `systemd-detect-virt` or `dmidecode` show virtualized hardware.
</details>

<details>
<summary>6. What does "instance" mean in LXD?</summary>

Either a system container or a VM.
</details>

---

## 9. One-paragraph summary

A cloud instance is a virtual machine. The provider runs it on a hypervisor (KVM-based on AWS and Google, Hyper-V on Azure), so that tenants sharing a server are separated by hardware-enforced isolation and each customer gets a whole machine with its own kernel. Bare-metal instances remove the hypervisor layer. Containers are a separate service, normally running inside VMs, and even serverless container platforms such as Fargate and Lambda use microVMs. In LXD, an instance can be a container or a VM.

**Next:** `interview-prep.md` and `cheatsheet.md`, then Lesson 8.3 (cloud-init and images).
