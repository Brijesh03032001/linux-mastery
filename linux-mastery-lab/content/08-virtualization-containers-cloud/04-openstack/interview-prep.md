# Interview Prep: OpenStack (Q19)

## The question, word for word

> "Have you ever worked with OpenStack?"

**Type:** experience probe. The interviewer works for Canonical, a company that supports OpenStack, so they will notice a bluff quickly. Answer **truthfully** and show real understanding.

---

## Answer A: if you have used it (fill in only true details)

> "Yes. I [launched instances through Horizon and the CLI / deployed a small test cloud / used it at work]. I worked with Nova for compute, Neutron for networking, and Glance for images. [One real detail: for example, how security groups and floating IPs gave access to an instance, or a deployment problem you solved.]"

## Answer B: if you have not used it, but you understand it

> "Not hands-on, but I understand it conceptually. It's an open-source IaaS platform you run on your own hardware to provide self-service VMs, networking and storage. Nova handles compute, usually with KVM, Neutron the networking, Cinder block storage, Glance images and Keystone identity, with Horizon as the dashboard. I've used public cloud instances such as [what you have used], which work the same way from the user's side, and I'd be keen to try a small deployment, for example with Canonical's tooling."

## Answer C: if you have only used public clouds

> "Not OpenStack specifically, but I've used [AWS EC2 or similar]. The concepts map directly: images, flavors or instance types, security groups, floating or elastic IPs, volumes and key pairs, so I'd expect the learning curve to be about the architecture and operations rather than the ideas."

Aim for **30 to 45 seconds**. Add more only if the interviewer follows up.

---

## Follow-up questions and answers

**Q. What is OpenStack in one sentence?**
An open-source IaaS cloud platform that turns your own hardware into a self-service cloud for VMs, networking and storage.

**Q. What do Nova, Neutron, Cinder, Glance, Keystone and Swift do?**
Nova: compute (creates VMs). Neutron: networking. Cinder: block storage volumes. Glance: bootable images. Keystone: identity, tokens and service catalogue. Swift: object storage.

**Q. What happens when you launch an instance?**
You authenticate with Keystone and call the Nova API. Nova validates the token, the scheduler with Placement picks a host, nova-compute fetches the image from Glance, gets a port from Neutron, optionally attaches a Cinder volume, and libvirt/KVM creates and boots the VM. cloud-init configures it on first boot.

**Q. Which hypervisor is typical?**
KVM with libvirt, particularly on Ubuntu.

**Q. How do the services communicate?**
REST APIs between services and to users, a message queue (RabbitMQ is typical) inside each service, a database for state, and Keystone tokens for authentication.

**Q. What is a flavor?**
A named VM size: number of vCPUs, RAM and disk.

**Q. What is the difference between a floating IP and a fixed IP?**
A fixed IP is on the instance's private tenant network. A floating IP is a public address mapped to it through the router, so it can be reached from outside.

**Q. What is Ceph's role?**
A distributed storage system often used as the back end for Cinder volumes, Glance images and Nova ephemeral disks, giving replicated storage on commodity servers.

**Q. How does OpenStack compare with AWS?**
AWS is a cloud you rent. OpenStack is software to build your own, offering similar core services (EC2 maps to Nova, VPC to Neutron, EBS to Cinder, S3 to Swift, AMI to Glance, IAM to Keystone).

**Q. How does OpenStack relate to Kubernetes?**
They solve different problems. OpenStack provides VMs, networks and storage. Kubernetes orchestrates containers. Kubernetes often runs on OpenStack VMs, and OpenStack itself can be deployed on Kubernetes.

**Q. Why would a company choose OpenStack?**
Control, data sovereignty and regulation, cost at scale, performance, avoiding vendor lock-in, and use in telecom (network functions) and research.

**Q. What are the challenges?**
Operational complexity (many services, upgrades), difficult networking, and the need for skilled operators or a vendor.

**Q. How is OpenStack deployed on Ubuntu?**
With Canonical's tooling: MAAS to provision bare metal, Juju and charms to deploy and operate the services (Charmed OpenStack). Check the current documentation for newer approaches such as Sunbeam.

**Q. What is Ironic?**
The OpenStack service for provisioning bare-metal servers, like Nova but for physical machines.

**Q. What is Heat?**
Orchestration: define a stack of resources (servers, networks, volumes) in a template and OpenStack creates them together.

---

## Traps to avoid

| Trap                                            | Say this instead                                                 |
| ----------------------------------------------- | ---------------------------------------------------------------- |
| "Yes, I've used OpenStack" when you have not    | Answer B or C. Interviewers probe a claim with the next question |
| "OpenStack is a hypervisor."                    | "It orchestrates hypervisors, usually KVM."                      |
| "It replaces Kubernetes."                       | "It complements it."                                             |
| Reciting every project name                     | Name the six core ones and what they do                          |
| "It's like a public cloud." with no distinction | "It's the software to build one yourself."                       |

## If you blank out

> "It's open-source software for building your own cloud: Nova for VMs, Neutron for networking, Cinder for volumes, Glance for images and Keystone for identity."

## Delivery notes

- Keep it short and honest. Interviewers value a candidate who knows the boundary of their experience.
- Mention a Canonical link only if you are sure of it, for example MAAS, Juju and Charmed OpenStack.
