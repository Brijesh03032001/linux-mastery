---
name: du
category: Disks and storage
summary: Estimate how much disk space files and directories use.
synopsis: du [OPTION]... [FILE]...
package: coreutils
level: beginner
related: df, ls, find, sort, lsblk
lessons: files-permissions-storage/storage-and-filesystems, linux-foundations/filesystem-hierarchy
tags: disk space, directories, storage, cleanup
---

## In one sentence

`du` ("disk usage") walks a directory tree and adds up the space its files occupy, so you can find out
**what** is filling a disk.

## How to think about it

[`df`](/commands/df) tells you a filesystem is 95% full. `du` tells you where the space went. It
visits every file below the directory you name, adds up the blocks each one uses, and prints a total
per directory.

Without options it prints a line for **every subdirectory**, all the way down, which is rarely what
you want. The two habits that make it useful:

1. **Summarise** (`-s`) or **limit the depth** (`-d 1`) so you see one level at a time.
2. **Sort** the result so the biggest items come last: `du -h -d 1 | sort -h`.

Then drill down: find the biggest directory, run `du` inside it, repeat.

> **Key idea** `du` measures **disk blocks used**, not the file length that `ls -l` shows. Small files
> still take at least one block, and sparse files can take less than their length.

## Options you will actually use

| Option                   | What it does                                                      |
| ------------------------ | ----------------------------------------------------------------- |
| `-h`                     | Human-readable sizes (`K`, `M`, `G`)                              |
| `-s`                     | Only a total for each argument                                    |
| `-d N` / `--max-depth=N` | Show directories only down to `N` levels below the starting point |
| `-c`                     | Add a grand total at the end                                      |
| `-a`                     | Include individual files, not only directories                    |
| `-x`                     | Stay on one filesystem (do not cross into other mounts)           |
| `--exclude=PATTERN`      | Skip files matching a pattern                                     |
| `--apparent-size`        | Count file lengths instead of blocks used                         |

## Examples

### How big is this directory?

```bash
$ du -sh ~/Downloads
1.2G	/home/ana/Downloads
```

The size and path are examples. A tab separates the size from the name.

### Find the biggest directories one level down

```bash
$ du -h -d 1 /var | sort -h
```

`sort -h` understands sizes like `512K` and `3.1G`, so the biggest directory ends up on the last line.

### Search the whole root filesystem without wandering into other disks

```bash
$ sudo du -xh -d 1 / 2>/dev/null | sort -h | tail -5
```

`-x` keeps `du` on the root filesystem, `sudo` lets it read every directory, and `2>/dev/null` hides
any remaining error messages.

### Total for a set of files

```bash
$ du -ch *.log | tail -1
```

`-c` adds a `total` line, and `tail -1` keeps only that line.

### Compare blocks with apparent size

```bash
$ du -sh disk.img
$ du -sh --apparent-size disk.img
```

A sparse virtual-disk image can be "20G" long but use far fewer blocks.

## Common mistakes

- **Running `du` with no options on a big tree.** Thousands of lines scroll past. Start with `-sh` or
  `-h -d 1`.
- **Expecting `du` and `df` to agree.** Files deleted while still open, files hidden under a mount
  point, and reserved blocks all make `df` report more than `du` finds.
- **Comparing `du` with `ls -l`.** `ls -l` shows file length; `du` shows blocks allocated.
- **Forgetting `sudo` and trusting the total.** Directories you cannot read are skipped with
  "Permission denied", so the total is too small.

> **Try it** In the [playground](/playground), run `du -sh /etc` and read the "Permission denied"
> warning, then `sudo du -sh /etc`. Next run `du -h -d 1 /var` and `du -ah /var/log` to see which
> directory and which file are the largest.

## Good to know

- Hard-linked files are counted once per `du` run, however many names they have.
- `ncdu` is an interactive, menu-driven alternative (`sudo apt install ncdu`).
