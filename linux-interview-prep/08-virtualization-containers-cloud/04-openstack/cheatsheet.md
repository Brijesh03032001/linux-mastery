# Cheat Sheet: OpenStack (Q19)

## The answer in one line
**An open-source IaaS platform you run on your own hardware to give self-service VMs, networks and storage.**

![Components](diagrams/components.png)

## Core services

| Service | Project | Job |
|---|---|---|
| Compute | **Nova** | Creates VMs (KVM via libvirt) |
| Networking | **Neutron** | Networks, subnets, routers, floating IPs, security groups |
| Block storage | **Cinder** | Volumes |
| Object storage | **Swift** | Objects and files |
| Image | **Glance** | Bootable images |
| Identity | **Keystone** | Auth, tokens, projects, catalogue |
| Dashboard | **Horizon** | Web UI |
| Scheduling data | **Placement** | Resource inventory |

Others: **Heat** (orchestration), **Ironic** (bare metal), **Octavia** (load balancer), **Barbican** (secrets), **Magnum** (Kubernetes), **Manila** (shared FS), **Designate** (DNS).

## Plumbing
REST APIs · message queue (RabbitMQ) · database (MySQL/MariaDB) · Keystone tokens · **Ceph** common storage back end.

## Launch an instance

![Launch flow](diagrams/launch-flow.png)

Token → Nova API → scheduler + Placement picks host → nova-compute: image from Glance, port from Neutron, volume from Cinder → libvirt/KVM boots → cloud-init.

## Mapping to AWS

| OpenStack | AWS |
|---|---|
| Nova | EC2 |
| Neutron | VPC |
| Cinder | EBS |
| Swift | S3 |
| Glance | AMI |
| Keystone | IAM |
| Horizon | Console |
| Heat | CloudFormation |

## Concepts
Project (tenant) · flavor (VM size) · image · instance · floating IP · security group · control plane vs compute nodes.

## Compared with
**Public cloud:** you rent it. **OpenStack:** you build it. **Kubernetes:** containers. Complements OpenStack (K8s on OpenStack VMs).

## Why use it
Control, sovereignty, cost at scale, performance, no lock-in. Telecom (5G NFV), research, government.

## Canonical
**MAAS** (bare-metal provisioning), **Juju** + charms, **Charmed OpenStack**, newer **Sunbeam** (check docs), Ubuntu Pro, Ceph. KVM is the default hypervisor on Ubuntu.

## History
Started 2010 by **Rackspace and NASA**. Apache 2.0. Release about every six months. Foundation now Open Infrastructure Foundation.

## Honest-answer tiers
Used it: say what and one detail. Know it: Nova, Neutron, Cinder, Glance, Keystone. Used public cloud: map the concepts.

## Do not say
- "OpenStack is a hypervisor."
- "It replaces Kubernetes."
- Anything you have not done.
