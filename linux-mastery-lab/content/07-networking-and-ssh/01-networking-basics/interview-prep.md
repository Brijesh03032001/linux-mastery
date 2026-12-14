# Interview Prep: Networking Basics (supports Q10, Q14, Q15)

**Q. What is CIDR? How many addresses in a /24?**
Classless Inter-Domain Routing notation `address/prefix`. The prefix is the number of network bits. A /24 has 2^8 = 256 addresses, 254 usable hosts in a traditional subnet.

**Q. What is a default gateway?**
The router used for destinations outside your subnet.

**Q. What is the difference between TCP and UDP?**
TCP: connection-oriented, three-way handshake, reliable and ordered delivery. UDP: connectionless, no guarantees, low overhead (DNS, streaming).

**Q. What is a port?**
A 16-bit number selecting a service on a host. 22 SSH, 80 HTTP, 443 HTTPS, 53 DNS. Ports below 1024 are well-known and need privilege to bind.

**Q. How does DNS resolution work?**
The program asks the local stub resolver (`systemd-resolved` on Ubuntu). It checks cache, then asks a recursive resolver, which walks root, TLD and authoritative servers. Answers are cached for the TTL.

**Q. How do you check what's listening on a server?**
`ss -tlnp`.

**Q. How do you check DNS?**
`dig name`, `resolvectl status`, `getent hosts name`, and `/etc/hosts` for local overrides.

**Q. NAT vs bridged networking for a VM?**
NAT puts the VM behind the host's IP: outbound works, inbound needs port forwarding. Bridged gives the VM its own LAN address, directly reachable.

**Q. How does Docker networking work by default?**
A bridge (`docker0`) with private addresses, NAT for outbound traffic, and `-p host:container` to publish ports inbound.

**Q. "Connection refused" vs "connection timed out".**
Refused: the host answered, nothing listens there. Timed out: no answer, usually a firewall, security group, or routing problem.

**Q. How do you troubleshoot "can't reach a server"?**
Climb layers: `ip addr`, `ip route` and ping the gateway, ping an external IP, check DNS with `dig`, test the port with `nc` or `curl`, check firewalls and security groups, then the service with `ss -tlnp` and logs.

**Q. How do you configure a static IP on Ubuntu?**
Edit a YAML in `/etc/netplan/`, then `sudo netplan try` or `apply`.

**Q. What are the private IPv4 ranges?**
`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`.

**Q. What is `169.254.169.254`?**
The link-local metadata endpoint used by cloud platforms.

**Q. What is `ifconfig`'s modern replacement?**
`ip addr`, `ip route`, `ip link`, and `ss` for `netstat`.

## Traps

"/24 has 255 hosts." · "NAT instances are reachable from outside." · "Refused equals timed out."
