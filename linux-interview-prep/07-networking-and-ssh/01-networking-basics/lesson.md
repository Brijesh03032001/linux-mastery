# Lesson 7.1: Networking Basics

> **Syllabus topic 13 (networking).** IP addresses, CIDR and subnets, ports, DNS, TCP, NAT versus bridge networking, and SSH concepts. Supports Q10, Q14 and Q15.
> **Priority:** Medium. **Reading time:** 30 minutes. The CIDR figures below were calculated before being written down.

## What you will be able to do after this lesson

- Explain IP addresses, subnets and CIDR (`/24`, `/16`), and do simple subnet arithmetic.
- Explain ports, TCP vs UDP, and how a connection is identified.
- Explain DNS resolution and where Linux gets its settings.
- Explain NAT vs bridged networking for VMs and containers.
- Use the main Ubuntu network tools and read their output.

---

## 1. Start with the postal system

An **IP address** is a **street address** for a machine. A **port** is the **flat number or department** within it (the web service is door 443, SSH is door 22). **DNS** is the **phone book** that turns a name (`example.com`) into an address. A **router** is the post office that forwards a letter toward the right network, and a **subnet** is a **neighbourhood**: addresses that share a common prefix and can talk directly.

![Layers and the five-tuple](diagrams/cidr-and-layers.png)

---

## 2. IP addresses, subnets and CIDR

- **IPv4:** 32 bits, written as four numbers `0 to 255` (`192.168.1.10`). About 4.3 billion addresses.
- **IPv6:** 128 bits, written in hexadecimal (`2001:db8::1`), a vast address space.

### CIDR notation

`10.0.1.25/24` means: the **first 24 bits** identify the **network**, and the remaining bits identify the **host** within it. The equivalent **netmask** is `255.255.255.0`.

| CIDR | Netmask | Addresses | Usable hosts* | Typical use |
|---|---|---|---|---|
| `/32` | 255.255.255.255 | 1 | 1 | A single host |
| `/30` | 255.255.255.252 | 4 | 2 | Point-to-point link |
| `/28` | 255.255.255.240 | 16 | 14 | Small subnet |
| `/24` | 255.255.255.0 | **256** | **254** | Common LAN or cloud subnet |
| `/16` | 255.255.0.0 | **65,536** | 65,534 | A large network (for example a VPC) |
| `/8` | 255.0.0.0 | 16,777,216 | 16,777,214 | Very large |

*Usable = total minus 2: the **network address** (all host bits 0) and the **broadcast address** (all host bits 1) in traditional IPv4 subnets. (Cloud providers often reserve a few more.)

**Formula:** addresses = 2^(32 − prefix). So `/24` = 2^8 = 256, `/20` = 2^12 = 4,096.

**Worked example:** `192.168.5.130/26`. A `/26` has 2^6 = 64 addresses, in blocks of 64: `.0`, `.64`, `.128`, `.192`. So `.130` falls in the block `192.168.5.128/26`: network `.128`, broadcast `.191`, usable hosts `.129` to `.190`.

### Private ranges (RFC 1918) and special addresses

| Range | Notes |
|---|---|
| `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16` | **Private**: not routed on the public internet |
| `127.0.0.0/8` (`127.0.0.1`, **localhost**) | The machine itself |
| `169.254.0.0/16` | Link-local. Clouds use `169.254.169.254` for the **metadata service** (Lesson 8.3) |
| `0.0.0.0` | "Any address" (listening on all interfaces) or "default" |

A **default gateway** is the router used for destinations outside your subnet. A host decides: is the destination in my subnet (send directly) or not (send to the gateway)?

---

## 3. Ports, TCP and UDP

- A **port** is a 16-bit number (0 to 65535) that selects a **service** on a host. **Well-known ports** are below 1024 (binding needs privilege on Linux): `22` SSH, `80` HTTP, `443` HTTPS, `53` DNS, `25` SMTP, `3306` MySQL, `5432` PostgreSQL.
- **TCP:** **connection-oriented**: a **three-way handshake** (SYN, SYN-ACK, ACK), then **reliable, ordered** delivery with retransmission. Used by web, SSH, databases.
- **UDP:** **connectionless**: no handshake, **no delivery guarantee**, low overhead. Used by DNS queries, streaming, VoIP, QUIC.
- A connection is identified by the **5-tuple**: protocol, source IP, source port, destination IP, destination port. The client uses a random high ("ephemeral") source port.
- **Listening vs connected:** a server **listens** on a port. `ss -tlnp` shows listeners. "Connection refused" means reached the host, **nothing listening** on that port. "Timed out" means no reply at all (Lesson 7.2).

---

## 4. DNS

**DNS** maps names to addresses (and more). Resolution:

1. The program asks the **stub resolver** (on Ubuntu, usually **systemd-resolved**, listening at `127.0.0.53`).
2. It checks its **cache**, then asks a **recursive resolver** (from DHCP or configuration).
3. That resolver walks the hierarchy (root, then `.com`, then the domain's **authoritative** server) and returns the answer, which is cached for the record's **TTL**.

| Record | Maps |
|---|---|
| **A** / **AAAA** | Name to IPv4 / IPv6 |
| **CNAME** | Alias to another name |
| **MX** | Mail server |
| **TXT** | Text (SPF, verification) |
| **NS** | Name server for a zone |
| **PTR** | Address to name (reverse) |

| Task | Tool |
|---|---|
| Look up | `dig example.com`, `dig +short example.com`, `nslookup`, `getent hosts name` |
| Resolver status | `resolvectl status` |
| Local overrides | `/etc/hosts` (checked first, per `/etc/nsswitch.conf`) |
| Config file | `/etc/resolv.conf` (often points to `127.0.0.53`) |

---

## 5. Linux network tools (modern `ip` family)

| Task | Command (old equivalent) |
|---|---|
| Show addresses and interfaces | `ip addr` (`ifconfig`) |
| Show the routing table and default gateway | `ip route` (`route`) |
| Show listening sockets and the process | `ss -tlnp` (`netstat -tlnp`) |
| Show all connections | `ss -tan` |
| Test reachability | `ping host` |
| Show the path | `traceroute host`, `tracepath` |
| Fetch a URL | `curl -v https://example.com` |
| Check a port | `nc -zv host 22` |
| Capture packets | `sudo tcpdump -i eth0 port 80` |
| Name resolution | `dig`, `resolvectl` |

**Ubuntu network configuration** uses **Netplan**: YAML files in `/etc/netplan/*.yaml`, applied with `sudo netplan apply` (or `netplan try`, which rolls back if you lose connectivity), which generate configuration for **systemd-networkd** (servers) or **NetworkManager** (desktops). **Firewalls:** `ufw` (a simple front end) over **nftables/iptables**. Cloud security groups filter **before** traffic reaches the instance.

---

## 6. NAT versus bridged networking (VMs and containers)

| | **NAT** | **Bridged** |
|---|---|---|
| Idea | The VM or container sits **behind the host**, in a private subnet, and its traffic leaves **using the host's IP**, with ports translated | The VM or container gets **its own address on the same LAN** as the host, as if plugged into the same switch |
| Outbound traffic | Works | Works |
| **Inbound** from outside | **Not reachable** unless you set **port forwarding** (`-p 8080:80`) | **Directly reachable** by its own IP |
| Address | Private (for example `192.168.122.x` for libvirt, `172.17.x.x` for Docker's default bridge) | From the LAN's DHCP |
| Use | Default for VMs and Docker, simple and isolated | When the VM must be a first-class network citizen |
| WSL 2 | **NAT** by default, `mirrored` mode optional (Lesson 8.5) | |

**NAT (Network Address Translation)** rewrites source or destination addresses and ports as packets pass a gateway, and keeps a table to translate replies. It is how a whole home network shares one public IP, and how cloud instances in private subnets reach the internet through a **NAT gateway**. **Docker** default networking: a bridge (`docker0`), NAT for outbound, and `-p host:container` publishing for inbound.

---

## 7. Troubleshooting ladder

When "I can't reach X", climb the layers:

1. **Link and address:** `ip addr` (is the interface up, with an IP?)
2. **Local network and gateway:** `ip route`, `ping <gateway>`
3. **Beyond the gateway:** `ping 8.8.8.8`
4. **DNS:** `dig example.com` (name works, IP works, so DNS is fine)
5. **Port:** `nc -zv host 443`, `curl -v`
6. **Firewall and security groups:** `sudo ufw status`, `nft list ruleset`, cloud security group rules
7. **The service itself:** `ss -tlnp` on the server, `systemctl status`, logs

---

## 8. Tell it like this (about 60 seconds)

> "An IP address identifies a host and a port identifies a service on it, so a connection is source and destination IP and port plus protocol. CIDR writes the network size, so a `/24` has 256 addresses, 254 usable, and the gateway handles anything outside the subnet. TCP gives reliable connections with a handshake, UDP is connectionless, like DNS lookups. DNS resolves names to addresses through the local stub resolver, `systemd-resolved` on Ubuntu, then a recursive resolver. For VMs and containers, NAT hides them behind the host, so outbound works and inbound needs port forwarding, while bridged gives them an address on the LAN. I'd use `ip addr`, `ip route`, `ss -tlnp`, `dig` and `curl` to troubleshoot."

---

## 9. Self-test

<details><summary>1. How many addresses in a <code>/24</code>? A <code>/16</code>?</summary>256 (254 usable) and 65,536.</details>
<details><summary>2. Which block is <code>192.168.5.130/26</code> in?</summary>`192.168.5.128/26`: hosts .129 to .190, broadcast .191.</details>
<details><summary>3. TCP vs UDP?</summary>TCP is connection-oriented, reliable and ordered. UDP is connectionless with no guarantees.</details>
<details><summary>4. "Connection refused" vs "timed out"?</summary>Refused: host reached, nothing listening. Timed out: no reply (dropped or unreachable).</details>
<details><summary>5. What identifies a connection?</summary>Protocol, source IP and port, destination IP and port.</details>
<details><summary>6. NAT vs bridged?</summary>NAT: behind the host's IP, inbound needs port forwarding. Bridged: own address on the LAN.</details>
<details><summary>7. Where does Ubuntu configure networking?</summary>Netplan YAML in `/etc/netplan`, applied with `netplan apply`, rendered by systemd-networkd or NetworkManager.</details>
<details><summary>8. How do you see what is listening?</summary>`ss -tlnp`.</details>

## 10. Summary

IP addresses identify hosts, CIDR sets network size (`/24` = 256 addresses), the gateway routes beyond the subnet, ports select services, and a connection is a 5-tuple. TCP is reliable and connected, UDP is connectionless. DNS resolves names via a stub resolver, then recursive and authoritative servers. VMs and containers use NAT (outbound only, port forwarding inbound) or bridged networking. Troubleshoot layer by layer with `ip`, `ss`, `ping`, `dig`, `curl`.
