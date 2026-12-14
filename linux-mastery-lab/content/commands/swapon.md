---
name: swapon
category: Disks and storage
summary: Enable swap space on a file or partition, or show the swap areas in use.
synopsis: swapon [options] [specialfile...]
package: mount (util-linux)
level: intermediate
related: free, vmstat, mount, lsblk, findmnt
lessons: memory-and-cpu/virtual-memory-and-swap
tags: swap, memory, storage
---

## In one sentence

`swapon` tells the kernel it may use a file or partition as **swap**, overflow space on disk for memory
pages; `swapon --show` lists the swap areas already in use.

## How to think about it

**Swap** is disk space the kernel uses when RAM runs short. It moves **anonymous** memory pages (heap
and stack data that has no file behind it) out to swap, freeing RAM, and reads them back when they are
needed. Swap is a safety net: far slower than RAM, but better than the out-of-memory killer ending
a process.

A swap area is either a **partition** or an ordinary **file** (Ubuntu's installer usually creates a
file called `/swap.img`). Before use it must be formatted with `mkswap`, then switched on:

| Step                 | Command                                               |
| -------------------- | ----------------------------------------------------- |
| Create the space     | `fallocate` (or `dd`) for a file, or a partition tool |
| Format it as swap    | `mkswap`                                              |
| Start using it       | `swapon`                                              |
| Keep it after reboot | A line in `/etc/fstab`                                |
| Stop using it        | `swapoff`                                             |

> **Key idea** `swapon` affects the running system only. Without an `/etc/fstab` entry, the swap area
> is not used after the next reboot.

## Options you will actually use

| Option             | What it does                                                     |
| ------------------ | ---------------------------------------------------------------- |
| `--show`           | List active swap areas with name, type, size, use and priority   |
| `FILE` or `DEVICE` | Enable this swap area                                            |
| `-a`               | Enable every swap area listed in `/etc/fstab`                    |
| `-p N`             | Give the area priority `N`; higher-priority areas are used first |
| `-v`               | Verbose: say what is being done                                  |

## Examples

### What swap does this machine have?

```bash
$ swapon --show
NAME      TYPE SIZE USED PRIO
/swap.img file   2G   0B   -2
```

Your values will differ. No output at all means no swap is active.

### Add a 2 GiB swap file

```bash
$ sudo fallocate -l 2G /swapfile
$ sudo chmod 600 /swapfile
$ sudo mkswap /swapfile
$ sudo swapon /swapfile
```

The file must be readable only by root, because swap can contain any program's memory.

### Make it permanent

```bash
$ echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

Then check the line with `findmnt --verify` (or `swapon -a`, which enables everything in fstab).

### Confirm the kernel is using it

```bash
$ free -h
```

The `Swap:` line now includes the new space.

### Turn a swap file off

```bash
$ sudo swapoff /swapfile
```

The kernel first moves every page in it back to RAM, which needs enough free memory.

## Common mistakes

- **World-readable swap files.** `swapon` warns about insecure permissions on a file that others can
  read. Use `chmod 600`.
- **Skipping `mkswap`.** `swapon` refuses a file that does not have a swap signature.
- **Forgetting fstab.** The swap works until the next reboot, then silently disappears.
- **`fallocate` on some filesystems.** On filesystems where `fallocate` leaves holes (older XFS, or
  Btrfs without special setup), the kernel rejects the file; create it with `dd if=/dev/zero` instead.
- **Treating swap as extra RAM.** If `vmstat` shows constant `si`/`so` traffic, the machine needs more
  memory or fewer processes, not more swap.

> **Try it** In the [playground](/playground), run `swapon --show` and `free -h` (no output and `0B`
> mean no swap yet). Then create one: `sudo fallocate -l 512M /swapfile`, `sudo chmod 600 /swapfile`,
> `sudo mkswap /swapfile`, `sudo swapon /swapfile`, and run `swapon --show` and `free -h` again.

## Good to know

- How eagerly the kernel swaps is tuned by `vm.swappiness` (`sysctl vm.swappiness`; the default is 60).
- `cat /proc/swaps` shows the same table as `swapon --show`, straight from the kernel.
