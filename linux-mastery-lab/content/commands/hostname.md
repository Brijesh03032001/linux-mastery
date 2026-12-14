---
name: hostname
category: System information
summary: Show or temporarily set the system's host name, and list its IP addresses.
synopsis: hostname [-a|--alias] [-d|--domain] [-f|--fqdn|--long] [-A|--all-fqdns] [-i|--ip-address] [-I|--all-ip-addresses] [-s|--short] [-y|--yp|--nis]
package: hostname
level: beginner
related: uname, ip, systemctl, ssh
lessons:
tags: hostname, network, system information
---

## In one sentence

`hostname` prints the name this machine calls itself, and with options shows its full domain name or
its IP addresses.

## How to think about it

The **host name** is a label the kernel keeps in memory, such as `web01`. It appears in your shell
prompt (`ana@web01:~$`), in log lines and in `uname -n`. Other machines do not learn it from the
kernel; they find you through DNS or `/etc/hosts`.

There are two places the name lives, and confusing them is the classic mistake:

| Place                        | Lasts                         | Changed by                                             |
| ---------------------------- | ----------------------------- | ------------------------------------------------------ |
| The kernel's copy, in memory | Until the next reboot         | `sudo hostname NEWNAME`                                |
| `/etc/hostname` on disk      | Across reboots (read at boot) | `sudo hostnamectl set-hostname NEWNAME` (changes both) |

A **fully qualified domain name** (FQDN) is the host name plus its domain, such as `web01.example.com`.
`hostname -f` asks the system's name lookup for it.

> **Key idea** To rename a machine for good on Ubuntu, use `hostnamectl set-hostname`. Plain
> `hostname NEWNAME` is forgotten at the next boot.

## Options you will actually use

| Option | What it does                                                    |
| ------ | --------------------------------------------------------------- |
| (none) | Print the host name                                             |
| `-s`   | The short name: everything before the first dot                 |
| `-f`   | The fully qualified domain name (FQDN)                          |
| `-I`   | All IP addresses of all network interfaces, without name lookup |
| `-i`   | The address(es) the host name resolves to, through name lookup  |
| `-A`   | All FQDNs of the machine                                        |

## Examples

### Print the name

```bash
$ hostname
web01
```

The name is an example.

### List the machine's IP addresses

```bash
$ hostname -I
192.0.2.10 2001:db8::10
```

Every address on every interface except loopback, separated by spaces; these documentation addresses
stand in for yours. For details per interface, use `ip -br addr`.

### Get the full domain name

```bash
$ hostname -f
web01.example.com
```

If no domain is configured, it prints the plain host name.

### Rename the machine permanently

```bash
$ sudo hostnamectl set-hostname web02
$ hostname
web02
```

`hostnamectl` updates the running name and `/etc/hostname`. Open a new terminal to see the new name
in your prompt.

### Change the name only until reboot

```bash
$ sudo hostname test-box
```

## Common mistakes

- **Renaming with `hostname` and expecting it to stick.** It changes only the kernel's copy. Use
  `hostnamectl set-hostname`, or edit `/etc/hostname`.
- **Forgetting `/etc/hosts`.** Ubuntu maps the host name to `127.0.1.1` in `/etc/hosts`. After a
  rename, update that line too, or `sudo` warns that it is unable to resolve the host.
- **Reading `hostname -i` as "my IP".** It resolves the name, and on Ubuntu that often gives
  `127.0.1.1` from `/etc/hosts`. Use `-I` for the interface addresses.
- **Running it without `sudo` to set a name.** Setting the name needs root; the command refuses.

> **Try it** In the [playground](/playground), run `hostname` and `uname -n` and compare. Then try
> `hostname lab2` (refused, you are not root), `sudo hostname lab2`, and `hostname` again.

## Good to know

- `hostnamectl` with no arguments prints the host name together with the operating system, kernel and
  hardware details.
- Cloud images often set the host name at first boot through cloud-init, which can override your
  change unless you configure cloud-init (`preserve_hostname: true`).
