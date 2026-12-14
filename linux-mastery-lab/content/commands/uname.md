---
name: uname
category: System information
summary: Print the name, version and hardware architecture of the running kernel.
synopsis: uname [OPTION]...
package: coreutils
level: beginner
related: hostname, lscpu, uptime, dmesg
lessons: linux-foundations/kernel-vs-shell, linux-foundations/boot-process-and-init, memory-and-cpu/monitoring-cpu-and-memory
tags: kernel, version, architecture, system information
---

## In one sentence

`uname` ("Unix name") asks the kernel about itself: its name, the release that is **running right
now**, the machine's architecture and the host name.

## How to think about it

`uname` answers questions about the **kernel**, not about the distribution. Ubuntu, Fedora and Debian
all report `Linux` as the kernel name; to learn which distribution and version you are on, read
`/etc/os-release` instead.

| You want to know            | Command    | Example answer        |
| --------------------------- | ---------- | --------------------- |
| The kernel's name           | `uname -s` | `Linux`               |
| Which kernel is **running** | `uname -r` | `6.8.0-45-generic`    |
| The CPU architecture        | `uname -m` | `x86_64` or `aarch64` |
| The machine's network name  | `uname -n` | `web01`               |
| Everything at once          | `uname -a` | One long line         |

The release and host name in the table are examples; yours will differ.

> **Key idea** `uname -r` tells the truth about the kernel in memory. Installing a new kernel package
> changes nothing here until you reboot.

## Options you will actually use

| Option | What it does                                             |
| ------ | -------------------------------------------------------- |
| `-a`   | Print all the fields below in one line                   |
| `-s`   | Kernel name (the default with no options)                |
| `-r`   | Kernel release, the version string of the running kernel |
| `-v`   | Kernel version: the build number and date                |
| `-m`   | Machine hardware name (architecture)                     |
| `-n`   | Network node name (host name)                            |
| `-o`   | Operating system: `GNU/Linux`                            |

## Examples

### Check which kernel is running

```bash
$ uname -r
6.8.0-45-generic
```

The number is an example. On Ubuntu, the `-generic` suffix names the kernel flavour.

### Print the full line

```bash
$ uname -a
Linux web01 5.15.0-91-generic #101-Ubuntu SMP Tue Nov 14 13:30:08 UTC 2023 x86_64 x86_64 x86_64 GNU/Linux
```

Kernel name, host name, release, build version and date, then architecture fields and `GNU/Linux`.
Your values will differ.

### Pick the right download for this CPU

```bash
$ uname -m
aarch64
```

`x86_64` means 64-bit Intel or AMD; `aarch64` means 64-bit ARM, as on Graviton cloud instances or a
Raspberry Pi running a 64-bit system.

### Combine fields for a script

```bash
$ echo "Running $(uname -s) $(uname -r) on $(uname -m)"
```

### Find the distribution, which uname does not show

```bash
$ grep PRETTY_NAME /etc/os-release
PRETTY_NAME="Ubuntu 24.04.1 LTS"
```

The exact release will differ.

## Common mistakes

- **Expecting a new kernel after `apt upgrade`.** The new kernel is installed on disk, but `uname -r`
  shows the old one until you reboot.
- **Using uname to find the Ubuntu version.** It reports the kernel. Use `/etc/os-release` or
  `lsb_release -a`.
- **Trusting uname inside a container.** Containers share the host's kernel, so `uname -r` shows the
  **host's** kernel, not anything from the container image.
- **Relying on `-p` and `-i`.** The manual marks the processor and hardware-platform fields as
  non-portable; use `-m`.

> **Try it** In the [playground](/playground), run `uname`, `uname -r`, `uname -m` and `uname -a`.
> Match each part of the `-a` line with the single-field answers.

## Good to know

- The same values are readable as files: `/proc/sys/kernel/osrelease` holds the release and
  `/proc/version` a longer description.
- `uname -n` and `hostname` usually print the same name; `hostname` can also set it.
