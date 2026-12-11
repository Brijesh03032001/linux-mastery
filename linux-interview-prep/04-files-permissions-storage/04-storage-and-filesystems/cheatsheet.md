# Cheat Sheet: Storage and Filesystems

![Chain](diagrams/storage-stack.png)

## Chain
Disk/volume → (partition) → (LVM) → **filesystem** (`mkfs`) → **mount point**. `mkfs` **erases**. `mount` does not.

## Commands

| Command | Shows or does |
|---|---|
| `lsblk`, `lsblk -f` | Devices, mounts, FS type, UUID |
| `df -h` / `df -i` | Filesystem space / inodes |
| `du -sh`, `du -h --max-depth=1` | Directory usage |
| `blkid`, `findmnt` | UUIDs, mount tree |
| `file -s /dev/X` | `data` = empty, else has a filesystem |
| `mkfs -t ext4 /dev/X` | Create filesystem (**only if empty**) |
| `mount /dev/X /dir`, `umount /dir` | Attach, detach |
| `mount -a` | Test fstab |
| `lsof +L1` | Deleted but open files |
| `fuser -vm /dir` | Who is using a mount |

## fstab line
`UUID=...  /data  ext4  defaults,nofail  0  2` · **UUID** (names change) · **test with `mount -a`** · `nofail` for data disks.

## Disk full checklist
1. `df -h` blocks 2. `df -i` inodes 3. `lsof +L1` deleted-but-open. `df` ≠ `du`: open deleted files, hidden under mounts, reserved blocks (5% on ext4).

## Filesystems
ext4 (grow, shrink offline) · xfs (grow only, `xfs_growfs`) · btrfs/zfs (snapshots) · tmpfs (RAM) · NFS/CIFS (network) · vfat (EFI, USB).

## LVM
PV (`pvcreate`) → VG (`vgcreate`) → LV (`lvcreate`) → filesystem. `lvextend -r` grows both.

## EC2/EBS
Same AZ · appears as `/dev/nvme1n1` · `file -s` · empty: `mkfs`; restored: **mount** · fstab by UUID · grow: `growpart` + `resize2fs`/`xfs_growfs`. EBS persists; **instance store is ephemeral**.

## Quotas
`usrquota`, `grpquota`, `quotacheck`, `quotaon`, `edquota`. Soft (grace) vs hard limit.

## Do not say
"mkfs it first." · "Use /dev/sdb1 in fstab."
