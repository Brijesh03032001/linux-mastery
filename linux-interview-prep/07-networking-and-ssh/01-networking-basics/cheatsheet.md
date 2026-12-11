# Cheat Sheet: Networking Basics

![Layers](diagrams/cidr-and-layers.png)

## CIDR
Addresses = 2^(32 − prefix). Usable hosts = addresses − 2 (network and broadcast).

| CIDR | Mask | Addresses |
|---|---|---|
| /32 | 255.255.255.255 | 1 |
| /30 | .252 | 4 |
| /28 | .240 | 16 |
| **/24** | 255.255.255.0 | **256** (254 usable) |
| **/16** | 255.255.0.0 | **65,536** |
| /8 | 255.0.0.0 | 16,777,216 |

Example: `192.168.5.130/26` → block `192.168.5.128/26`, hosts .129–.190, broadcast .191.

## Special addresses
Private: `10/8`, `172.16/12`, `192.168/16`. `127.0.0.1` localhost. `169.254.169.254` cloud metadata. `0.0.0.0` any.

## Ports and protocols
22 SSH · 53 DNS · 80 HTTP · 443 HTTPS · 25 SMTP · 3306 MySQL · 5432 PostgreSQL. Below 1024 = privileged. **TCP** reliable, handshake. **UDP** connectionless. Connection = protocol + src IP:port + dst IP:port.

## DNS
App → stub resolver (`systemd-resolved`, 127.0.0.53) → recursive → root/TLD/authoritative → cached for TTL. Records: A, AAAA, CNAME, MX, TXT, NS, PTR. `/etc/hosts` first. Tools: `dig`, `resolvectl`, `getent hosts`.

## Tools

| Task | Command |
|---|---|
| Addresses | `ip addr` |
| Routes | `ip route` |
| Listeners | `ss -tlnp` |
| Reach | `ping`, `traceroute` |
| HTTP | `curl -v` |
| Port test | `nc -zv host port` |
| Capture | `tcpdump` |
| Config | Netplan `/etc/netplan/*.yaml`, `netplan try|apply` |
| Firewall | `ufw`, nftables; cloud security groups |

## NAT vs bridged
**NAT**: behind host IP, outbound OK, inbound needs port forwarding (Docker `-p`). **Bridged**: own LAN IP. WSL 2 = NAT (mirrored optional).

## Errors
Refused = reached, nobody listening. Timed out = no reply (firewall, route).

## Troubleshooting ladder
`ip addr` → gateway → external IP → `dig` → port → firewall → `ss -tlnp` on server.
