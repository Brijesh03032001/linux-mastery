# Cheat Sheet: Storage and Filesystems

![Chain](diagrams/storage-stack.png)

## Chain

| Layer                        | Example                          | Made / seen with                         |
| ---------------------------- | -------------------------------- | ---------------------------------------- |
| Disk / volume (block device) | `/dev/nvme1n1`, `/dev/sda`       | `lsblk`                                  |
| Partition (optional)         | `/dev/nvme1n1p1` (GPT/MBR table) | `fdisk`, `parted`                        |
| LVM (optional)               | PV → VG → LV (`/dev/data/app`)   | `pvs`, `vgs`, `lvs`                      |
| **Filesystem**               | ext4, xfs                        | `mkfs` (**erases**), `lsblk -f`, `blkid` |
| **Mount point**              | `/data`                          | `mount` (**loses nothing**), `findmnt`   |

## Commands

| Command                                             | Shows or does                               |
| --------------------------------------------------- | ------------------------------------------- |
| `lsblk` · `lsblk -f`                                | Device tree, mounts · plus FS type, UUID    |
| `df -h` · `df -i`                                   | Filesystem space · inodes                   |
| `du -sh dir` · `du -h --max-depth=1 dir \| sort -h` | Directory usage · biggest subdirectories    |
| `blkid` · `findmnt`                                 | UUIDs · mount tree                          |
| `file -s /dev/X`                                    | `data` = no filesystem, else shows its type |
| `mkfs -t ext4 /dev/X`                               | Create filesystem (**only if empty**)       |
| `mount /dev/X /dir` · `umount /dir`                 | Attach (hides what was in `/dir`) · detach  |
| `findmnt --verify` · `mount -a`                     | Check fstab · mount all from fstab (test)   |
| `lsof +L1`                                          | Deleted but still open files                |
| `fuser -vm /dir` · `lsof +f -- /dir`                | Who is using a mount ("target is busy")     |

## fstab line

| Field | Example           | Meaning                                        |
| ----- | ----------------- | ---------------------------------------------- |
| 1     | `UUID=1b2c...`    | What: **UUID**, not `/dev/sdb1` (names change) |
| 2     | `/data`           | Where                                          |
| 3     | `ext4`            | Type                                           |
| 4     | `defaults,nofail` | Options; `nofail` = boot even if missing       |
| 5     | `0`               | dump (legacy)                                  |
| 6     | `2`               | fsck order: 0 skip, 1 root, 2 others           |

**Test before reboot:** `findmnt --verify`, `mount -a`, `systemctl daemon-reload`. A bad line can drop boot into emergency mode.

Options: `ro` · `noexec` · `nosuid` · `nodev` · `noatime`.

## Disk full checklist

| Step               | Command    | If it shows       | Fix                                                |
| ------------------ | ---------- | ----------------- | -------------------------------------------------- |
| 1 Blocks           | `df -h`    | `Use%` 100%       | Find big dirs: `du -xh --max-depth=1 / \| sort -h` |
| 2 Inodes           | `df -i`    | `IUse%` 100%      | Remove masses of small files                       |
| 3 Deleted but open | `lsof +L1` | `(deleted)` files | Restart process, or `truncate -s 0 /proc/PID/fd/N` |

`df` ≠ `du` because of: open deleted files, files hidden under mounts, reserved blocks (5% on ext4), metadata.

## Filesystems

| FS           | Remember                                         |
| ------------ | ------------------------------------------------ |
| ext4         | Ubuntu default; grow online, shrink offline only |
| xfs          | RHEL default; grow only (`xfs_growfs`)           |
| btrfs / zfs  | Copy-on-write, snapshots, checksums              |
| tmpfs        | RAM (`/run`, `/dev/shm`)                         |
| NFS / CIFS   | Network                                          |
| vfat / exfat | EFI partition, USB                               |

Journal: change written to the journal first, replayed after a crash. `fsck` only on **unmounted** filesystems.

## LVM

| Step               | Command                                                                             |
| ------------------ | ----------------------------------------------------------------------------------- |
| Disk → PV          | `pvcreate /dev/X`                                                                   |
| PVs → VG (pool)    | `vgcreate data /dev/X`                                                              |
| VG → LV (slice)    | `lvcreate -n app -L 50G data`                                                       |
| Filesystem on LV   | `mkfs.ext4 /dev/data/app`                                                           |
| Grow LV **and** FS | `lvextend -r -L +20G /dev/data/app` (without `-r`: then `resize2fs` / `xfs_growfs`) |

## EC2/EBS

| Step            | Command / rule                                                                                                   |
| --------------- | ---------------------------------------------------------------------------------------------------------------- |
| Create + attach | Same **Availability Zone** as the instance                                                                       |
| Find            | `lsblk`: Nitro shows `/dev/nvme1n1` even if you chose `/dev/sdf`                                                 |
| Empty or data?  | `lsblk -f`, `file -s`: empty → `mkfs`; restored → **mount**                                                      |
| Persist         | fstab by UUID, `nofail`, test `mount -a`                                                                         |
| Grow            | Resize in AWS → `growpart /dev/nvme1n1 1` (if partitioned) → `resize2fs /dev/nvme1n1p1` or `xfs_growfs -d /data` |
| Lifetime        | EBS persists; **instance store is lost on stop** (survives reboot)                                               |

## Quotas

`usrquota`, `grpquota` mount options → `quotacheck` → `quotaon` → `edquota user`. Soft limit (warns, grace period) vs hard limit (blocks).

## Do not say

"mkfs it first." · "Use /dev/sdb1 in fstab." · "Deleting the log freed the space."
