---
name: lsblk
category: Disks and storage
summary: List disks and partitions as a tree, with sizes, filesystems and mount points.
synopsis: lsblk [options] [device...]
package: util-linux
level: intermediate
related: df, mount, findmnt, du, swapon
lessons: files-permissions-storage/storage-and-filesystems, memory-and-cpu/monitoring-cpu-and-memory
tags: disks, partitions, block devices, uuid, storage
---

## In one sentence

`lsblk` ("list block devices") draws every disk, its partitions and anything stacked on them as a
tree, with the size of each and where it is mounted.

## How to think about it

A **block device** is storage the kernel reads and writes in fixed-size blocks: a whole disk
(`/dev/sda`, `/dev/nvme0n1`), a partition of it (`/dev/sda1`, `/dev/nvme0n1p1`), or a virtual layer
such as an LVM volume. Storage is built as a chain:

```text
disk  →  partition  →  filesystem  →  mount point
sda      sda2          ext4            /
```

`lsblk` shows the first two links and, with `-f`, the third and fourth. [`df`](/commands/df) starts
from the other end: it lists only what is **mounted** and how full it is. `lsblk` also shows disks
that are attached but not mounted, which is exactly what you need after adding a new volume.

> **Key idea** Before you format or mount anything, run `lsblk -f`. A device that already shows an
> `FSTYPE` holds a filesystem, and probably data.

## Options you will actually use

| Option       | What it does                                                            |
| ------------ | ----------------------------------------------------------------------- |
| `-f`         | Add filesystem columns: type, label, **UUID**, available space and use% |
| `-o COLUMNS` | Choose the columns, for example `-o NAME,SIZE,FSTYPE,MOUNTPOINTS`       |
| `-p`         | Print full device paths (`/dev/sda1` instead of `sda1`)                 |
| `-d`         | Whole disks only, without their partitions                              |
| `-e 7`       | Exclude devices with major number 7 (loop devices, such as snaps)       |
| `-b`         | Sizes in bytes, for scripts                                             |
| `-J`         | JSON output                                                             |

## Examples

### See the storage tree

```bash
$ lsblk
NAME   MAJ:MIN RM  SIZE RO TYPE MOUNTPOINTS
sda      8:0    0   50G  0 disk
├─sda1   8:1    0    1M  0 part
├─sda2   8:2    0  513M  0 part /boot/efi
└─sda3   8:3    0 49.5G  0 part /
sdb      8:16   0  100G  0 disk
```

Your devices and sizes will differ. Here `sdb` is attached but has no partitions and is not mounted.

### Check for filesystems and UUIDs before mounting

```bash
$ lsblk -f
```

`FSTYPE` empty means no filesystem was found. The `UUID` column gives the stable identifier to use in
`/etc/fstab`.

### Hide the snap loop devices

```bash
$ lsblk -e 7
```

On Ubuntu every snap is mounted from a loop device, which clutters the list.

### List only the disks, with their models

```bash
$ lsblk -d -o NAME,SIZE,TYPE,MODEL
```

### Get full paths for a script

```bash
$ lsblk -p -o NAME,SIZE,MOUNTPOINTS /dev/sda
```

## Common mistakes

- **Formatting the wrong device.** `sdb` today can be `sdc` after a reboot or a new disk. Identify the
  disk by size, model and `lsblk -f`, and refer to filesystems by UUID.
- **Reading SIZE as free space.** `SIZE` is the device's capacity. For how full a mounted filesystem
  is, use `df -h` (or the `FSUSE%` column of `lsblk -f`).
- **Expecting a grown disk to grow the filesystem.** After enlarging a cloud volume, `lsblk` shows the
  bigger disk, but the partition and filesystem must be grown too (for example `growpart` then
  `resize2fs`).
- **Expecting the old `MOUNTPOINT` column.** Recent versions show `MOUNTPOINTS` (plural), because one
  device can be mounted in several places.

> **Try it** The [playground](/playground) does not simulate `lsblk`. On a real Linux machine (or a VM),
> run `lsblk`, then `lsblk -f`, and match each mounted partition with a line of `df -h`.

## Good to know

- `TYPE` tells you what each node is: `disk`, `part`, `lvm`, `crypt`, `loop`, `rom`.
- `RM` 1 marks removable media; `RO` 1 marks a read-only device.
- `blkid` prints UUIDs and types too, straight from the devices.
