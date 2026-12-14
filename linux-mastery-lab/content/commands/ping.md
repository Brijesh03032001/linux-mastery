---
name: ping
category: Networking
summary: Check whether a host answers on the network and measure the round-trip time.
synopsis: ping [-aAbBdCDefhLnOqrRUvV46] [-c count] [-F flowlabel] [-i interval] [-I interface] [-l preload] [-m mark] [-M pmtudisc_option] [-N nodeinfo_option] [-w deadline] [-W timeout] [-p pattern] [-Q tos] [-s packetsize] [-S sndbuf] [-t ttl] [-T timestamp option] [hop...] {destination}
package: iputils-ping
level: beginner
related: ip, dig, curl, ss, ssh
lessons: networking-and-ssh/networking-basics
tags: network, icmp, connectivity, latency, troubleshooting
---

## In one sentence

`ping` sends small **ICMP echo request** packets to a host and reports each reply and how long it took,
the quickest test of "can I reach that machine at all?".

## How to think about it

**ICMP** is the network's own control and error protocol. An _echo request_ asks the other host to
send the packet straight back. Each reply proves that the path works in **both directions**, and the
time shows the **round-trip time** (RTT).

On Linux, `ping` keeps going until you press **Ctrl+C**, then prints a summary: packets sent, received,
the percentage lost, and minimum/average/maximum RTT.

Use it as a rung on the troubleshooting ladder, from near to far:

1. `ping` the **gateway** (from `ip route`): is the local network fine?
2. `ping` an **IP address** beyond it: is the route to the outside fine?
3. `ping` a **name**: does DNS work too?

> **Key idea** A reply proves the host is reachable. **No** reply does not prove it is down: many
> firewalls and cloud security groups drop ICMP.

## Options you will actually use

| Option      | What it does                                              |
| ----------- | --------------------------------------------------------- |
| `-c COUNT`  | Stop after `COUNT` packets (essential in scripts)         |
| `-i SECS`   | Wait `SECS` seconds between packets (default 1)           |
| `-W SECS`   | How long to wait for a reply                              |
| `-w SECS`   | Stop after `SECS` seconds, however many packets were sent |
| `-4` / `-6` | Use IPv4 only / IPv6 only                                 |
| `-n`        | Numeric output: do not look up names for addresses        |
| `-q`        | Quiet: print only the summary                             |

## Examples

### Send three pings and stop

```bash
$ ping -c 3 198.51.100.7
PING 198.51.100.7 (198.51.100.7) 56(84) bytes of data.
64 bytes from 198.51.100.7: icmp_seq=1 ttl=63 time=0.412 ms
64 bytes from 198.51.100.7: icmp_seq=2 ttl=63 time=0.401 ms
64 bytes from 198.51.100.7: icmp_seq=3 ttl=63 time=0.418 ms

--- 198.51.100.7 ping statistics ---
3 packets transmitted, 3 received, 0% packet loss, time 2003ms
rtt min/avg/max/mdev = 0.401/0.410/0.418/0.007 ms
```

An illustration with a documentation address; your times will differ. `icmp_seq` numbers each packet,
so a gap shows a lost one.

### Check the gateway first

```bash
$ ip route | grep default
$ ping -c 3 192.0.2.1
```

Use the address after `via` from the first command (here an example).

### Test name resolution and reachability together

```bash
$ ping -c 2 example.com
```

If this fails with a name error but pinging an IP address works, the problem is DNS.

### Use it in a script

```bash
$ if ping -c 1 -W 2 192.0.2.1 > /dev/null; then echo "reachable"; fi
```

`ping` exits with 0 when it got a reply and 1 when it got none.

### Force IPv6

```bash
$ ping -6 -c 3 example.com
```

## Common mistakes

- **Concluding a server is down because ping fails.** ICMP may be blocked. Test the real service:
  `curl -v`, `nc -zv HOST PORT` or `ssh`.
- **Concluding a service works because ping succeeds.** The host answers, but the web server or
  database on it may be stopped. Ping tests the network path, not a port.
- **Running ping without `-c` in a script.** It never ends on Linux.
- **Ignoring packet loss.** A few percent loss with good RTT often means a flaky link or Wi-Fi, which
  makes TCP connections slow even though "ping works".

> **Try it** The [playground](/playground) does not simulate `ping`, since it has no network. On a
> real Linux machine, find your gateway with `ip route`, ping it with `-c 3`, then ping a public name.
> Compare the average RTTs.

## Good to know

- The `ttl` value in each reply decreases by one at every router, so it hints at how many hops away the
  host is.
- To see the routers along the path, use `tracepath HOST` or `traceroute HOST`.
