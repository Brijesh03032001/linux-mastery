# Cheat Sheet: Networking Basics

![Layers](diagrams/cidr-and-layers.png)

## The big picture

**DNS** turns a name into an IP. The **IP address** finds the machine. The **port** finds the program. **TCP/UDP** carry the data. The **default gateway** handles anything outside your subnet.

## CIDR

Addresses = 2^(32 − prefix). Usable hosts = addresses − 2 (network and broadcast), except `/31` and `/32`.

| CIDR    | Mask            | Addresses  | Usable     |
| ------- | --------------- | ---------- | ---------- |
| /32     | 255.255.255.255 | 1          | 1          |
| /30     | 255.255.255.252 | 4          | 2          |
| /28     | 255.255.255.240 | 16         | 14         |
| **/24** | 255.255.255.0   | **256**    | **254**    |
| **/16** | 255.255.0.0     | **65,536** | 65,534     |
| /8      | 255.0.0.0       | 16,777,216 | 16,777,214 |

Method for `192.168.5.130/26`: 6 host bits → blocks of 64 (`.0 .64 .128 .192`) → block `.128`: network `.128`, hosts `.129`–`.190`, broadcast `.191`.

## Special addresses

Private: `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`. `127.0.0.1` localhost (loopback, `lo`). `169.254.169.254` cloud metadata. `0.0.0.0` any / all interfaces.

## Ports and protocols

| Port        | Service            |
| ----------- | ------------------ |
| 22          | SSH                |
| 25          | SMTP               |
| 53          | DNS                |
| 80 / 443    | HTTP / HTTPS       |
| 3306 / 5432 | MySQL / PostgreSQL |

Below 1024 = well-known, privileged to bind. Client source ports are ephemeral (32768–60999).
**TCP**: handshake SYN, SYN-ACK, ACK; reliable, ordered. **UDP**: connectionless, no guarantee. Connection = protocol + src IP:port + dst IP:port.

## Errors

| Message                   | Meaning                                                  |
| ------------------------- | -------------------------------------------------------- |
| Connection refused        | A reply said no: nothing listening (or firewall rejects) |
| Timed out                 | No reply: dropped by firewall, wrong route, host down    |
| Refused from outside only | Service bound to `127.0.0.1`, not `0.0.0.0`              |

## DNS

Program → `/etc/hosts` (per `/etc/nsswitch.conf`) → stub `systemd-resolved` (`127.0.0.53`) → recursive resolver → root → TLD → authoritative. Cached for the **TTL**.
Records: A, AAAA, CNAME, MX, TXT, NS, PTR. `dig` ignores `/etc/hosts`; `getent hosts name` does not.

## Tools

| Task            | Command                                                |
| --------------- | ------------------------------------------------------ |
| Addresses       | `ip addr`                                              |
| Routes, gateway | `ip route` (`default via ...`)                         |
| Listeners       | `sudo ss -tlnp`                                        |
| Connections     | `ss -tan`                                              |
| Reach           | `ping`, `tracepath`                                    |
| HTTP            | `curl -v`                                              |
| Port test       | `nc -zv host port`                                     |
| Capture         | `sudo tcpdump -i eth0 port 80`                         |
| DNS             | `dig`, `dig +short`, `resolvectl status`               |
| Config          | Netplan `/etc/netplan/*.yaml`, `netplan try` / `apply` |
| Firewall        | `ufw`, nftables; cloud security groups                 |

## NAT vs bridged

**NAT**: behind host IP; outbound OK; inbound needs port forwarding (Docker `-p host:container`). **Bridged**: own LAN IP, directly reachable. libvirt `192.168.122.x`, Docker `172.17.x.x`. WSL 2 = NAT (mirrored optional).

## Troubleshooting ladder (stop at the first failure)

1. `ip addr` 2. `ip route`, ping gateway 3. `ping 8.8.8.8` 4. `dig name` 5. `nc -zv` / `curl -v` 6. firewall, security group 7. on the server: `ss -tlnp`, `systemctl status`, logs.
