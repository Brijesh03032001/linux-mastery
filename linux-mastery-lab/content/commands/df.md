---
name: df
category: Disks and storage
summary: Report how full each mounted filesystem is.
synopsis: df [OPTION]... [FILE]...
package: coreutils
level: beginner
related: du, lsblk, findmnt, mount, free
lessons: files-permissions-storage/storage-and-filesystems, linux-foundations/filesystem-hierarchy
tags: disk space, filesystems, inodes, storage
---

## In one sentence

`df` ("disk free") shows, for every mounted filesystem, its size, how much is used, how much is still
available, and where it is mounted.

## How to think about it

Linux has one directory tree, but that tree is assembled from several **filesystems**: the root disk,
perhaps a separate `/home`, memory-backed `tmpfs` areas, and so on. Each is **mounted** at a directory.
`df` asks each filesystem for its totals.

| Question                                | Tool                                                          |
| --------------------------------------- | ------------------------------------------------------------- |
| Which **filesystem** is full?           | `df` (the whole volume, from the filesystem's own accounting) |
| Which **directory** is using the space? | [`du`](/commands/du) (adds up file sizes by walking the tree) |

Two kinds of "full" exist, and `df` shows both:

- **Blocks**: the space for file contents (`df -h`).
- **Inodes**: the records that describe files, one per file. A filesystem can run out of inodes while
  it still has free space, typically after millions of tiny files (`df -i`).

> **Key idea** `df` answers "which disk is full?". Then use `du` to answer "what is filling it?".

## Options you will actually use

| Option    | What it does                                                   |
| --------- | -------------------------------------------------------------- |
| `-h`      | Human-readable sizes in powers of 1024 (`K`, `M`, `G`)         |
| `-H`      | Human-readable sizes in powers of 1000                         |
| `-T`      | Add a column with the filesystem type (`ext4`, `xfs`, `tmpfs`) |
| `-i`      | Show inode usage instead of block usage                        |
| `-x TYPE` | Leave out filesystems of this type, for example `-x tmpfs`     |
| `-t TYPE` | Show only filesystems of this type                             |
| `FILE`    | Show only the filesystem that contains this file or directory  |

## Examples

### See how full every filesystem is

```bash
$ df -h
Filesystem      Size  Used Avail Use% Mounted on
tmpfs           392M  1.6M  391M   1% /run
/dev/sda2        98G   41G   52G  45% /
tmpfs           2.0G     0  2.0G   0% /dev/shm
```

The list is shortened and your values will differ. Read the last column to know which part of the
tree each line covers.

### Which filesystem holds this directory?

```bash
$ df -h /var/log
```

One line: the filesystem that `/var/log` lives on, and how full it is.

### Show the filesystem types, without the memory-backed ones

```bash
$ df -hT -x tmpfs -x devtmpfs
```

### Check inodes when "No space left on device" makes no sense

```bash
$ df -i /
```

If `IUse%` is at 100%, the filesystem has run out of inodes: delete many small files, not a few big ones.

## Common mistakes

- **`df` and `du` disagree.** A deleted file that a process still holds open keeps its space until the
  process closes it; `du` no longer sees it, `df` still counts it. `sudo lsof +L1` lists such files.
- **Size ≠ Used + Avail.** On ext4, about 5% of the blocks are reserved for root by default, so
  `Avail` is smaller than `Size - Used`.
- **Forgetting inodes.** "No space left on device" with free blocks usually means `df -i` is at 100%.
- **Counting snap loop devices as disks.** On Ubuntu, each installed snap appears as a small, 100% full
  `squashfs` filesystem. That is normal: snaps are read-only images. Hide them with `-x squashfs`.

> **Try it** In the [playground](/playground), run `df -h`, then `df -hT`, then `df -h /home` and
> `df -i`. Which filesystem holds `/home`?

## Good to know

- `df` with no size option prints 1K blocks. `--output=source,size,used,avail,pcent,target` chooses
  the columns.
- A filesystem mounted over a directory hides whatever was in that directory, and `du` cannot see the
  hidden files either; that is another cause of `df`/`du` mismatches.
