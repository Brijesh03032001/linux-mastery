---
name: findmnt
category: Disks and storage
summary: Show mounted filesystems as a tree, or find the one a path lives on.
synopsis: findmnt [options] device|mountpoint
package: util-linux
level: intermediate
related: mount, lsblk, df, swapon
lessons: files-permissions-storage/storage-and-filesystems, processes-and-environment/script-permission-denied, linux-foundations/filesystem-hierarchy
tags: filesystems, mount options, noexec, fstab
---

## In one sentence

`findmnt` lists mounted filesystems as a readable tree, and answers precise questions such as "which
filesystem is this file on, and with which options?".

## How to think about it

Plain `mount` prints one long, hard-to-read line per filesystem. `findmnt` shows the same
information from the kernel's mount table in columns, as a tree that mirrors how mounts are nested:

```text
TARGET      SOURCE     FSTYPE  OPTIONS
/           /dev/sda3  ext4    rw,relatime
├─/boot/efi /dev/sda2  vfat    rw,relatime,...
└─/tmp      tmpfs      tmpfs   rw,nosuid,nodev,noexec
```

(An illustration; your tree, devices and options will differ.)

Its most useful trick is **`-T PATH`**: give it any file or directory and it prints the filesystem that
contains it. That is how you discover that a script cannot run because its directory is mounted
`noexec`.

> **Key idea** `findmnt -T PATH` answers "where does this path really live, and under which rules?".

## Options you will actually use

| Option       | What it does                                                  |
| ------------ | ------------------------------------------------------------- |
| (none)       | All mounted filesystems as a tree                             |
| `-T PATH`    | The filesystem that contains `PATH` (any file or directory)   |
| `-t TYPES`   | Only these filesystem types, for example `-t ext4,xfs`        |
| `-l`         | A flat list instead of a tree                                 |
| `-n`         | No header line                                                |
| `-o COLUMNS` | Choose columns, for example `-o TARGET,SOURCE,FSTYPE,OPTIONS` |
| `-s`         | Search `/etc/fstab` instead of the live mount table           |
| `--verify`   | Check `/etc/fstab` for errors                                 |

## Examples

### See everything that is mounted

```bash
$ findmnt
```

The tree starts at `/`; children are filesystems mounted inside their parent.

### Why will this script not run?

```bash
$ findmnt -T ~/Downloads/install.sh
```

If the `OPTIONS` column contains `noexec`, the kernel refuses to execute programs from that
filesystem, whatever the file's permissions say.

### List only the real disk filesystems

```bash
$ findmnt -t ext4,xfs,btrfs,vfat
```

### Check /etc/fstab before rebooting

```bash
$ sudo findmnt --verify
```

Reports problems such as a missing mount point or an unknown filesystem type, without mounting
anything.

### Print one value for a script

```bash
$ findmnt -n -o SOURCE /
```

Prints only the device behind the root filesystem.

## Common mistakes

- **`findmnt PATH` printing nothing.** Without `-T`, the argument must be a mount point or a device. To
  ask about any file or directory, use `-T`.
- **Trusting `/etc/fstab` as the current state.** fstab says what _should_ be mounted at boot;
  `findmnt` without `-s` shows what _is_ mounted now.
- **Reading a mount option as a file permission.** `noexec` or `ro` on the filesystem overrides what
  `chmod` allows on the file.

> **Try it** In the [playground](/playground), run `findmnt`, then `findmnt -l`, then
> `findmnt -T /etc/passwd` and `findmnt -t tmpfs`. Which filesystem holds `/etc`?

## Good to know

- `findmnt --df` (`-D`) prints a `df`-like view with sizes.
- `findmnt` reads `/proc/self/mountinfo`, the kernel's own record of the mounts your process can see.
