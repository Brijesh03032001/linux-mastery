---
name: ip
category: Networking
summary: Show and change network interfaces, IP addresses, routes and neighbours.
synopsis: ip [ OPTIONS ] OBJECT { COMMAND | help }
package: iproute2
level: beginner
related: ss, ping, dig, curl, hostname
lessons: networking-and-ssh/networking-basics
tags: network, ip address, routing, interfaces
---

## In one sentence

`ip` is the one modern tool for the network setup of a Linux machine: which interfaces exist, which
addresses they have, and where packets are routed.

## How to think about it

Older Linux used a different command for each job: `ifconfig` for interfaces and addresses, `route`
for the routing table, `arp` for neighbours. `ip` (from the **iproute2** package) replaces them all,
with one pattern:

```text
ip  [options]  OBJECT  COMMAND
ip  -br        addr    show
```

| Object (short form) | What it manages                                                        | Replaces   |
| ------------------- | ---------------------------------------------------------------------- | ---------- |
| `link` (`l`)        | Network interfaces: up/down, MAC address, MTU                          | `ifconfig` |
| `addr` (`a`)        | IP addresses on interfaces                                             | `ifconfig` |
| `route` (`r`)       | The routing table, including the **default gateway**                   | `route`    |
| `neigh` (`n`)       | The neighbour (ARP/NDP) table: IP-to-MAC mappings on the local network | `arp`      |

`show` is the default command, so `ip a` is the same as `ip addr show`. Reading needs no privileges;
changing anything needs `sudo`.

> **Key idea** Changes made with `ip` take effect at once and are **lost at reboot**. On Ubuntu, the
> permanent configuration lives in Netplan (`/etc/netplan/*.yaml`).

## Options you will actually use

| Option           | What it does                                                |
| ---------------- | ----------------------------------------------------------- |
| `addr` / `a`     | Show interfaces and their addresses                         |
| `route` / `r`    | Show the routing table                                      |
| `link` / `l`     | Show interfaces and their state                             |
| `-br`            | Brief output: one line per interface                        |
| `-c`             | Colour the output                                           |
| `-4` / `-6`      | Only IPv4 / only IPv6                                       |
| `-s`             | Add statistics (packets, errors, drops)                     |
| `route get ADDR` | Show which route and interface a packet to `ADDR` would use |

## Examples

### What addresses does this machine have?

```bash
$ ip -br addr
lo               UNKNOWN        127.0.0.1/8 ::1/128
enp0s3           UP             192.0.2.10/24 2001:db8::10/64
```

Interface name, state and addresses with their prefix length. Names and addresses are examples; yours
will differ.

### Where is the default gateway?

```bash
$ ip route
default via 192.0.2.1 dev enp0s3 proto dhcp src 192.0.2.10 metric 100
192.0.2.0/24 dev enp0s3 proto kernel scope link src 192.0.2.10
```

The `default` line names the router that receives every packet with no more specific route. Values
are examples.

### Which way would a packet go?

```bash
$ ip route get 198.51.100.7
```

Prints the route, the outgoing interface and the source address the kernel would use, without sending
anything.

### Look for errors and drops on an interface

```bash
$ ip -s link show enp0s3
```

### Add an address temporarily

```bash
$ sudo ip addr add 192.0.2.50/24 dev enp0s3
```

Useful for a test. It disappears at reboot or when the network service reconfigures the interface.

### Bring an interface down and up

```bash
$ sudo ip link set enp0s3 down
$ sudo ip link set enp0s3 up
```

## Common mistakes

- **Expecting changes to survive a reboot.** `ip` changes only the running kernel's state. Put
  permanent settings in Netplan and apply them with `sudo netplan apply`.
- **Taking down the interface you are connected through.** Over SSH, `ip link set ... down` cuts your
  own session. Use a console, or `sudo netplan try`, which rolls back if you lose connectivity.
- **Looking for `ifconfig`.** It belongs to the old `net-tools` package, which recent Ubuntu releases do
  not install by default. Learn `ip`.
- **Forgetting the prefix length.** `ip addr add 192.0.2.50 dev ...` without `/24` adds a `/32`, a
  single-host address with no subnet route.

> **Try it** The [playground](/playground) does not simulate `ip`. On a real Linux machine, run
> `ip -br addr`, `ip route` and `ip route get` followed by any address. Note which interface and
> gateway your traffic uses.

## Good to know

- `ip -j addr` prints JSON, convenient for scripts (`ip -j addr | jq`).
- Interface names such as `enp0s3` or `ens5` are "predictable names" derived from the hardware
  location; `eth0` is the older style.
- `ip neigh` shows the IP-to-MAC table; a `FAILED` entry for the gateway points at a local network
  problem.
