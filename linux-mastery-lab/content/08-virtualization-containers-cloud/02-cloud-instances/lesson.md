# Lesson 8.2: Cloud Instances: VM or Container?

> **Interview question (Q15):** "When you launch an instance in a cloud, are you launching a virtual machine or a container?"
> **Priority:** High. **Reading time:** about 20 minutes.
> **Builds on:** Lesson 8.1 (containers vs VMs). This is the natural follow-up, so keep both fresh.

## What you will be able to do after this lesson

- Answer in one sentence, then add the nuances that show depth.
- Explain _why_ clouds use VMs for instances (tenant isolation).
- Describe bare metal, and managed container services (ECS, EKS, Fargate, Lambda) correctly.
- Know the word "instance" has more than one meaning, including in LXD.

---

## 1. Start with the answer

> **Key idea** **A virtual machine.** In the main compute services of the big clouds (AWS EC2, Google Compute Engine, Azure Virtual Machines, OpenStack Nova), an **instance** is a virtual machine running on the provider's hypervisor.

First, the words. A **cloud** here means a company (or your own data centre) that rents out computing on demand: you ask through a website or an API, and a few seconds later a machine exists. Renting whole machines this way is called **IaaS**, _infrastructure as a service_. An **instance** is the cloud industry's word for a VM you have launched from an image.

Why a VM and not a container? The provider runs **strangers'** workloads side by side on the same physical servers. Each customer is a **tenant**, and tenants do not trust each other. So the provider needs the strong, hardware-enforced isolation that a VM gives. Letting different customers share one kernel, as containers would, is a much riskier boundary.

![What you actually get when you launch an instance](diagrams/what-you-get.png)

---

## 2. What really happens when you launch one

Follow one launch from the click to your first SSH login:

1. You choose an **image** (an AMI on AWS, or an Ubuntu cloud image), an **instance type** (how many virtual CPUs, or _vCPUs_, and how much RAM), storage, a network and a **key pair** (the SSH key you will log in with).
2. The cloud's **control plane** (the provider's management software) picks a **physical host** with spare capacity.
3. The host's **hypervisor** creates a VM with the virtual CPUs, memory, disk and network you chose. At the largest clouds this is KVM-based (AWS says its Nitro hypervisor is based on core KVM technology, and Google Compute Engine uses KVM) or Hyper-V on Azure.
4. The VM's disk is made from the image. The VM **boots its own kernel**, like a normal computer.
5. On first boot, an initialisation agent, **cloud-init** on Ubuntu images, reads **metadata** (facts about this instance, such as its ID, hostname and your SSH key) and **user data** (a script or configuration you supplied) from the cloud, and configures the instance: hostname, your SSH key, networking, and any scripts. ([Lesson 8.3](../03-cloud-init-and-images/lesson.md).)
6. You connect with [`ssh`](/commands/ssh). You have a full machine with root access to a Linux kernel that is **yours**.

```mermaid title="Launching an instance, step by step"
sequenceDiagram
  participant You
  participant CP as Cloud
  participant Host as Physical host
  participant VM as Your new VM
  You->>CP: Launch (image, type, network, key)
  CP->>Host: Place the VM on a host with room
  Host->>VM: Hypervisor creates virtual hardware
  VM->>VM: Boots its own kernel, then systemd
  VM->>CP: cloud-init asks for metadata and user data
  CP-->>VM: Hostname, SSH key, your script
  You->>VM: ssh in
```

### Evidence that it is a VM

You can check from the inside. Each clue follows from "it has its own kernel and virtual hardware":

| Clue                | Command (on the instance)           | Why it proves the point                                                                             |
| ------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------- |
| Its own kernel      | [`uname -r`](/commands/uname)       | You can upgrade and reboot this kernel without touching anyone else                                 |
| A normal boot       | `ps -p 1 -o comm=` prints `systemd` | Something booted and started an init system; an application container usually has your app as PID 1 |
| Virtual hardware    | `systemd-detect-virt --vm`          | Prints the hypervisor it detects (such as `kvm` or `microsoft`), or `none` on physical hardware     |
| A hypervisor line   | [`lscpu`](/commands/lscpu)          | Often shows `Hypervisor vendor:`                                                                    |
| The platform's name | `cat /sys/class/dmi/id/sys_vendor`  | Names the maker of the (virtual) machine; `dmidecode`, run as root, shows more                      |
| Kernel modules      | `sudo modprobe <module>`            | You may load modules into your own kernel; a container may not                                      |

> **Try it** In the [playground](/playground), run `uname -r` and `ps -p 1 -o comm=`. The first prints the kernel the machine booted; the second prints `systemd`, the first process that kernel started. That pair is what a booted machine looks like from the inside. The virtualization checks (`systemd-detect-virt`, `dmidecode`) are not modelled there; try them on a real cloud instance.

---

## 3. The nuances that make the answer complete

"A VM" is right, but the word _instance_ is used for other things too. Knowing the exceptions is what makes the answer sound experienced:

| Case                                                                                 | What it is                                               | Notes                                                                                                                                         |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| **Standard instance** (EC2, GCE, Azure VM, OpenStack Nova)                           | **A VM**                                                 | The default and what the question means                                                                                                       |
| **Bare-metal instance** (for example EC2 `.metal`)                                   | **A whole physical server**, no hypervisor layer for you | For workloads needing direct hardware access or their own hypervisor. Still called an instance                                                |
| **Managed containers on VMs you control** (ECS or EKS on EC2, GKE nodes)             | **Containers running inside VMs**                        | The nodes are VM instances. Your containers are on top                                                                                        |
| **Serverless containers** (AWS Fargate, Google Cloud Run, Azure Container Instances) | **Containers, but with the VM hidden**                   | The provider wraps them in isolation. Fargate and Lambda use **Firecracker microVMs**, so each task or function still gets VM-grade isolation |
| **LXD instances** (Canonical)                                                        | **Either a system container or a VM**                    | In LXD, "instance" is the word for both. `lxc launch <image> <name> --vm` creates a VM, without `--vm` a container                            |

Two words in that table need defining:

- **Serverless** means you hand the provider a function or a container and never see or manage the machine it runs on. There are still servers; they are the provider's problem.
- A **microVM** is a deliberately tiny VM: very few virtual devices, a small kernel, and a boot measured in fractions of a second. **Firecracker** is AWS's open-source program for running them on KVM.

So the full, accurate answer is: **a VM by default, sometimes bare metal, and containers are sold as a separate service, typically running on top of VMs or microVMs.**

```mermaid title="What you get, by product"
flowchart TD
  L["Launch something in a cloud"] --> I["Standard instance"]
  L --> B["Bare-metal instance"]
  L --> C["Container service"]
  I --> VM["A VM on the provider's hypervisor"]
  B --> PS["A whole physical server"]
  C --> N["Containers inside VMs you manage"]
  C --> F["Containers or functions in hidden microVMs"]
```

---

## 4. Why not just give everyone a container?

| Reason                             | Detail                                                                                                  |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------- |
| **Isolation between tenants**      | Customers who do not trust each other should not share a kernel. A kernel flaw would expose all of them |
| **Customers want a whole machine** | Their own kernel, kernel modules, any Linux version or Windows, custom networking, root access          |
| **Resource guarantees**            | A VM's CPU and memory are fixed and billable                                                            |
| **Live migration and snapshots**   | Natural for VMs                                                                                         |
| **Compatibility**                  | Customers bring images of existing servers                                                              |

Containers are layered **on top**: you rent VMs for the strong boundary and run your own containers inside for speed and density.

> **Common mistake** Answering "a VM" and stopping. The interviewer also wants the **reason** (tenant isolation) and one or two nuances (bare metal, container services on top of VMs). One sentence of each is enough.

---

## 5. Related vocabulary

| Term                           | Meaning                                                                                                                       |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| **Instance**                   | A running VM (or in some products, a container or bare-metal host)                                                            |
| **Image** (AMI)                | The template disk a VM boots from. AMI stands for Amazon Machine Image                                                        |
| **Instance type**              | Size and shape: vCPUs, RAM, network, storage                                                                                  |
| **Hypervisor**                 | The software that creates and runs VMs                                                                                        |
| **Nitro**                      | AWS's system of dedicated hardware cards plus a lightweight KVM-based hypervisor, so most work is offloaded from the host CPU |
| **Region / availability zone** | Geographic location / isolated data centre within it                                                                          |
| **Cloud-init**                 | Ubuntu's first-boot configuration tool for cloud instances                                                                    |
| **Tenant**                     | One customer (or team) sharing the provider's hardware with others                                                            |

---

## 6. Common misconceptions

| What people say                               | What is true                                             |
| --------------------------------------------- | -------------------------------------------------------- |
| "Cloud instances are containers."             | Standard instances are VMs.                              |
| "Instance and VM are different things."       | In IaaS, an instance **is** a VM.                        |
| "Serverless means no servers or VMs."         | There are still servers, and often microVMs underneath.  |
| "Fargate is containers, so no VM isolation."  | Fargate tasks run in Firecracker microVMs.               |
| "Bare metal is not an instance."              | It is an instance type with no hypervisor layer for you. |
| "My cloud instance shares the host's kernel." | It has its own kernel.                                   |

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

<details>
<summary>7. Customer A and customer B have instances on the same physical server. A kernel bug is exploited inside A's instance. Why is B much safer than if they were containers on one host?</summary>

Each instance runs its own guest kernel, so the bug is in A's kernel only. To reach B, the attacker must also escape the hypervisor, a much smaller and harder target. With containers, both would share one kernel, and that single bug could expose both.
</details>

<details>
<summary>8. Your team runs its services on EKS. Someone asks, "So you use containers, not VMs?" What is the accurate reply?</summary>

Both. The services are containers, and they run inside VM instances (the Kubernetes worker nodes). The VMs give isolation from other customers; the containers give speed and density inside your own machines.
</details>

<details>
<summary>9. Name two things you can do on a standard instance that you cannot do from inside an ordinary container.</summary>

Any two of: choose and upgrade your own kernel, load kernel modules, change kernel-wide settings, run a different operating system such as Windows, or reboot the whole machine. All of them follow from having your own kernel.
</details>

---

## 9. One-paragraph summary

A cloud instance is a virtual machine. The provider runs it on a hypervisor (KVM-based on AWS and Google, Hyper-V on Azure), so that tenants sharing a server are separated by hardware-enforced isolation and each customer gets a whole machine with its own kernel. Bare-metal instances remove the hypervisor layer. Containers are a separate service, normally running inside VMs, and even serverless container platforms such as Fargate and Lambda use microVMs. In LXD, an instance can be a container or a VM.

**Next:** `interview-prep.md` and `cheatsheet.md`, then Lesson 8.3 (cloud-init and images).
