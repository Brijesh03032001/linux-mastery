---
name: mount
category: Disks and storage
summary: Attach a filesystem to a directory in the tree, or list what is mounted.
synopsis: mount [-fnrsvw] [-t fstype] [-o options] device mountpoint
package: mount (util-linux)
level: intermediate
related: findmnt, lsblk, df, swapon, sudo
lessons: files-permissions-storage/storage-and-filesystems, linux-foundations/filesystem-hierarchy, processes-and-environment/script-permission-denied
tags: filesystems, fstab, mount options, storage
---

## In one sentence

`mount` makes the filesystem on a device appear at a directory (the **mount point**), so its files can
be reached through the normal directory tree.

## How to think about it

Linux has no drive letters. There is **one tree** starting at `/`, and every filesystem is grafted onto
it at some directory. Mounting a USB stick at `/mnt/usb` means: "from now on, the path `/mnt/usb`
leads into the stick's filesystem".

```text
/            ← root filesystem (sda3)
├── home
├── mnt
│   └── usb  ← mount point: the stick's filesystem (sdb1) appears here
└── var
```

Three facts make everything else clear:

1. The mount point is an existing directory. Whatever was in it is **hidden**, not deleted, while
   something is mounted on it.
2. A mount done by hand lasts until `umount` or reboot. To mount at every boot, add a line to
   **`/etc/fstab`**.
3. **Mount options** set rules for the whole filesystem: `ro` (read-only), `noexec` (no programs may
   run from it), `nosuid`, `nodev`, `noatime`.

> **Key idea** Mounting does not copy anything. It changes where paths lead.

## Options you will actually use

| Option            | What it does                                                                       |
| ----------------- | ---------------------------------------------------------------------------------- |
| (none)            | List every mounted filesystem (`findmnt` shows the same, more readably)            |
| `-t TYPE`         | The filesystem type (`ext4`, `xfs`, `vfat`, `nfs`); usually detected automatically |
| `-o OPTIONS`      | Comma-separated mount options, such as `ro,noexec`                                 |
| `-o remount,OPTS` | Change the options of an already mounted filesystem                                |
| `-a`              | Mount everything listed in `/etc/fstab` that is not mounted yet                    |
| `--bind OLD NEW`  | Make a directory visible at a second place                                         |

## Examples

### Mount a data disk

```bash
$ sudo mkdir -p /data
$ sudo mount /dev/sdb1 /data
$ df -h /data
```

The device name is an example; check yours with `lsblk -f` first.

### Mount read-only

```bash
$ sudo mount -o ro /dev/sdb1 /mnt/evidence
```

Useful for disks you must not change, such as a recovered drive.

### Switch the root filesystem back to read-write

```bash
$ sudo mount -o remount,rw /
```

A common step in recovery mode, where `/` starts read-only.

### Test /etc/fstab before you reboot

```bash
$ sudo mount -a
```

Mounts every fstab entry that is not mounted yet and reports errors now, instead of at the next boot.

### Unmount it again

```bash
$ sudo umount /data
```

Note the spelling: `umount`, without the first "n".

## Common mistakes

- **Mounting over a directory that holds files.** They disappear from view until you unmount. Mount
  on an empty directory.
- **A manual mount that vanishes after reboot.** Add the filesystem to `/etc/fstab`, identified by
  `UUID=` from `lsblk -f`, because names like `/dev/sdb1` can change.
- **A broken fstab line.** A wrong entry can drop the next boot into emergency mode. Always test with
  `sudo mount -a`, and add `nofail` for disks the system can boot without.
- **"target is busy" when unmounting.** A process has a file open there, or a shell is `cd`'d into it.
  Find it with `sudo lsof +f -- /data` or `fuser -vm /data`.
- **Running `mkfs` to "make it mountable".** If the disk already has data, `mkfs` destroys access to
  it. Check `lsblk -f` first.

> **Try it** In the [playground](/playground), run `mount | head`, then `mount -t ext4` to list only
> ext4 filesystems, and `findmnt /` to see the root filesystem in a table.

## Good to know

- A script that fails with "Permission denied" despite its execute bit may live on a `noexec`
  filesystem; `findmnt -T script.sh` shows the options in effect.
- `findmnt --verify` checks `/etc/fstab` for errors without mounting anything.
