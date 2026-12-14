# Cheat Sheet: Cloud Instances (Q15)

## The answer in one line

**A virtual machine, on the provider's hypervisor. VMs give hardware-enforced isolation between tenants. Containers are a separate service, normally on top of VMs.**

![What you get](diagrams/what-you-get.png)

## Cases

| Case                                          | What it is                                                                               |
| --------------------------------------------- | ---------------------------------------------------------------------------------------- |
| EC2, Compute Engine, Azure VM, OpenStack Nova | **VM** (default)                                                                         |
| EC2 `.metal`                                  | Whole physical server, no hypervisor layer for you                                       |
| ECS/EKS/GKE on instances                      | Containers **inside** VMs you manage                                                     |
| Fargate, Lambda, Cloud Run                    | Containers/functions with the VM hidden. Fargate and Lambda use **Firecracker** microVMs |
| LXD "instance"                                | System container **or** VM (`--vm`)                                                      |

## Hypervisors

| Cloud                 | Hypervisor                                |
| --------------------- | ----------------------------------------- |
| AWS                   | **Nitro** (KVM-based, plus offload cards) |
| Google Compute Engine | **KVM**                                   |
| Azure                 | **Hyper-V**                               |
| OpenStack             | Typically **KVM**                         |

## Why VMs

Tenant isolation (hardware boundary), whole machine with own kernel and root, resource guarantees, snapshots and migration, compatibility with existing images.

## Launch sequence

Pick image + instance type + network + key → control plane picks a host → hypervisor creates VM → boots its own kernel → **cloud-init** applies metadata and user data → SSH in.

## Proof it is a VM (run on the instance)

| Command                            | Shows                                           |
| ---------------------------------- | ----------------------------------------------- |
| [`uname -r`](/commands/uname)      | Its own kernel                                  |
| `ps -p 1 -o comm=`                 | `systemd`: it booted                            |
| `systemd-detect-virt --vm`         | Hypervisor name, or `none` on physical hardware |
| [`lscpu`](/commands/lscpu)         | `Hypervisor vendor:` line                       |
| `cat /sys/class/dmi/id/sys_vendor` | Platform maker (`sudo dmidecode` for more)      |
| `sudo modprobe <module>`           | You may load kernel modules                     |

## Vocabulary

| Term          | Meaning                               |
| ------------- | ------------------------------------- |
| Instance      | A launched VM                         |
| Image (AMI)   | Template disk it boots from           |
| Instance type | vCPUs, RAM, network, storage          |
| Tenant        | One customer sharing the hardware     |
| Region / AZ   | Location / isolated data centre in it |
| Serverless    | You never manage the machine          |
| microVM       | Tiny, fast-booting VM (Firecracker)   |
| cloud-init    | First-boot configuration agent        |

## Two-beat narration

1. **VM**, on the provider's hypervisor
2. Why (isolation), then nuances (bare metal, container services, Firecracker, LXD)

## Do not say

- "A container."
- "Serverless has no VMs."
