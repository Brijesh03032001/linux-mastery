# Interview Prep: Cloud Instances (Q15)

## The question, word for word

> "When you launch an instance in a cloud, are you launching a virtual machine or a container?"

**Type:** short, direct, a follow-up to Q14. Give the answer in the first sentence. Then explain why, then show the nuances.

**What the interviewer is listening for:** "a virtual machine", the reason (tenant isolation), and awareness of bare metal and managed container services.

---

## The 30-second answer

> "A virtual machine. In IaaS clouds like EC2, Google Compute Engine or Azure, an instance is a VM running on the provider's hypervisor. They use VMs because many customers share the same physical hardware, and a hardware-enforced boundary is stronger than sharing a kernel. Containers are a separate service, typically running inside VMs, and even serverless platforms like Fargate use microVMs underneath."

---

## The narrated answer (about 60 seconds)

| Beat           | Say                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Delivery                                                                    |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------- |
| **1. Answer**  | "A virtual machine. In IaaS clouds like EC2, Google Compute Engine, Azure or OpenStack, an instance is a VM running on the provider's hypervisor, which is KVM-based on AWS and Google, and Hyper-V on Azure."                                                                                                                                                                                                                                         | Immediate. No preamble.                                                     |
| **2. Why**     | "The reason is isolation. The provider runs many customers' workloads on the same physical servers, so it uses VMs, where the boundary is enforced by hardware and a small hypervisor, rather than letting different customers share one kernel the way containers do. And customers expect a whole machine: their own kernel, root access, and a normal boot."                                                                                        | Shows you understand the previous question.                                 |
| **3. Nuances** | "There are some variations. There are bare-metal instances with no hypervisor layer. Container services are a separate product: on ECS or EKS your containers run inside VM instances you manage, and with serverless services like Fargate or Lambda the provider hides the VM, and in AWS's case uses Firecracker microVMs, so you still get VM-level isolation. And in LXD, Canonical's tool, 'instance' can be either a system container or a VM." | Mention LXD only if you are interviewing at Canonical, or if it is natural. |

---

## Follow-up questions and answers

**Q. Why not use containers for instances?**
Different customers would share a kernel, a weaker boundary. Customers also want a whole machine with their own kernel and root. Containers run on top, inside VMs.

**Q. What is a bare-metal instance and why use one?**
A whole physical server with no hypervisor for you. It is used for workloads needing direct hardware access, licensing tied to physical cores, maximum performance, or running your own hypervisor.

**Q. What is the hypervisor on AWS?**
Nitro, a lightweight hypervisor based on core KVM technology, with dedicated hardware cards that offload networking, storage and management from the host CPU.

**Q. What is Firecracker?**
An open-source minimal KVM-based microVM monitor from AWS. It starts a microVM in a fraction of a second and is used for Lambda and Fargate to give containers and functions VM-grade isolation.

**Q. How can you tell from inside that you are on a VM?**
It has its own kernel, boots like a computer, and `systemd-detect-virt`, `lscpu` or `dmidecode` show a hypervisor. `/sys/class/dmi/id/` often names the platform.

**Q. What happens at first boot of an instance?**
The VM boots from the image, then cloud-init reads metadata and user data from the cloud and configures hostname, SSH keys, networking and scripts.

**Q. What is the difference between IaaS, PaaS and serverless?**
IaaS gives you machines (instances). PaaS gives you a platform for your code. Serverless runs your functions or containers on demand without you managing servers.

**Q. What is an AMI?**
An Amazon Machine Image: the template (disk snapshot plus launch settings) a VM boots from. Ubuntu publishes official AMIs.

**Q. Can you run containers on a cloud instance?**
Yes. Install Docker or containerd, or use Kubernetes. The instance's own kernel runs them.

**Q. Do two instances on one host share a kernel?**
No. Each has its own guest kernel. They share the physical hardware through the hypervisor.

---

## Traps to avoid

| Trap                          | Say this instead                                   |
| ----------------------------- | -------------------------------------------------- |
| "A container."                | "A VM. Containers are a different service on top." |
| Answering "VM" with no reason | Add the isolation reason                           |
| "Serverless means no VMs."    | "The provider hides them. Often microVMs."         |
| Forgetting bare metal         | One short mention                                  |

## If you blank out

> "A virtual machine, running on the provider's hypervisor, because the provider needs strong isolation between customers."

## Delivery notes

- It is a short question. A tight 30 to 60 seconds is better than a lecture.
- Connect it to your Q14 answer: "as I said, clouds give you VMs, and you run containers on top."
