---
name: ss
category: Networking
summary: List network sockets: which ports are listening, which connections are open, and which process owns them.
synopsis: ss [options] [ FILTER ]
package: iproute2
level: intermediate
related: ip, ping, curl, ssh, systemctl
lessons: networking-and-ssh/networking-basics, networking-and-ssh/ssh
tags: network, ports, sockets, tcp, udp, troubleshooting
---

## In one sentence

`ss` ("socket statistics") shows the machine's network **sockets**: the ports services listen on and
the connections currently open, optionally with the process behind each one.

## How to think about it

A **socket** is one end of a network conversation, identified by an address and a **port**. A server
program **listens** on a port (SSH on 22, a web server on 80 and 443); each client that connects
creates an **established** connection.

`ss` replaces the older `netstat`. The letters most people type together, `ss -tlnp`, read as a
sentence:

| Letter | Meaning                                                     |
| ------ | ----------------------------------------------------------- |
| `t`    | TCP sockets                                                 |
| `l`    | Only **listening** sockets                                  |
| `n`    | **Numeric**: show `22`, not `ssh`, and do not look up names |
| `p`    | Show the **process** that owns each socket                  |

The local address in the output tells you **who can connect**:

| Listening on                                | Reachable from        |
| ------------------------------------------- | --------------------- |
| `0.0.0.0:PORT` or `[::]:PORT` (or `*:PORT`) | Any network interface |
| `127.0.0.1:PORT` or `[::1]:PORT`            | This machine only     |

> **Key idea** "Connection refused" means nothing is listening. `ss -tlnp` on the server tells you in
> one line whether the service is listening, on which port, and on which address.

## Options you will actually use

| Option        | What it does                                                      |
| ------------- | ----------------------------------------------------------------- |
| `-t` / `-u`   | TCP / UDP sockets                                                 |
| `-l`          | Listening sockets only                                            |
| `-a`          | All sockets, listening and established                            |
| `-n`          | Numeric ports and addresses                                       |
| `-p`          | Show the owning process (needs `sudo` for other users' processes) |
| `-s`          | Summary counts per protocol                                       |
| `state STATE` | Filter by state, for example `state established`                  |

## Examples

### What is listening on this machine?

```bash
$ sudo ss -tlnp
State  Recv-Q Send-Q Local Address:Port Peer Address:Port Process
LISTEN 0      128          0.0.0.0:22        0.0.0.0:*     users:(("sshd",pid=812,fd=3))
LISTEN 0      4096   127.0.0.53%lo:53        0.0.0.0:*     users:(("systemd-resolve",pid=601,fd=14))
```

An example; your sockets, PIDs and column spacing will differ. Here SSH accepts connections from
anywhere, while the DNS stub resolver listens only on loopback.

### Is anything using port 8080?

```bash
$ sudo ss -tlnp 'sport = :8080'
```

No line under the header means the port is free.

### Show open TCP connections

```bash
$ ss -tn state established
```

### Show connections to or from SSH

```bash
$ ss -o state established '( dport = :ssh or sport = :ssh )'
```

`-o` adds timer information; the filter in parentheses selects by destination or source port.

### Get a quick summary

```bash
$ ss -s
```

Counts of TCP, UDP and other sockets, with TCP broken down by state.

## Common mistakes

- **Running `-p` without `sudo`.** The `Process` column stays empty for sockets owned by other users,
  which looks like "no process".
- **Service works locally but not from outside.** It is listening on `127.0.0.1`. Change the service's
  bind address, not the firewall.
- **Forgetting `-l`.** `ss -tn` without `-l` lists established connections, not listening ports.
- **Forgetting `-n`.** Without it, ports are shown by name (`ssh`, `https`), which hides the number you
  are looking for.

> **Try it** The [playground](/playground) does not simulate `ss`. On a real Linux machine, run
> `sudo ss -tlnp` and identify which services listen on all interfaces and which on loopback only.

## Good to know

- `ss -tulnp` lists TCP and UDP listeners together.
- The same view from outside the machine needs a client: `nc -zv HOST PORT` or `curl -v`.
- In a container, `ss` shows the sockets of the container's own network namespace.
