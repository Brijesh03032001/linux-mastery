# Cheat Sheet: OpenStack (Q19)

## The answer in one line

**An open-source IaaS platform you run on your own hardware to give self-service VMs, networks and storage.**

![Components](diagrams/components.png)

## Core services

| Service         | Project       | Job                                                       |
| --------------- | ------------- | --------------------------------------------------------- |
| Compute         | **Nova**      | Creates VMs (KVM via libvirt)                             |
| Networking      | **Neutron**   | Networks, subnets, routers, floating IPs, security groups |
| Block storage   | **Cinder**    | Volumes (disks that outlive the instance)                 |
| Object storage  | **Swift**     | Whole files over HTTP (like S3)                           |
| Image           | **Glance**    | Bootable images                                           |
| Identity        | **Keystone**  | Auth, tokens, projects, catalogue                         |
| Dashboard       | **Horizon**   | Web UI                                                    |
| Scheduling data | **Placement** | Resource inventory                                        |

Others: **Heat** (orchestration), **Ironic** (bare metal), **Octavia** (load balancer), **Barbican** (secrets), **Magnum** (Kubernetes), **Manila** (shared FS), **Designate** (DNS).

## Plumbing

| Path                   | How                       |
| ---------------------- | ------------------------- |
| User or tool → service | REST API + Keystone token |
| Service → service      | REST API + Keystone token |
| Inside one service     | Message queue (RabbitMQ)  |
| State                  | Database (MySQL/MariaDB)  |
| Storage back end       | Often **Ceph**            |

## Launch an instance

![Launch flow](diagrams/launch-flow.png)

Token → Nova API → scheduler + Placement picks host → nova-compute: image from Glance, port from Neutron, volume from Cinder → libvirt/KVM boots → cloud-init → BUILD becomes ACTIVE.

## CLI (on a real OpenStack cloud)

| Command                                                                      | Does                     |
| ---------------------------------------------------------------------------- | ------------------------ |
| `source openrc`                                                              | Load your credentials    |
| `openstack image list` / `flavor list`                                       | See images and sizes     |
| `openstack server create --image I --flavor F --network N --key-name K NAME` | Launch                   |
| `openstack server list`                                                      | Instances and status     |
| `openstack server add floating ip NAME IP`                                   | Give it a public address |

## Mapping to AWS

| OpenStack | AWS            |
| --------- | -------------- |
| Nova      | EC2            |
| Neutron   | VPC            |
| Cinder    | EBS            |
| Swift     | S3             |
| Glance    | AMI            |
| Keystone  | IAM            |
| Horizon   | Console        |
| Heat      | CloudFormation |

## Concepts

| Term                          | Meaning                                |
| ----------------------------- | -------------------------------------- |
| Project (tenant)              | Users + resources + quotas             |
| Flavor                        | VM size                                |
| Fixed IP                      | Private address on the project network |
| Floating IP                   | Public address mapped to the instance  |
| Security group                | Virtual firewall rules                 |
| Control plane / compute nodes | Run the APIs / run the VMs             |

Cannot reach an ACTIVE instance? Check **floating IP**, then **security group** (port 22), then key pair.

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
