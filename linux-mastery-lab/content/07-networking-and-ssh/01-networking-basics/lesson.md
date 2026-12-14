# Lesson 7.1: Networking Basics

> **Syllabus topic 13 (networking).** IP addresses, CIDR and subnets, ports, DNS, TCP, NAT versus bridge networking, and SSH concepts. Supports Q10, Q14 and Q15.
> **Priority:** Medium. **Reading time:** about 40 minutes. The CIDR figures below were calculated before being written down.

## What you will be able to do after this lesson

- Explain IP addresses, subnets and CIDR (`/24`, `/16`), and do simple subnet arithmetic.
- Explain ports, TCP vs UDP, and how a connection is identified.
- Explain DNS resolution and where Linux gets its settings.
- Explain NAT vs bridged networking for VMs and containers.
- Use the main Ubuntu network tools and read their output.

---

## 1. The problem: reaching the right program on the right machine

When you run `curl https://example.com`, four questions must be answered before a single byte of the web page arrives:

1. **Which machine?** `example.com` is a name. The network needs a numeric **IP address**. Turning one into the other is the job of **DNS**.
2. **Which way?** Is that machine on your local network, or must the data go out through a router? That is **routing**.
3. **Which program on that machine?** One server may run a web server, an SSH server and a database. A **port** number picks one.
4. **How do we make it reliable?** Data travels in small chunks called **packets**, and packets get lost. **TCP** resends and reorders them. **UDP** does not bother.

### The postal system

An **IP address** is a **street address** for a machine. A **port** is the **flat number or department** within it (the web service is door 443, SSH is door 22). **DNS** is the **phone book** that turns a name (`example.com`) into an address. A **router** is the post office that forwards a letter toward the right network, and a **subnet** is a **neighbourhood**: addresses that share a common prefix and can reach each other directly.

Where the picture breaks: letters are never rewritten on the way, but network addresses can be (NAT, section 6). And a letter goes as one piece, while a large message is cut into many packets that may take different routes and arrive out of order.

![Layers and the five-tuple](diagrams/cidr-and-layers.png)

Read the picture top to bottom. Each layer uses the one below it: the application talks to a port, TCP or UDP carries the data, IP moves packets between networks, and the link layer (Ethernet, Wi-Fi) moves them across one local network.

```mermaid title="The journey of curl https://example.com"
flowchart TD
  A["curl https://example.com"] --> B["DNS: name to IP address"]
  B --> C{"Destination in my subnet?"}
  C -->|yes| D["Send directly on the local network"]
  C -->|no| E["Send to the default gateway"]
  E --> F["Routers forward it, hop by hop"]
  D --> G{"Anything listening on port 443?"}
  F --> G
  G -->|yes| H["TCP handshake, then HTTPS"]
  G -->|no| I["Connection refused"]
```

> **Key idea** DNS turns a name into an IP address. The IP address finds the machine. The port finds the program on it. TCP or UDP carries the data between the two programs.

---

## 2. IP addresses, subnets and CIDR

- **IPv4:** 32 **bits** (binary digits), written as four numbers from 0 to 255 separated by dots (`192.168.1.10`). Each number is 8 bits, an **octet**. About 4.3 billion addresses in all.
- **IPv6:** 128 bits, written in hexadecimal (`2001:db8::1`), a vast address space.

### CIDR notation

An address has two parts: a **network** part, shared by every machine in the subnet, and a **host** part, unique to each machine. **CIDR** notation (Classless Inter-Domain Routing) writes where the split falls.

`10.0.1.25/24` means: the **first 24 bits** (`10.0.1`) identify the **network**, and the remaining 8 bits (`.25`) identify the **host** within it. The number after the slash is the **prefix length**. The older way to write the same split is a **netmask**, `255.255.255.0`: 1-bits over the network part, 0-bits over the host part.

| CIDR  | Netmask         | Addresses  | Usable hosts* | Typical use                         |
| ----- | --------------- | ---------- | ------------- | ----------------------------------- |
| `/32` | 255.255.255.255 | 1          | 1             | A single host                       |
| `/30` | 255.255.255.252 | 4          | 2             | Point-to-point link                 |
| `/28` | 255.255.255.240 | 16         | 14            | Small subnet                        |
| `/24` | 255.255.255.0   | **256**    | **254**       | Common LAN or cloud subnet          |
| `/16` | 255.255.0.0     | **65,536** | 65,534        | A large network (for example a VPC) |
| `/8`  | 255.0.0.0       | 16,777,216 | 16,777,214    | Very large                          |

*Usable = total minus 2: the **network address** (all host bits 0) and the **broadcast address** (all host bits 1, meaning "everyone on this subnet") in traditional IPv4 subnets. `/32` (one address) and `/31` (two addresses on a point-to-point link) are special cases with no such reservation. Cloud providers often reserve a few more addresses per subnet.

**Formula:** addresses = 2^(32 − prefix). So `/24` = 2^8 = 256, `/20` = 2^12 = 4,096.

### Worked example: which subnet is `192.168.5.130/26` in?

1. A `/26` leaves 32 − 26 = **6** host bits, so each block has 2^6 = **64** addresses.
2. The blocks in the last octet therefore start at `.0`, `.64`, `.128` and `.192`.
3. `130` falls in the block that starts at `.128`.
4. So the subnet is `192.168.5.128/26`: **network** `.128`, **broadcast** `.191` (the last address before `.192`), **usable hosts** `.129` to `.190`.

The same answer in binary: `130` is `10000010`. The first 2 bits of the last octet (`10`) belong to the network (24 + 2 = 26). Set the 6 host bits to all 0s and you get `10000000` = 128, the network address. Set them to all 1s and you get `10111111` = 191, the broadcast address.

> **Check yourself** Is `192.168.5.200` in the same `/26` as `192.168.5.130`? _(No. `.200` is in the block starting at `.192`.)_

### Private ranges (RFC 1918) and special addresses

| Range                                           | Notes                                                                              |
| ----------------------------------------------- | ---------------------------------------------------------------------------------- |
| `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16` | **Private**: not routed on the public internet                                     |
| `127.0.0.0/8` (`127.0.0.1`, **localhost**)      | The machine itself (the **loopback** interface, `lo`)                              |
| `169.254.0.0/16`                                | Link-local. Clouds use `169.254.169.254` for the **metadata service** (Lesson 8.3) |
| `0.0.0.0`                                       | "Any address" (a server listening on all interfaces) or "default"                  |

A **default gateway** is the router used for destinations outside your subnet. For every packet, the host asks one question: is the destination in my subnet? If yes, it sends directly. If not, it sends to the gateway.

> **Try it** In the [playground](/playground), run [`cat`](/commands/cat) `/etc/hosts`. The first line maps the name `localhost` to `127.0.0.1`, the loopback address. Ubuntu also maps the machine's own name to `127.0.1.1`.

---

## 3. Ports, TCP and UDP

- A **port** is a 16-bit number (0 to 65535) that selects a **program** on a host. **Well-known ports** are below 1024, and on Linux a program needs privileges to listen on them: `22` SSH, `25` SMTP, `53` DNS, `80` HTTP, `443` HTTPS. Other common ones sit above 1024: `3306` MySQL, `5432` PostgreSQL.
- **TCP** is **connection-oriented**: a **three-way handshake** (SYN, SYN-ACK, ACK) opens the connection, then delivery is **reliable and ordered**, with lost packets resent. Used by the web, SSH and databases.
- **UDP** is **connectionless**: no handshake, **no delivery guarantee**, low overhead. Used by DNS queries, streaming, voice calls and QUIC.
- A connection is identified by the **5-tuple**: protocol, source IP, source port, destination IP, destination port. The client picks a random high **ephemeral** source port (on Linux, by default, from 32768 to 60999), so two browser tabs to the same site are two different connections.
- **Listening vs connected:** a server **listens** on a port and waits. [`ss`](/commands/ss) `-tlnp` lists listeners (`-t` TCP, `-l` listening, `-n` numbers instead of names, `-p` the owning process, which needs `sudo` for other users' programs).

### What happens when you connect

```mermaid title="TCP: connected, refused or timed out"
sequenceDiagram
  participant C as Client
  participant S as Server, port 443
  C->>S: SYN
  alt a program is listening
    S->>C: SYN-ACK
    C->>S: ACK
    Note over C,S: Connected. Data flows, lost packets are resent
  else nothing is listening
    S->>C: RST (reset)
    Note over C: Connection refused
  else a firewall silently drops the SYN
    Note over C: No reply. Retries, then timed out
  end
```

- **"Connection refused"** means a reply came back saying no. Usually the host was reached and **nothing listens** on that port. A firewall configured to **reject** (rather than drop) produces the same message.
- **"Timed out"** means **no reply at all**: a firewall dropped the packets, the route is wrong, or the host is down (Lesson 7.2).

> **Common mistake** A server listening on `127.0.0.1:8080` and you testing it from another machine. Loopback addresses accept connections from the same machine only, so the other machine gets "connection refused" even with the firewall open. `ss -tlnp` shows the address it is bound to. `0.0.0.0:8080` would accept connections on every interface.

---

## 4. DNS

The **Domain Name System** maps names to addresses (and more). Programs do not talk to DNS servers directly. They call the system's resolver library, which first reads `/etc/nsswitch.conf` to learn the order of sources: usually `/etc/hosts` first, then DNS.

```mermaid title="Resolving example.com on Ubuntu"
sequenceDiagram
  participant P as Program
  participant R as systemd-resolved, 127.0.0.53
  participant U as Recursive resolver
  participant N as Root, .com and example.com servers
  P->>R: address of example.com?
  alt in the cache
    R-->>P: cached answer
  else not cached
    R->>U: address of example.com?
    U->>N: ask root, then .com, then example.com
    N-->>U: answer, with a TTL
    U-->>R: answer
    R-->>P: answer
  end
```

1. The program asks the **stub resolver**: on Ubuntu, usually **systemd-resolved**, listening at `127.0.0.53`. (After `/etc/hosts`, if the name was not there.)
2. The stub checks its **cache**. On a miss, it asks a **recursive resolver**, whose address came from DHCP or configuration.
3. The recursive resolver walks the hierarchy: the **root** servers point it to the `.com` servers, which point it to the domain's **authoritative** server, which gives the answer.
4. Every answer carries a **TTL** (time to live): how many seconds it may be cached.

| Record           | Maps                      |
| ---------------- | ------------------------- |
| **A** / **AAAA** | Name to IPv4 / IPv6       |
| **CNAME**        | Alias to another name     |
| **MX**           | Mail server               |
| **TXT**          | Text (SPF, verification)  |
| **NS**           | Name server for a zone    |
| **PTR**          | Address to name (reverse) |

| Task            | Tool                                                                                            |
| --------------- | ----------------------------------------------------------------------------------------------- |
| Look up         | [`dig`](/commands/dig) `example.com`, `dig +short example.com`, `nslookup`, `getent hosts name` |
| Resolver status | `resolvectl status`                                                                             |
| Local overrides | `/etc/hosts` (checked first, per `/etc/nsswitch.conf`)                                          |
| Config file     | `/etc/resolv.conf` (on Ubuntu it points to `127.0.0.53`)                                        |

> **Common mistake** Testing a name you added to `/etc/hosts` with `dig`, and concluding the entry does not work. `dig` asks DNS servers directly and never reads `/etc/hosts`. Programs do read it. `getent hosts name` follows the same path as programs, so use that to test.

---

## 5. Linux network tools (modern `ip` family)

| Task                                       | Command (old equivalent)                                         |
| ------------------------------------------ | ---------------------------------------------------------------- |
| Show addresses and interfaces              | [`ip`](/commands/ip) `addr` (`ifconfig`)                         |
| Show the routing table and default gateway | `ip route` (`route`)                                             |
| Show listening sockets and the process     | `sudo ss -tlnp` (`netstat -tlnp`)                                |
| Show all TCP connections                   | `ss -tan`                                                        |
| Test reachability                          | [`ping`](/commands/ping) `host`                                  |
| Show the path                              | `tracepath host`, `traceroute host` (either may need installing) |
| Fetch a URL                                | [`curl`](/commands/curl) `-v https://example.com`                |
| Check a port                               | `nc -zv host 22`                                                 |
| Capture packets                            | `sudo tcpdump -i eth0 port 80`                                   |
| Name resolution                            | `dig`, `resolvectl`                                              |

### Reading `ip addr` and `ip route`

In `ip addr`, each **interface** (a network connection, real or virtual) gets a block. `lo` is loopback. The real card has a name such as `eth0`, `ens3` or `enp0s3`. Look for `state UP` and an `inet` line such as `inet 10.0.1.25/24`: the address and the prefix in one.

`ip route` answers "where do packets go?". A typical small table:

```text
default via 10.0.1.1 dev eth0
10.0.1.0/24 dev eth0 proto kernel scope link src 10.0.1.25
```

(Addresses and interface names differ per machine, and lines often carry extra words such as `proto dhcp` or `metric 100`.)

1. The second line: anything in `10.0.1.0/24` is **on the local network**, reachable directly through `eth0`.
2. The first line: **everything else** goes to the default gateway `10.0.1.1`.

### Configuring the network on Ubuntu

Ubuntu uses **Netplan**: YAML files in `/etc/netplan/*.yaml`. Netplan turns them into configuration for **systemd-networkd** (servers) or **NetworkManager** (desktops). A static address looks like this:

```yaml
network:
  version: 2
  ethernets:
    eth0:
      addresses: [10.0.1.25/24]
      routes:
        - to: default
          via: 10.0.1.1
      nameservers:
        addresses: [1.1.1.1, 8.8.8.8]
```

Apply it with `sudo netplan try`, which rolls back automatically unless you confirm within a time limit (so a mistake cannot lock you out of a remote machine), or `sudo netplan apply`.

**Firewalls:** `ufw` is a simple front end over **nftables/iptables**, the kernel's packet filter. In the cloud, **security groups** filter traffic **before** it reaches the instance, so a server-side check can look fine while packets never arrive.

---

## 6. NAT versus bridged networking (VMs and containers)

**NAT (Network Address Translation)** rewrites source or destination addresses and ports as packets pass a gateway, and keeps a table so replies can be translated back. It is how a whole home network shares one public IP, and how cloud instances in private subnets reach the internet through a **NAT gateway**.

```mermaid title="NAT: outbound works, inbound needs a forward"
flowchart LR
  VM["VM 192.168.122.10"] -->|"request"| H["Host does NAT, records the mapping"]
  H -->|"source rewritten to the host's IP"| S["Internet server"]
  S -->|"reply to the host's IP"| H
  H -->|"translated back"| VM
  X["New connection from outside"] -.->|"no mapping: dropped"| H
```

Replies find their way back because the host remembers each outgoing connection. A **new** connection from outside has no entry in that table, so it goes nowhere unless you add a **port forward**.

|                          | **NAT**                                                                                                                                  | **Bridged**                                                                                                  |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Idea                     | The VM or container sits **behind the host**, in a private subnet, and its traffic leaves **using the host's IP**, with ports translated | The VM or container gets **its own address on the same LAN** as the host, as if plugged into the same switch |
| Outbound traffic         | Works                                                                                                                                    | Works                                                                                                        |
| **Inbound** from outside | **Not reachable** unless you set **port forwarding** (`-p 8080:80`)                                                                      | **Directly reachable** by its own IP                                                                         |
| Address                  | Private (for example `192.168.122.x` for libvirt, `172.17.x.x` for Docker's default bridge)                                              | From the LAN's DHCP                                                                                          |
| Use                      | Default for VMs and Docker, simple and isolated                                                                                          | When the VM must be a first-class network citizen                                                            |
| WSL 2                    | **NAT** by default, `mirrored` mode optional (Lesson 8.5)                                                                                |                                                                                                              |

**Docker** default networking: a bridge (`docker0`), NAT for outbound, and `-p host:container` publishing for inbound.

---

## 7. Troubleshooting ladder

When "I can't reach X", climb the layers from the bottom. Stop at the first step that fails: that is your layer.

1. **Link and address:** `ip addr`. Is the interface up, with an IP?
2. **Local network and gateway:** `ip route`, then `ping <gateway>`.
3. **Beyond the gateway:** `ping 8.8.8.8` (an address, so DNS is not involved).
4. **DNS:** `dig example.com`. If pinging an address works but names fail, DNS is the problem.
5. **Port:** `nc -zv host 443`, `curl -v`. Refused or timed out?
6. **Firewall and security groups:** `sudo ufw status`, `sudo nft list ruleset`, the cloud's security group rules.
7. **The service itself:** on the server, `sudo ss -tlnp`, `systemctl status`, and its logs.

(Some networks block `ping`. A failed ping alone does not prove a host is down.)

---

## 8. Tell it like this (about 60 seconds)

> "An IP address identifies a host and a port identifies a service on it, so a connection is source and destination IP and port plus protocol. CIDR writes the network size, so a `/24` has 256 addresses, 254 usable, and the gateway handles anything outside the subnet. TCP gives reliable connections with a handshake, UDP is connectionless, like DNS lookups. DNS resolves names to addresses through the local stub resolver, `systemd-resolved` on Ubuntu, then a recursive resolver. For VMs and containers, NAT hides them behind the host, so outbound works and inbound needs port forwarding, while bridged gives them an address on the LAN. I'd use `ip addr`, `ip route`, `ss -tlnp`, `dig` and `curl` to troubleshoot."

---

## 9. Self-test

<details>
<summary>1. How many addresses in a <code>/24</code>? A <code>/16</code>?</summary>

256 (254 usable) and 65,536 (65,534 usable).
</details>

<details>
<summary>2. Which block is <code>192.168.5.130/26</code> in?</summary>

`192.168.5.128/26`: hosts `.129` to `.190`, broadcast `.191`.
</details>

<details>
<summary>3. TCP vs UDP?</summary>

TCP is connection-oriented, reliable and ordered, with a handshake. UDP is connectionless, with no delivery guarantees and less overhead.
</details>

<details>
<summary>4. "Connection refused" vs "timed out"?</summary>

Refused: a reply came back saying no, usually because the host was reached and nothing listens on the port (or a firewall rejects). Timed out: no reply at all (dropped by a firewall, wrong route, or host down).
</details>

<details>
<summary>5. What identifies a connection?</summary>

The 5-tuple: protocol, source IP and port, destination IP and port.
</details>

<details>
<summary>6. NAT vs bridged?</summary>

NAT: behind the host's IP, outbound works, inbound needs port forwarding. Bridged: its own address on the LAN, directly reachable.
</details>

<details>
<summary>7. Where does Ubuntu configure networking?</summary>

Netplan YAML in `/etc/netplan`, applied with `netplan try` or `netplan apply`, rendered by systemd-networkd or NetworkManager.
</details>

<details>
<summary>8. How do you see what is listening?</summary>

`ss -tlnp` (with `sudo` to see every process name).
</details>

<details>
<summary>9. A host with address <code>10.0.1.25/24</code> sends to <code>10.0.2.7</code>. Directly, or via the gateway? Why?</summary>

Via the gateway. A `/24` means the first three octets are the network part. `10.0.2` differs from `10.0.1`, so the destination is outside the subnet.
</details>

<details>
<summary>10. <code>ping 8.8.8.8</code> works, but <code>ping example.com</code> fails with a name error. Which layer is broken, and what do you check?</summary>

Name resolution (DNS). Routing and the internet path are fine, since the address works. Check `resolvectl status`, `/etc/resolv.conf`, and query with `dig example.com`.
</details>

<details>
<summary>11. You added <code>10.0.0.5 db.local</code> to <code>/etc/hosts</code>. <code>dig db.local</code> finds nothing, but <code>ping db.local</code> works. Is the entry broken?</summary>

No. `dig` talks to DNS servers directly and ignores `/etc/hosts`. `ping` uses the system resolver, which reads `/etc/hosts` first. Test with `getent hosts db.local`.
</details>

## 10. Summary

IP addresses identify hosts, CIDR sets the network size (`/24` = 256 addresses), the default gateway routes anything outside the subnet, ports select programs, and a connection is a 5-tuple. TCP is reliable and connected, UDP is connectionless. DNS resolves names through `/etc/hosts`, then a stub resolver, then recursive and authoritative servers. "Refused" means a reply said no; "timed out" means no reply. VMs and containers use NAT (outbound only, port forwarding for inbound) or bridged networking. Troubleshoot layer by layer with `ip`, `ss`, `ping`, `dig` and `curl`.
