# Lesson 4.4: Storage and Filesystems

> **Syllabus topic 12 (started but not fully finished in your notes; completed here).** Disks, optional partitions, filesystems, mount points. Existing filesystems should be mounted, not reformatted. `lsblk`, `df -h`, `du`, inode usage. Filesystem capacity versus directory usage. Deleted files that remain open and still occupy space. Introduction to user disk quotas. **Plus the topics you noted as not yet covered systematically: persistent mounts, LVM, and EC2/EBS.**
> **Priority:** Medium. **Reading time:** 30 minutes.

## What you will be able to do after this lesson

- Explain the chain: disk, partition, filesystem, mount point.
- Explain why you **mount** an existing filesystem and never `mkfs` over it.
- Make a mount **persistent** with `/etc/fstab` (using UUIDs), safely.
- Diagnose "disk full" (space versus inodes versus deleted-but-open files).
- Explain LVM and how an EBS volume is attached and used on EC2.

---

## 1. Start with a filing cabinet

A **disk** is an empty steel cabinet. **Partitions** are optional dividers that cut it into separate compartments. A **filesystem** is the **filing system you set up inside**: folders, labels, an index. Without a filing system, the cabinet is just metal. A **mount** is putting that cabinet in the office at a particular spot, say "the data cabinet is in the corner called `/data`".

The crucial rule: **setting up the filing system (mkfs) throws away whatever was in the cabinet. Moving a cabinet into the office (mount) loses nothing.**

![Disk to mount point](diagrams/storage-stack.png)

---

## 2. The chain

| Layer | What it is | Tool |
|---|---|---|
| **Disk / volume** | A block device: `/dev/sda`, `/dev/nvme0n1`, a cloud volume | `lsblk` |
| **Partition** (optional) | A slice of the disk, described by a partition table (GPT, MBR): `/dev/nvme0n1p1` | `fdisk`, `parted`, `lsblk` |
| **LVM** (optional) | Flexible layer joining and slicing storage (section 6) | `pvs`, `vgs`, `lvs` |
| **Filesystem** | The structure on the device: ext4, xfs, btrfs, ... Created by `mkfs` | `mkfs.ext4`, `blkid`, `lsblk -f` |
| **Mount point** | A directory in the tree where the filesystem appears | `mount`, `findmnt`, `/etc/fstab` |

A **whole disk can hold a filesystem directly**, with no partition table. A partition is optional, and cloud data volumes are often used this way.

### Commands to see it

| Command | Shows |
|---|---|
| `lsblk` | Tree of devices, size, type, **mount points**. `lsblk -f` adds filesystem type, label and **UUID** |
| `df -h` | **Filesystems**: size, used, available, use%, mount point |
| `df -i` | **Inode** usage |
| `du -sh dir`, `du -h --max-depth=1` | Space used by **directories and files** |
| `blkid` | UUID and type of each device |
| `findmnt` | Mounted filesystems as a tree |
| `file -s /dev/xvdf` | Whether a device **already has a filesystem** ("data" means empty) |

---

## 3. Existing data: mount, do not reformat

**The most important safety rule of this lesson.** If a volume already holds data (a restored snapshot, a disk attached from another machine), **it already has a filesystem**. Run:

```
lsblk -f           # does the device show a FSTYPE?
sudo mount /dev/nvme1n1 /data
```

**Do not run `mkfs` on a device with data.** It writes a new, empty filesystem and **destroys access to everything**. Only format a **brand new, empty** volume. Check first with `lsblk -f` or `file -s`.

### Mounting and unmounting

- `sudo mount /dev/nvme1n1 /data` mounts it (the directory must exist: `mkdir /data`). Anything already in `/data` is **hidden** while mounted, not deleted.
- `sudo umount /data` detaches it (fails with "target is busy" if a process is using it: `lsof +f -- /data` or `fuser -vm /data`).
- Mount options: `ro`, `noexec`, `nosuid`, `nodev`, `noatime`, `defaults`.

### Making it persistent: `/etc/fstab`

A manual `mount` is **lost at reboot**. To remount automatically, add a line to `/etc/fstab`:

```
UUID=1b2c3d4e-...   /data   ext4   defaults,nofail   0   2
```

| Field | Meaning |
|---|---|
| 1 | **What** to mount. **Use the UUID**, not `/dev/sdb1`, since device names can **change** between boots |
| 2 | **Where** (mount point) |
| 3 | Filesystem type |
| 4 | Options (`nofail` lets boot continue if the disk is missing) |
| 5 | `dump` (legacy, 0) |
| 6 | `fsck` order (0 skip, 1 root, 2 others) |

**Test before rebooting:** `sudo mount -a` mounts everything in fstab and **reports errors**. A broken fstab line can **block boot** (dropping to emergency mode), so always test, and use `nofail` for non-critical data disks.

---

## 4. Disk full: three different causes

When `No space left on device` appears, check these in order.

| Check | Command | Cause |
|---|---|---|
| **Blocks full** | `df -h` shows `Use% 100%` | Real space exhaustion. Find big directories: `sudo du -xh --max-depth=1 / \| sort -h` |
| **Inodes full** | `df -i` shows `IUse% 100%` while `df -h` shows space free | Millions of tiny files used every inode. Find the directory with the most files |
| **Deleted but still open** | `df` says full, `du` totals are far smaller | A **process holds a deleted file open**, so the space is not freed (Lesson 4.2). Find: `sudo lsof +L1`. Fix: restart the process or truncate with `: > /proc/PID/fd/N` |

### Filesystem capacity versus directory usage

`df` asks the **filesystem** how much is used. `du` **adds up the sizes of files** it can see by walking directories. They differ when:
- deleted-but-open files exist (counted by `df`, invisible to `du`),
- files are hidden under a **mount point** (`du` of `/` does not see what a mounted filesystem has hiding below it),
- the filesystem has **metadata, journal and reserved blocks** (ext4 reserves 5% for root by default),
- sparse files, snapshots, or other filesystems are counted differently.

### User quotas (introduction)

**Disk quotas** limit how much space or how many files a **user or group** may use on a filesystem. They need quota support enabled on the mount (`usrquota`, `grpquota`), then `quotacheck`, `quotaon`, and `edquota user` (soft limit warns with a grace period, **hard limit** blocks). Useful on shared systems. Container and cloud storage usually uses volume sizes and cgroup I/O limits instead.

---

## 5. Filesystems

| Filesystem | Notes |
|---|---|
| **ext4** | The long-time default on Ubuntu. Journaled, mature, can grow and shrink (offline shrink) |
| **xfs** | Default on RHEL. Great for large files and parallel I/O. Can grow, **cannot shrink** |
| **btrfs, zfs** | Copy-on-write, snapshots, checksums, built-in volume management |
| **tmpfs** | Memory-backed (`/run`, `/dev/shm`) |
| **NFS, CIFS** | Network filesystems |
| **vfat / exfat** | Removable media, the EFI partition |

**Journaling:** the filesystem first writes its intent to a journal, so after a crash it can **replay** the journal instead of scanning everything. `fsck` checks and repairs an **unmounted** filesystem.

---

## 6. LVM in one page

**LVM (Logical Volume Manager)** puts a flexible layer between disks and filesystems:

| Term | Meaning | Command |
|---|---|---|
| **PV** (physical volume) | A disk or partition given to LVM | `pvcreate`, `pvs` |
| **VG** (volume group) | A pool made of one or more PVs | `vgcreate`, `vgs` |
| **LV** (logical volume) | A slice of the pool that holds a filesystem | `lvcreate`, `lvs` |

Why it helps: **resize** volumes while online (`lvextend -r`), **span** several disks, take **snapshots**, move data between disks. Ubuntu's server installer can use LVM for the root filesystem. Growing: add space (extend the LV), then grow the filesystem (`resize2fs` for ext4, `xfs_growfs` for xfs), or use `lvextend -r` to do both.

---

## 7. EC2 and EBS in practice

An **EBS volume** is a network-attached virtual disk, independent of the instance. Typical steps:

1. **Create** the volume in the **same Availability Zone** as the instance, and **attach** it.
2. On the instance, **find it**: `lsblk`. On Nitro instances EBS appears as **NVMe devices** (`/dev/nvme1n1`) even if you asked for `/dev/sdf`.
3. **Does it already have a filesystem?** `lsblk -f` or `sudo file -s /dev/nvme1n1`.
   - **"data"** (empty): create one: `sudo mkfs -t ext4 /dev/nvme1n1`.
   - **Shows ext4/xfs** (restored from a snapshot): **just mount it**.
4. Create the mount point and **mount**: `sudo mkdir /data && sudo mount /dev/nvme1n1 /data`.
5. Make it **persistent** with a **UUID** entry in `/etc/fstab` (`nofail`), test with `sudo mount -a`.
6. **Growing:** increase the volume size in AWS, then on the instance: `sudo growpart /dev/nvme1n1 1` (if partitioned), then `sudo resize2fs` (ext4) or `sudo xfs_growfs /data` (xfs).

Remember: EBS is **persistent** (survives stop and start), unlike **instance store** (ephemeral local disk, lost when the instance stops or fails).

---

## 8. Tell it like this (about 60 seconds)

> "Storage is layered: a disk or volume, optionally partitioned, with a filesystem on it, mounted at a directory. If a volume already has data, it already has a filesystem, so I mount it. I never run mkfs on it, because that erases it. I check with `lsblk -f`. A manual mount doesn't survive reboot, so I add an `/etc/fstab` line using the UUID, since device names can change, and test with `mount -a`. For 'disk full' I check `df -h` for blocks, `df -i` for inodes, and `lsof +L1` for deleted files still held open. LVM adds a resizable layer, and on EC2 an EBS volume appears as an NVMe device, which I mount and grow with `growpart` and `resize2fs`."

---

## 9. Self-test

<details><summary>1. Disk, partition, filesystem, mount point?</summary>The device, an optional slice of it, the structure on it (ext4, xfs), and the directory where it appears.</details>
<details><summary>2. A volume restored from a snapshot: mount or mkfs?</summary>Mount. It already has a filesystem. `mkfs` would destroy it.</details>
<details><summary>3. Why use UUIDs in fstab?</summary>Device names can change between boots. UUIDs are stable.</details>
<details><summary>4. How do you test fstab safely?</summary>`sudo mount -a` before rebooting, and use `nofail` for non-critical disks.</details>
<details><summary>5. <code>df</code> says 100% but <code>du</code> shows little. Why?</summary>A deleted file is still held open by a process, or files are hidden under a mount point. Check `lsof +L1`.</details>
<details><summary>6. "No space left" but <code>df -h</code> shows free space?</summary>Inodes exhausted. Check `df -i`.</details>
<details><summary>7. What are PV, VG, LV?</summary>Physical volume, volume group (pool), logical volume (slice holding a filesystem).</details>
<details><summary>8. How do you grow an ext4 filesystem on a larger EBS volume?</summary>Resize the volume in AWS, `growpart` if partitioned, then `resize2fs`.</details>

## 10. Summary

A disk may be partitioned, carries a filesystem, and is mounted at a directory. Existing data means an existing filesystem, so you mount and never `mkfs`. Persistent mounts use UUID entries in `/etc/fstab`, tested with `mount -a`. For disk full, check blocks, inodes and deleted-but-open files. LVM provides resizable volumes. On EC2, EBS volumes appear as NVMe devices and are checked, mounted and grown with the same tools.
