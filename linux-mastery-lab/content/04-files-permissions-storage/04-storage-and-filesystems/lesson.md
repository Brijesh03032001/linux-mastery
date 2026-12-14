# Lesson 4.4: Storage and Filesystems

> **Syllabus topic 12 (started but not fully finished in your notes; completed here).** Disks, optional partitions, filesystems, mount points. Existing filesystems should be mounted, not reformatted. `lsblk`, `df -h`, `du`, inode usage. Filesystem capacity versus directory usage. Deleted files that remain open and still occupy space. Introduction to user disk quotas. **Plus the topics you noted as not yet covered systematically: persistent mounts, LVM, and EC2/EBS.**
> **Priority:** Medium. **Reading time:** 35 minutes.

## What you will be able to do after this lesson

- Explain the chain: disk, partition, filesystem, mount point.
- Explain why you **mount** an existing filesystem and never `mkfs` over it.
- Make a mount **persistent** with `/etc/fstab` (using UUIDs), safely.
- Diagnose "disk full" (space versus inodes versus deleted-but-open files).
- Explain LVM and how an EBS volume is attached and used on EC2.

---

## 1. Start with a filing cabinet

A **disk** is an empty steel cabinet. **Partitions** are optional dividers that cut it into separate compartments. A **filesystem** is the **filing system you set up inside**: folders, labels, an index. Without a filing system, the cabinet is just metal. A **mount** is putting that cabinet in the office at a particular spot, say "the data cabinet is in the corner called `/data`".

The crucial rule: **setting up the filing system (`mkfs`) throws away whatever was in the cabinet. Moving a cabinet into the office (`mount`) loses nothing.**

> **Analogy** Where the cabinet picture breaks: when you mount a filesystem on a directory, anything that was already in that directory is **hidden** until you unmount, as if the new cabinet were placed in front of an old shelf. Nothing is lost, but you cannot see it.

![Disk to mount point](diagrams/storage-stack.png)

---

## 2. The chain

A few terms first:

- A **block device** is a device the kernel reads and writes in fixed-size blocks: a disk, an SSD, a cloud volume. It appears as a file under `/dev`, such as `/dev/sda` or `/dev/nvme0n1`.
- A **partition** is a slice of a block device. The **partition table** at the start of the disk (GPT or the older MBR) records where each slice begins and ends.
- A **filesystem** is the structure written onto a device or partition that turns raw blocks into files and directories: inodes, directories, free-space records (Lesson 4.2).
- **Mounting** attaches a filesystem to a directory, its **mount point**, so its files appear in the single Linux tree.

| Layer                    | What it is                                                                       | Tool                             |
| ------------------------ | -------------------------------------------------------------------------------- | -------------------------------- |
| **Disk / volume**        | A block device: `/dev/sda`, `/dev/nvme0n1`, a cloud volume                       | `lsblk`                          |
| **Partition** (optional) | A slice of the disk, described by a partition table (GPT, MBR): `/dev/nvme0n1p1` | `fdisk`, `parted`, `lsblk`       |
| **LVM** (optional)       | Flexible layer joining and slicing storage (section 6)                           | `pvs`, `vgs`, `lvs`              |
| **Filesystem**           | The structure on the device: ext4, xfs, btrfs, ... Created by `mkfs`             | `mkfs.ext4`, `blkid`, `lsblk -f` |
| **Mount point**          | A directory in the tree where the filesystem appears                             | `mount`, `findmnt`, `/etc/fstab` |

A **whole disk can hold a filesystem directly**, with no partition table. A partition is optional, and cloud data volumes are often used this way.

### Commands to see it

| Command                                                   | Shows                                                                                              |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| [`lsblk`](/commands/lsblk)                                | Tree of devices, size, type, **mount points**. `lsblk -f` adds filesystem type, label and **UUID** |
| [`df`](/commands/df) `-h`                                 | **Filesystems**: size, used, available, use%, mount point                                          |
| `df -i`                                                   | **Inode** usage per filesystem                                                                     |
| [`du`](/commands/du) `-sh dir`, `du -h --max-depth=1 dir` | Space used by **directories and files**                                                            |
| `blkid`                                                   | UUID and type of each device                                                                       |
| [`findmnt`](/commands/findmnt)                            | Mounted filesystems as a tree                                                                      |
| [`file`](/commands/file) `-s /dev/xvdf`                   | Whether a device **already has a filesystem** ("data" means none was recognised)                   |

`df -h` answers "how full is each filesystem?":

```bash
$ df -h /
Filesystem      Size  Used Avail Use% Mounted on
/dev/nvme0n1p1   29G  7.6G   20G  28% /
```

The header is always the same; the device name and the numbers will differ on your machine.

> **Try it** In the [playground](/playground), run `df -h`, `df -i`, `findmnt` and `cat /etc/fstab`. Then `sudo du -h --max-depth=1 /var | sort -h` to see which directory under `/var` is biggest.

---

## 3. Existing data: mount, do not reformat

**The most important safety rule of this lesson.** If a volume already holds data (a restored snapshot, a disk attached from another machine), **it already has a filesystem**. Check, then mount:

```bash
$ lsblk -f
$ sudo mount /dev/nvme1n1 /data
```

`lsblk -f` shows an `FSTYPE` (such as `ext4` or `xfs`) for a device that already has a filesystem.

**Do not run `mkfs` on a device with data.** It writes a new, empty filesystem and **destroys access to everything** that was there. Only format a **brand new, empty** volume, and check first with `lsblk -f` or `sudo file -s`.

```mermaid title="A volume appears: what to run"
flowchart TD
  A["lsblk: find the device"] --> B{"lsblk -f shows an FSTYPE?"}
  B -->|"yes: it has data"| C["mount it, never mkfs"]
  B -->|"no: it is empty"| D["mkfs once"]
  D --> C
  C --> E["add a UUID line to /etc/fstab"]
  E --> F["test with sudo mount -a"]
```

### Mounting and unmounting

- `sudo mount /dev/nvme1n1 /data` mounts it. The directory must exist (`sudo mkdir /data`). Anything already in `/data` is **hidden** while the mount is in place, not deleted.
- `sudo umount /data` detaches it. It fails with "target is busy" if a process has a file open there or is using it as its working directory. Find the culprit with `lsof +f -- /data` or `fuser -vm /data`.
- Mount options change how the filesystem behaves:

| Option     | Meaning                                                                         |
| ---------- | ------------------------------------------------------------------------------- |
| `defaults` | The standard set: read-write, setuid and device files allowed, programs may run |
| `ro`       | Read-only                                                                       |
| `noexec`   | Programs on this filesystem cannot be executed                                  |
| `nosuid`   | Setuid and setgid bits are ignored                                              |
| `nodev`    | Device files are not honoured                                                   |
| `noatime`  | Do not update access times on every read (less writing)                         |

### Making it persistent: `/etc/fstab`

A manual `mount` is **lost at reboot**. To remount automatically, add a line to `/etc/fstab` (the "filesystem table"):

```text
UUID=1b2c3d4e-...   /data   ext4   defaults,nofail   0   2
```

| Field | Meaning                                                                                               |
| ----- | ----------------------------------------------------------------------------------------------------- |
| 1     | **What** to mount. **Use the UUID**, not `/dev/sdb1`, since device names can **change** between boots |
| 2     | **Where** (mount point)                                                                               |
| 3     | Filesystem type                                                                                       |
| 4     | Options (`nofail` lets boot continue if the disk is missing)                                          |
| 5     | `dump` (legacy, 0)                                                                                    |
| 6     | `fsck` order (0 skip, 1 root, 2 others)                                                               |

A **UUID** (universally unique identifier) is a random ID written into the filesystem when `mkfs` creates it. `lsblk -f` and `blkid` show it. It stays the same however the disk is connected.

**Test before rebooting:**

1. `sudo findmnt --verify` checks the file for mistakes.
2. `sudo mount -a` mounts everything in fstab that is not yet mounted and **reports errors**.
3. On systemd systems, `sudo systemctl daemon-reload` makes systemd re-read the changed file.

A broken fstab line can **block boot** (dropping to emergency mode), so always test, and use `nofail` for non-critical data disks.

> **Common mistake** Using `/dev/sdb1` or `/dev/nvme1n1` in fstab. These names are handed out in the order the kernel discovers devices, which can change after a reboot or when a disk is added. The UUID belongs to the filesystem itself.

---

## 4. Disk full: three different causes

When `No space left on device` appears, check these in order.

| Check                      | Command                                                      | Cause                                                                                                                                                                     |
| -------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Blocks full**            | `df -h` shows `Use%` at 100%                                 | Real space exhaustion. Find big directories: `sudo du -xh --max-depth=1 / \| sort -h`                                                                                     |
| **Inodes full**            | `df -i` shows `IUse%` at 100% while `df -h` shows space free | Millions of tiny files used every inode. Find the directory with the most files                                                                                           |
| **Deleted but still open** | `df` says full, `du` totals are far smaller                  | A **process holds a deleted file open**, so the space is not freed (Lesson 4.2). Find it: `sudo lsof +L1`. Fix: restart the process, or truncate the file through `/proc` |

```mermaid title="Diagnosing No space left on device"
flowchart TD
  S["No space left on device"] --> A{"df -h: blocks full?"}
  A -->|"no"| I{"df -i: inodes full?"}
  I -->|"yes"| IN["too many small files"]
  A -->|"yes"| B{"du total close to df used?"}
  B -->|"yes"| BIG["real data: find it with du"]
  B -->|"no"| DEL["deleted but open: sudo lsof +L1"]
```

### The deleted-but-open case, step by step

1. A service writes `/var/log/app.log`, which has grown to 5 GB.
2. Someone runs `rm /var/log/app.log` to free space.
3. `rm` removed the **name**, but the service still has the file open, so the kernel keeps the data (Lesson 4.2). `df` still shows the disk full; `du` no longer finds the file, because it has no name to walk to.
4. `sudo lsof +L1` lists open files whose link count is below 1. The deleted log appears with `(deleted)` after its name, along with the process name, its PID and the file descriptor number.
5. Restart the service so it closes the file, or empty the file in place with `sudo truncate -s 0 /proc/PID/fd/N` (using the PID and descriptor number from `lsof`).

> **Common mistake** Deleting a log that a service is still writing. Empty it instead (`sudo truncate -s 0 /var/log/app.log`), or let `logrotate` handle it, so the space is freed immediately.

### Filesystem capacity versus directory usage

`df` asks the **filesystem** how much is used. `du` **adds up the sizes of files** it can find by walking directories. They differ when:

- deleted-but-open files exist (counted by `df`, invisible to `du`),
- files are hidden under a **mount point** (`du` cannot see files in a directory that has another filesystem mounted on top of it),
- the filesystem has **metadata, journal and reserved blocks** (ext4 reserves 5% for root by default),
- sparse files, snapshots, or other filesystems are counted differently.

### User quotas (introduction)

**Disk quotas** limit how much space or how many files a **user or group** may use on a filesystem. They need quota support enabled on the mount (`usrquota`, `grpquota`), then `quotacheck`, `quotaon`, and `edquota user`. A **soft limit** only warns, for a grace period; a **hard limit** blocks further writes. Quotas are useful on shared systems. Container and cloud storage usually relies on volume sizes and cgroup I/O limits instead.

> **Try it** In the [playground](/playground), run `df -h` and `df -i` and compare the `Use%` and `IUse%` columns, then `sudo lsof +L1` to look for deleted files that are still open.

---

## 5. Filesystems

| Filesystem       | Notes                                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------- |
| **ext4**         | The long-time default on Ubuntu. Journaled, mature, can grow (even while mounted) and shrink (only unmounted) |
| **xfs**          | Default on RHEL. Great for large files and parallel I/O. Can grow, **cannot shrink**                          |
| **btrfs, zfs**   | Copy-on-write, snapshots, checksums, built-in volume management                                               |
| **tmpfs**        | Memory-backed (`/run`, `/dev/shm`)                                                                            |
| **NFS, CIFS**    | Network filesystems                                                                                           |
| **vfat / exfat** | Removable media, the EFI partition                                                                            |

**Journaling:** before changing its structures, the filesystem writes a record of the change to a **journal** (by default ext4 journals the metadata: inodes, directories, free-space maps). After a crash it **replays** the journal instead of scanning the whole disk. `fsck` checks and repairs an **unmounted** filesystem.

---

## 6. LVM in one page

Why: a partition has a fixed size and lives on one disk. When `/srv` fills up, you want to give it more space without reformatting, perhaps from a second disk. **LVM (Logical Volume Manager)** puts a flexible layer between disks and filesystems:

| Term                     | Meaning                                     | Command           |
| ------------------------ | ------------------------------------------- | ----------------- |
| **PV** (physical volume) | A disk or partition given to LVM            | `pvcreate`, `pvs` |
| **VG** (volume group)    | A pool made of one or more PVs              | `vgcreate`, `vgs` |
| **LV** (logical volume)  | A slice of the pool that holds a filesystem | `lvcreate`, `lvs` |

A walk-through on a real Linux machine with a spare, empty disk `/dev/nvme2n1`:

```bash
$ sudo pvcreate /dev/nvme2n1
$ sudo vgcreate data /dev/nvme2n1
$ sudo lvcreate -n app -L 50G data
$ sudo mkfs.ext4 /dev/data/app
$ sudo mount /dev/data/app /srv/app
$ sudo lvextend -r -L +20G /dev/data/app
```

1. `pvcreate` marks the disk for LVM use.
2. `vgcreate` makes a pool called `data` from it.
3. `lvcreate` carves a 50 GB volume called `app` out of the pool.
4. `mkfs.ext4` and `mount` work on `/dev/data/app` exactly as on a partition.
5. Later, `lvextend -L +20G` grows the volume by 20 GB, and `-r` grows the filesystem inside it in the same step.

Why it helps: **resize** volumes while online, **span** several disks, take **snapshots**, move data between disks. Ubuntu's server installer can use LVM for the root filesystem. Growing always has two parts: extend the LV, then grow the filesystem (`resize2fs` for ext4, `xfs_growfs` for xfs), or use `lvextend -r` to do both.

---

## 7. EC2 and EBS in practice

An **EBS volume** is a network-attached virtual disk, independent of the instance. Typical steps:

1. **Create** the volume in the **same Availability Zone** as the instance, and **attach** it.
2. On the instance, **find it**: `lsblk`. On Nitro instances EBS appears as **NVMe devices** (`/dev/nvme1n1`) even if you asked for `/dev/sdf`.
3. **Does it already have a filesystem?** `lsblk -f` or `sudo file -s /dev/nvme1n1`.
   - **"data"** (empty): create one: `sudo mkfs -t ext4 /dev/nvme1n1`.
   - **Shows ext4/xfs** (restored from a snapshot): **just mount it**.
4. Create the mount point and **mount**: `sudo mkdir /data && sudo mount /dev/nvme1n1 /data`.
5. Make it **persistent** with a **UUID** entry in `/etc/fstab` (`nofail`), and test with `sudo mount -a`.
6. **Growing:** increase the volume size in AWS, then on the instance grow the partition if there is one (`sudo growpart /dev/nvme1n1 1`, from the `cloud-guest-utils` package), then the filesystem: `sudo resize2fs /dev/nvme1n1p1` for ext4 (name the device or partition the filesystem is on), or `sudo xfs_growfs -d /data` for xfs (name the mount point).

Remember: EBS is **persistent** (survives stop and start), unlike **instance store** (an ephemeral local disk that survives a reboot but is lost when the instance stops, hibernates, terminates or its hardware fails).

---

## 8. Tell it like this (about 60 seconds)

> "Storage is layered: a disk or volume, optionally partitioned, with a filesystem on it, mounted at a directory. If a volume already has data, it already has a filesystem, so I mount it. I never run mkfs on it, because that erases it. I check with `lsblk -f`. A manual mount doesn't survive reboot, so I add an `/etc/fstab` line using the UUID, since device names can change, and test with `mount -a`. For 'disk full' I check `df -h` for blocks, `df -i` for inodes, and `lsof +L1` for deleted files still held open. LVM adds a resizable layer, and on EC2 an EBS volume appears as an NVMe device, which I mount and grow with `growpart` and `resize2fs`."

---

## 9. Self-test

<details>
<summary>1. Disk, partition, filesystem, mount point?</summary>

The device, an optional slice of it, the structure on it (ext4, xfs) that organises files, and the directory where that filesystem appears in the tree.
</details>

<details>
<summary>2. A volume restored from a snapshot: mount or mkfs?</summary>

Mount. It already has a filesystem. `mkfs` would replace it with a new, empty one.
</details>

<details>
<summary>3. Why use UUIDs in fstab?</summary>

Device names can change between boots, depending on the order in which disks are discovered. A UUID belongs to the filesystem itself and stays stable.
</details>

<details>
<summary>4. How do you test fstab safely?</summary>

`sudo findmnt --verify` and `sudo mount -a` before rebooting, and use `nofail` for non-critical disks so a missing disk cannot stop the boot.
</details>

<details>
<summary>5. <code>df</code> says 100% but <code>du</code> shows little. Why?</summary>

A deleted file is still held open by a process, or files are hidden under a mount point (reserved blocks and metadata also count). Check `sudo lsof +L1`.
</details>

<details>
<summary>6. "No space left" but <code>df -h</code> shows free space?</summary>

Inodes exhausted, usually by huge numbers of small files. Check `df -i`.
</details>

<details>
<summary>7. What are PV, VG, LV?</summary>

Physical volume (a disk given to LVM), volume group (the pool), logical volume (a slice of the pool that holds a filesystem).
</details>

<details>
<summary>8. How do you grow an ext4 filesystem on a larger EBS volume?</summary>

Resize the volume in AWS, run `growpart` if the disk is partitioned, then `resize2fs` on the device or partition.
</details>

<details>
<summary>9. You mount a new disk on <code>/var/www</code> and the site's files "disappear". Were they deleted?</summary>

No. They are hidden under the mount point. The new filesystem now appears at `/var/www`; after `umount /var/www` the old files are visible again.
</details>

<details>
<summary>10. Which layer does <code>mkfs</code> act on, and which does <code>mount</code> act on?</summary>

`mkfs` writes a new filesystem onto a device or partition, replacing whatever structure was there. `mount` only attaches an existing filesystem to a directory, and changes nothing on the disk's contents.
</details>

<details>
<summary>11. After <code>lvextend -L +10G /dev/data/app</code>, <code>df -h</code> still shows the old size. Why?</summary>

Only the logical volume grew; the filesystem inside it is still the old size. Grow it with `resize2fs /dev/data/app` (ext4) or `xfs_growfs` (xfs), or use `lvextend -r` next time to do both.
</details>

## 10. Summary

A disk may be partitioned, carries a filesystem, and is mounted at a directory. Existing data means an existing filesystem, so you mount and never `mkfs`. Persistent mounts use UUID entries in `/etc/fstab`, tested with `findmnt --verify` and `mount -a` before any reboot. For disk full, check blocks (`df -h`), inodes (`df -i`) and deleted-but-open files (`lsof +L1`). LVM provides resizable volumes: extend the volume, then the filesystem. On EC2, EBS volumes appear as NVMe devices and are checked, mounted and grown with the same tools.
