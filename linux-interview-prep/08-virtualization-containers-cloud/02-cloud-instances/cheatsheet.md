# Cheat Sheet: Cloud Instances (Q15)

## The answer in one line
**A virtual machine, on the provider's hypervisor. VMs give hardware-enforced isolation between tenants. Containers are a separate service, normally on top of VMs.**

![What you get](diagrams/what-you-get.png)

## Cases

| Case | What it is |
|---|---|
| EC2, Compute Engine, Azure VM, OpenStack Nova | **VM** (default) |
| EC2 `.metal` | Whole server, no hypervisor layer for you |
| ECS/EKS/GKE on instances | Containers **inside** VMs you manage |
| Fargate, Lambda, Cloud Run | Containers/functions with the VM hidden. Fargate and Lambda use **Firecracker** microVMs |
| LXD "instance" | System container **or** VM |

## Hypervisors
AWS **Nitro** (KVM-based) · Google Compute Engine **KVM** · Azure **Hyper-V** · OpenStack typically **KVM**.

## Why VMs
Tenant isolation (hardware boundary), whole machine with own kernel and root, resource guarantees, snapshots and migration, compatibility with existing images.

## Launch sequence
Pick image + instance type + network + key → control plane picks a host → hypervisor creates VM → boots its own kernel → **cloud-init** applies metadata and user data → SSH in.

## Proof it is a VM
Own kernel (`uname -r`), `systemd` PID 1, `systemd-detect-virt`, `lscpu` hypervisor line, `dmidecode`, can load kernel modules.

## Vocabulary
Instance · image (AMI) · instance type · hypervisor · region · availability zone · cloud-init.

## Two-beat narration
1. **VM**, on the provider's hypervisor
2. Why (isolation), then nuances (bare metal, container services, Firecracker, LXD)

## Do not say
- "A container."
- "Serverless has no VMs."
