---
name: dig
category: Networking
summary: Query DNS servers directly and show exactly what they answer.
synopsis: dig [@server] [-b address] [-c class] [-f filename] [-k filename] [-m] [-p port#] [-q name] [-t type] [-v] [-x addr] [-y [hmac:]name:key] [ [-4] | [-6] ] [name] [type] [class] [queryopt...]
package: bind9-dnsutils
level: intermediate
related: ping, curl, ip, ss
lessons: networking-and-ssh/networking-basics
tags: dns, name resolution, network, troubleshooting
---

## In one sentence

`dig` ("domain information groper") asks a DNS server a question, such as "what is the address of
example.com?", and prints the full answer, so you can see what DNS really says.

## How to think about it

**DNS** turns names into data. The data comes in **records** of different types:

| Type         | Holds                                                      |
| ------------ | ---------------------------------------------------------- |
| `A` / `AAAA` | An IPv4 / IPv6 address                                     |
| `CNAME`      | "This name is an alias of that name"                       |
| `MX`         | The mail servers for a domain                              |
| `TXT`        | Free text, used for domain verification and email policies |
| `NS`         | The name servers responsible for a domain                  |
| `PTR`        | Reverse lookup: the name for an address                    |

By default `dig` asks for an `A` record, using the DNS server in `/etc/resolv.conf`. On Ubuntu that
is usually `127.0.0.53`, the local **systemd-resolved** stub, which forwards the question to the real
servers. Each answer carries a **TTL** (time to live): how many seconds it may be cached.

> **Key idea** `dig` talks DNS and nothing else. It ignores `/etc/hosts`, which other programs also
> use, so it shows what the DNS servers say, not necessarily what your browser will do.

## Options you will actually use

| Option                | What it does                                      |
| --------------------- | ------------------------------------------------- |
| `TYPE` after the name | Ask for this record type: `dig example.com MX`    |
| `+short`              | Print only the answer values                      |
| `@SERVER`             | Ask this DNS server instead of the default        |
| `-x ADDR`             | Reverse lookup: the name for an IP address        |
| `+noall +answer`      | Show only the answer section, in full record form |
| `+trace`              | Follow the delegation from the root servers down  |
| `-4` / `-6`           | Use IPv4 / IPv6 to reach the server               |

## Examples

### Get an address, short form

```bash
$ dig +short example.com
192.0.2.80
```

The address shown is a documentation example; the real answer will differ.

### Read the full answer record

```bash
$ dig +noall +answer example.com
example.com.		3600	IN	A	192.0.2.80
```

Name, TTL in seconds, class (`IN` for internet), type and value. The TTL and address are examples.

### Find a domain's mail servers

```bash
$ dig +short example.com MX
```

Each line is a preference number and a server name; lower numbers are tried first.

### Compare two DNS servers

```bash
$ dig +short @192.0.2.53 www.example.com
$ dig +short @198.51.100.53 www.example.com
```

If two servers disagree, one may be caching an old answer until its TTL runs out. (Both server
addresses are examples.)

### Reverse lookup

```bash
$ dig -x 192.0.2.80 +short
```

### Follow the chain of delegation

```bash
$ dig +trace example.com
```

Shows the root servers, then the servers for `.com`, then the domain's own servers, each step of
the resolution.

## Common mistakes

- **Expecting dig to see `/etc/hosts`.** It does not. To test what programs on the machine actually
  resolve, use `getent hosts NAME`.
- **Forgetting caches.** After you change a record, resolvers keep the old answer until the TTL
  expires. Query the domain's authoritative server with `@` to see the new value.
- **Reading an empty `+short` as an error.** No output means the name exists but has no record of that
  type, or does not exist. Run without `+short` and read the `status:` field (`NOERROR`, `NXDOMAIN`).
- **`dig: command not found`.** Install it with `sudo apt install bind9-dnsutils`.

> **Try it** The [playground](/playground) has no network, so try `dig` on a real Linux machine: run
> `dig example.com`, find the `status:` and the `ANSWER SECTION`, then repeat with `+short` and with
> `MX`.

## Good to know

- `resolvectl query NAME` asks systemd-resolved directly and shows which interface's DNS server was
  used.
- `nslookup` and `host` are simpler tools for the same job; `dig`'s output is the most complete.
