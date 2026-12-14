# Lesson 8.4: OpenStack

> **Interview question (Q19):** "Have you ever worked with OpenStack?"
> **Priority:** High (an experience question, and relevant to Canonical, which supports OpenStack). **Reading time:** about 30 minutes.
> **Builds on:** Lesson 8.1 (VMs), Lesson 8.2 (cloud instances).
> **Important:** this asks about _your_ experience. Section 8 gives honest answers for each level.

## What you will be able to do after this lesson

- Explain what OpenStack is in two sentences, and what problem it solves.
- Name the core services (Nova, Neutron, Cinder, Glance, Keystone, Swift, Horizon) and what each does.
- Describe what happens when you launch an instance.
- Compare OpenStack with public clouds and with Kubernetes.
- Describe Canonical's involvement, without overstating it.
- Answer the "have you used it?" question honestly.

---

## 1. Start with building your own power station

A public cloud is like buying electricity from the grid: you plug in, pay for what you use, and never see the power station.

**OpenStack is the software you would use to build the power station yourself.** If you own a lot of servers, storage and network equipment, OpenStack turns them into a **cloud**: a self-service system where users request virtual machines, networks and disks through an API or a web dashboard, and the system finds room on the hardware, builds what was asked for, and bills or tracks it.

Where the analogy breaks: a power station produces one thing, electricity. OpenStack is many cooperating programs, each producing a different kind of resource (compute, networks, disks, images). Section 3 introduces them one by one.

> **Key idea** OpenStack is an open-source cloud computing platform (an IaaS platform) that you run on your own hardware to provide VMs, networking and storage as self-service services.

Recall from [Lesson 8.2](../02-cloud-instances/lesson.md) that **IaaS** (infrastructure as a service) means renting out machines, networks and disks on demand. AWS EC2 is IaaS that Amazon runs for you. OpenStack is IaaS software that **you** run.

It was started in 2010 by **Rackspace and NASA**, and is developed by a large open community under a foundation (now the Open Infrastructure Foundation). It is licensed under Apache 2.0 (the licence explained in [Lesson 9.1](../../09-open-source-and-community/01-licenses-apache-vs-gpl/lesson.md)), and a new release appears roughly every six months. It is one of the largest open-source projects in the world.

---

## 2. What problem it solves

Picture an organisation with 500 servers and no cloud platform. A developer who needs a test machine files a ticket, waits for an administrator to build a VM by hand, then waits again for a network change. OpenStack removes the waiting by letting the developer do it through an API, within limits the organisation sets.

| Without a cloud platform                           | With OpenStack                                                   |
| -------------------------------------------------- | ---------------------------------------------------------------- |
| An administrator manually builds each VM or server | Users **self-serve** through an API or a web dashboard           |
| Capacity is allocated by tickets and spreadsheets  | A **scheduler** places workloads automatically                   |
| Networks are configured by hand                    | Tenants create their **own virtual networks**                    |
| Storage is attached manually                       | Users create and attach **volumes** on demand                    |
| Hardware is locked to one team                     | Resources are **pooled** and shared, with **quotas** per project |

A **quota** is a limit on how much a project may use (for example, at most 20 vCPUs), so one team cannot take the whole pool.

Why would an organisation not simply rent a public cloud? **Control, cost at scale, data sovereignty and regulation, performance, and avoiding vendor lock-in.** _Data sovereignty_ means keeping data inside a particular country or organisation, often because the law requires it. _Vendor lock-in_ means depending so heavily on one supplier that leaving becomes very expensive. Examples of users: telecoms running 5G network functions, research centres (CERN reportedly runs it on over 300,000 cores), governments, banks, and companies with steady large workloads.

---

## 3. The core services

![OpenStack components and how they connect](diagrams/components.png)

OpenStack is a collection of cooperating services. Each has a project name. The ones to know:

| Service            | Project       | What it does                                                                                                                        | Everyday analogy                   |
| ------------------ | ------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| **Compute**        | **Nova**      | Creates and manages **virtual machines** across a fleet of compute hosts. Talks to the hypervisor (usually **KVM** through libvirt) | The factory that builds computers  |
| **Networking**     | **Neutron**   | Virtual **networks, subnets, routers, floating IPs, security groups** and VPN (load balancing is now a separate service, Octavia)   | The cabling and switches           |
| **Block storage**  | **Cinder**    | Persistent **volumes** (virtual disks) you attach to instances                                                                      | External hard drives               |
| **Object storage** | **Swift**     | Scalable storage for files and blobs through an API                                                                                 | A warehouse of labelled boxes      |
| **Image service**  | **Glance**    | Stores **bootable disk images** (Ubuntu cloud images and so on)                                                                     | The library of installation discs  |
| **Identity**       | **Keystone**  | **Authentication, authorisation, projects, roles, and the catalogue** of services                                                   | The security desk and badge office |
| **Dashboard**      | **Horizon**   | A **web interface**                                                                                                                 | The reception counter              |
| **Placement**      | **Placement** | Tracks resource inventory and usage for scheduling                                                                                  | The seating plan                   |

Two storage words are often confused:

- **Block storage** (Cinder) behaves like a disk. You attach a volume to one instance, put a filesystem on it, and it survives when the instance is deleted.
- **Object storage** (Swift) is not a disk. You store and fetch whole files ("objects") over HTTP by name, from anywhere, like Amazon S3.

Others worth a mention: **Heat** (orchestration from templates), **Ironic** (provision **bare-metal** servers), **Octavia** (load balancers), **Barbican** (secrets), **Magnum** (Kubernetes clusters on OpenStack), **Manila** (shared file systems), **Designate** (DNS), **Ceilometer** (telemetry).

> **Common mistake** Calling OpenStack a hypervisor. It does not run VMs itself. Nova asks a hypervisor (usually KVM, through libvirt) on each compute host to do that. OpenStack is the layer that **manages** many hypervisors, networks and storage systems as one cloud.

### How the services talk

- Each service has a **REST API** (requests and replies over HTTP). Users, tools (the `openstack` CLI, Terraform) and other services all use them.
- Inside a service, components communicate over a **message queue** (commonly RabbitMQ), and state is held in a **database** (MySQL or MariaDB).
- Services authenticate to each other through **Keystone**, with tokens.
- **Ceph** is a very common storage back end for Cinder, Glance and Nova, giving distributed, replicated storage on commodity servers.

Here is that pattern for Nova. Between services the arrows are REST calls; inside Nova, the parts pass work through the queue:

```mermaid title="How Nova's parts and other services talk"
flowchart LR
  U["CLI or Horizon"] -->|"REST + token"| API["nova-api"]
  API -->|"check token"| KS["Keystone"]
  API --> DB[("Nova database")]
  API --> MQ["Message queue"]
  MQ --> SCH["nova-scheduler"]
  MQ --> CMP["nova-compute"]
  CMP -->|"REST"| GL["Glance"]
  CMP -->|"REST"| NT["Neutron"]
```

### Concepts

| Term                              | Meaning                                                               |
| --------------------------------- | --------------------------------------------------------------------- |
| **Project (tenant)**              | A group of resources and users with its own quotas                    |
| **Flavor**                        | A VM size: vCPUs, RAM, disk                                           |
| **Image**                         | A template disk to boot from                                          |
| **Instance**                      | A running VM                                                          |
| **Fixed IP**                      | The private address an instance gets on its project's network         |
| **Floating IP**                   | A public IP address attached to an instance                           |
| **Security group**                | A virtual firewall rule set                                           |
| **Control plane / compute nodes** | Controller machines run the services' APIs. Compute nodes run the VMs |

---

## 4. What happens when you launch an instance

![The sequence from request to running VM](diagrams/launch-flow.png)

1. You **authenticate** with Keystone and get a **token** (a temporary pass that proves who you are).
2. You ask the **Nova API** to launch an instance with an image, flavor, network and SSH key.
3. Nova checks your token and permissions with Keystone.
4. The **scheduler**, using **Placement**, picks a compute host with enough capacity.
5. **nova-compute** on that host fetches the image from **Glance**, asks **Neutron** for a network port, and optionally attaches a **Cinder** volume.
6. It tells **libvirt/KVM** to create and start the VM.
7. The VM boots its own kernel, and **cloud-init** configures it on first boot using metadata from OpenStack. ([Lesson 8.3](../03-cloud-init-and-images/lesson.md).)
8. The status moves from **BUILD** to **ACTIVE**, and you connect over SSH.

This is the same process as launching an EC2 instance from the user's side, because OpenStack deliberately offers the same _kind_ of service.

### Worked example: the same launch from the command line

With the `openstack` command-line client installed and your credentials loaded (usually by running [`source`](/commands/source) on an "openrc" file the cloud gives you), one command starts the whole sequence above:

```bash
$ openstack server create --image ubuntu-24.04 --flavor m1.small \
    --network private --key-name mykey --security-group default web-01
```

Each option names one concept from section 3:

| Option                     | Concept                         | Service that supplies it |
| -------------------------- | ------------------------------- | ------------------------ |
| `--image ubuntu-24.04`     | The template disk               | Glance                   |
| `--flavor m1.small`        | The VM size                     | Nova                     |
| `--network private`        | Where its fixed IP comes from   | Neutron                  |
| `--key-name mykey`         | The SSH key cloud-init installs | Nova (key pairs)         |
| `--security-group default` | Which firewall rules apply      | Neutron                  |

The image, flavor, network and key names here are examples: each cloud has its own. Afterwards, `openstack server list` shows the instance and its status, and `openstack floating ip create` plus `openstack server add floating ip` give it a public address.

> **Try it** OpenStack is not modelled in the playground. To try it for real, use an OpenStack cloud you have an account on, or a small test deployment such as DevStack (a set of scripts that installs a complete OpenStack on one machine, for development and learning, not production). Run `openstack image list`, `openstack flavor list` and `openstack server list`, and match each column to the concepts above.

---

## 5. OpenStack compared with other things

|              | OpenStack                                | Public cloud (AWS, GCP, Azure)              | Kubernetes                        |
| ------------ | ---------------------------------------- | ------------------------------------------- | --------------------------------- |
| What it is   | Software to **build** a cloud            | A cloud you **rent**                        | A **container orchestrator**      |
| Provides     | VMs, networks, volumes, images, identity | The same, plus hundreds of managed services | Scheduling and running containers |
| Who runs it  | **You** (or a vendor) on your hardware   | The provider                                | You or a managed service          |
| Unit of work | **VM** (and bare metal)                  | VM, container, function                     | **Container** (pod)               |
| Cost model   | Capital and operations                   | Pay per use                                 | Software, runs anywhere           |
| Control      | Total                                    | Limited by provider                         | High                              |

**OpenStack and Kubernetes complement each other:** Kubernetes can run **on** OpenStack VMs, and OpenStack services can themselves be deployed on Kubernetes. Neither replaces the other.

The mapping to AWS helps if you already know a public cloud:

| OpenStack | AWS equivalent |
| --------- | -------------- |
| Nova      | EC2            |
| Neutron   | VPC            |
| Cinder    | EBS            |
| Swift     | S3             |
| Glance    | AMIs           |
| Keystone  | IAM            |
| Heat      | CloudFormation |

---

## 6. Canonical and OpenStack

Ubuntu has long been a **reference platform** for OpenStack, and Canonical provides tooling around it. The parts to know by name (check Canonical's current documentation for details, since products evolve):

| Tool                          | Role                                                                                       |
| ----------------------------- | ------------------------------------------------------------------------------------------ |
| **MAAS** (Metal as a Service) | Turns bare-metal servers into a pool that can be provisioned like a cloud                  |
| **Juju** and **charms**       | Model and automate deployment and operations of applications, including OpenStack services |
| **Charmed OpenStack**         | Canonical's supported OpenStack distribution on Ubuntu, deployed with Juju and MAAS        |
| **Sunbeam**                   | A newer approach from Canonical to simplify OpenStack deployment and operations            |
| **Ubuntu Pro**                | Extended security maintenance and support subscription                                     |
| **Ceph**                      | Commonly the storage layer, also supported by Canonical                                    |

For an interview, saying "Canonical supports OpenStack through Charmed OpenStack, Juju and MAAS" is accurate and enough, unless you have used them.

---

## 7. Challenges (a balanced view)

- **Operational complexity:** many services, a message queue, a database, upgrades across releases.
- **Networking** is the hardest part to design and troubleshoot.
- **Needs skilled staff,** or a vendor.
- **Overlap with Kubernetes** and public cloud means it is chosen for specific reasons (control, sovereignty, scale, telecom use) and is not the default for everyone.

---

## 8. How to answer "Have you ever worked with OpenStack?"

Do not bluff. Choose the truthful tier (see [how to answer experience questions](../../00-roadmap/02-how-to-answer.md), section 4). The interviewer's next question will test whatever you claim, so claim only what you have done.

**If you have used it:**

> "Yes. I [launched instances through Horizon and the CLI / deployed a small test cloud / used it at work]. I worked with [Nova, Neutron, Glance]... [one real detail, for example how security groups and floating IPs gave access to an instance]."

**If you have not used it but understand it:**

> "Not hands-on. I understand it conceptually: it's an open-source IaaS platform you run on your own hardware to give self-service VMs, networking and storage. Nova handles compute, usually with KVM, Neutron networking, Cinder block storage, Glance images and Keystone identity, with Horizon as the dashboard. I've used public cloud instances, such as [what you have used], which work the same way from the user's side, and I'd be keen to try a small deployment, for example with Canonical's tooling."

**If you have used a public cloud:**

> "Not OpenStack specifically, but I've used [AWS EC2 / similar]. The concepts map directly: images, flavors or instance types, security groups, floating or elastic IPs, volumes and key pairs."

Use only what is true for you. The brackets are for your own real details; if you have none for a bracket, leave that part out.

---

## 9. Tell it like this (the "know it" version)

**Step 1. What it is (15 seconds).**

> "OpenStack is an open-source IaaS platform. It lets an organisation turn its own servers, storage and network into a private or public cloud, where users self-serve VMs, networks and disks through an API or dashboard."

**Step 2. The core services (30 seconds).**

> "It's a set of services: Nova for compute, which creates VMs usually on KVM, Neutron for networking, Cinder for block storage, Glance for images, Keystone for identity, Swift for object storage, and Horizon as the dashboard. They talk through REST APIs, a message queue and a database."

**Step 3. How it fits (20 seconds).**

> "It's like running your own AWS. It's used where organisations want control, data sovereignty or scale, like telecoms and research. It complements Kubernetes rather than replacing it, since Kubernetes can run on OpenStack VMs. Canonical supports it with Charmed OpenStack, deployed with Juju and MAAS."

**Step 4. Your honest experience (15 seconds).**

> Use one of the statements in section 8.

---

## 10. Self-test

<details>
<summary>1. What is OpenStack?</summary>

An open-source IaaS cloud platform you run on your own hardware to offer self-service VMs, networking and storage.
</details>

<details>
<summary>2. Match: Nova, Neutron, Cinder, Glance, Keystone, Swift.</summary>

Compute (VMs); networking; block storage; images; identity and authentication; object storage.
</details>

<details>
<summary>3. What hypervisor does OpenStack usually use?</summary>

KVM, through libvirt (Ubuntu's default). Others are supported.
</details>

<details>
<summary>4. How do the services communicate?</summary>

REST APIs between services and with users, a message queue (commonly RabbitMQ) between the parts of one service, and a database for state, with Keystone tokens for authentication.
</details>

<details>
<summary>5. How does OpenStack differ from Kubernetes?</summary>

OpenStack provides VMs, networks and storage (IaaS). Kubernetes orchestrates containers. They complement each other.
</details>

<details>
<summary>6. Why would someone run OpenStack instead of renting a public cloud?</summary>

Control, cost at scale, data sovereignty and regulation, performance, and avoiding lock-in.
</details>

<details>
<summary>7. Which Canonical tools relate to OpenStack?</summary>

MAAS for bare-metal provisioning, Juju and charms for deployment and operations, and Charmed OpenStack.
</details>

<details>
<summary>8. Your instance is ACTIVE, but you cannot SSH to it from your laptop. Which two OpenStack concepts do you check first, and why?</summary>

The **floating IP**: without one, the instance has only a fixed IP on the private project network, which your laptop cannot reach. The **security group**: its rules must allow incoming TCP port 22. (After those, check that the key pair is the one you hold.)
</details>

<details>
<summary>9. A colleague says "OpenStack is basically a hypervisor". Use the launch sequence to correct them.</summary>

In the launch, Nova's scheduler picks a host and nova-compute then asks libvirt and KVM on that host to create the VM. KVM is the hypervisor. OpenStack is the layer above that manages many hypervisors, plus networks (Neutron), disks (Cinder), images (Glance) and identity (Keystone), as one self-service cloud.
</details>

<details>
<summary>10. Your company already runs Kubernetes. A manager asks whether OpenStack would replace it. What do you say?</summary>

No, they work at different layers. OpenStack provides the VMs, networks and storage; Kubernetes schedules containers. A common design is Kubernetes running on OpenStack VMs, so the question is whether you need your own IaaS layer, not which one to keep.
</details>

---

## 11. One-paragraph summary

OpenStack is an open-source IaaS platform that turns your own servers into a self-service cloud. Its core services are Nova (compute, usually KVM), Neutron (networking), Cinder (block storage), Glance (images), Keystone (identity), Swift (object storage) and Horizon (dashboard), communicating through REST APIs, a message queue and a database. It is used where control, sovereignty or scale matter, such as telecoms and research, and it complements Kubernetes. Canonical supports it with Charmed OpenStack, Juju and MAAS. Answer the experience question honestly, with specific details if you have used it.

**Next:** `interview-prep.md` and `cheatsheet.md`, then Lesson 8.5 (WSL).
