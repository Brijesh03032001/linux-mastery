---
name: stat
category: Working with files
summary: Show everything the filesystem records about a file, such as size, permissions, owner, inode, link count and timestamps.
synopsis: stat [OPTION]... FILE...
package: coreutils
level: intermediate
related: ls, file, touch, chmod, find
lessons: files-permissions-storage/files-and-text-tools, files-permissions-storage/hard-links-vs-symlinks
tags: inode, metadata, timestamps, permissions
---

## In one sentence

`stat` prints a file's **inode**: the full record the filesystem keeps about it, everything except its
name and its contents.

## How to think about it

`ls -l` shows a summary line. `stat` shows the whole record, one field per label:

```text
  File: notes.txt
  Size: 1024            Blocks: 8          IO Block: 4096   regular file
Device: 801h/2049d      Inode: 1311045     Links: 1
Access: (0644/-rw-r--r--)  Uid: ( 1000/     ana)   Gid: ( 1000/     ana)
Access: 2026-03-03 10:20:15.482913377 +0000
Modify: 2026-03-03 10:20:15.482913377 +0000
Change: 2026-03-03 10:20:15.482913377 +0000
 Birth: 2026-03-03 10:20:15.482913377 +0000
```

| Field                | Meaning                                                                        |
| -------------------- | ------------------------------------------------------------------------------ |
| `Size`, `Blocks`     | Length in bytes, and space used on disk in 512-byte blocks                     |
| `Inode`, `Links`     | The inode number, and how many names (hard links) point to it                  |
| `Access: (0644/...)` | Permissions in octal and in `ls` form, then owner and group as number and name |
| `Access` (time)      | Last read of the contents (atime)                                              |
| `Modify`             | Last write of the contents (mtime)                                             |
| `Change`             | Last change to the inode itself, such as permissions, owner or links (ctime)   |
| `Birth`              | When the file was created, if the filesystem records it                        |

The example is from Ubuntu 22.04 on ext4; every value differs on your machine, and the newer coreutils
in Ubuntu 24.04 writes the `Device` field in a different form.

> **Key idea** `Change` is **not** the creation time. It moves whenever anything about the inode
> changes. Creation time, where available, is `Birth`.

## Options you will actually use

| Option            | What it does                                                                          |
| ----------------- | ------------------------------------------------------------------------------------- |
| `-c FORMAT`       | Print only the fields you ask for, using `%` codes (one line per file)                |
| `--printf=FORMAT` | Like `-c`, but understands `\n` and `\t` and adds no newline at the end               |
| `-L`              | Follow a symbolic link and describe the target (by default `stat` describes the link) |
| `-f`              | Describe the filesystem the file is on instead of the file                            |
| `-t`              | Print all fields on one terse line, for scripts                                       |

Common format codes: `%n` name, `%s` size, `%a` permissions in octal, `%A` permissions as text, `%U`
and `%G` owner and group names, `%i` inode, `%h` link count, `%F` file type, `%y` modification time,
`%w` birth time.

## Examples

### See the whole record

```bash
$ stat notes.txt
```

The output has the eight lines shown above. Read `Links` and `Inode` when you investigate hard links,
and the three times when you investigate "who changed this, and when?".

### Print only the permissions and owner

```bash
$ stat -c '%a %U:%G %n' /etc/shadow /etc/passwd
640 root:shadow /etc/shadow
644 root:root /etc/passwd
```

Octal permissions are easier to compare in scripts than the `rw-` string.

### Confirm that two names are one file

```bash
$ stat -c '%i %h %n' a.txt hard.txt
1311026 2 a.txt
1311026 2 hard.txt
```

The same inode number and a link count of 2 prove a hard link (your inode numbers will differ).

### Describe a symbolic link, or its target

```bash
$ stat -c '%F' /bin
symbolic link
$ stat -L -c '%F' /bin
directory
```

`stat` looks at the link itself unless you add `-L`.

### Get a timestamp for a script

```bash
$ stat -c '%y' notes.txt
2026-03-03 10:20:15.482913377 +0000
```

`%Y` gives the same time as seconds since 1970, which you can compare with arithmetic.

## Common mistakes

- **Calling `Change` the creation time.** A `chmod` or `chown` updates `Change` today, even for a file
  created years ago.
- **Parsing `ls -l` in scripts.** Its columns change with the locale and the file's age. `stat -c`
  gives exactly the fields you ask for.
- **Copying commands from macOS.** macOS has a different `stat` (BSD), where `-c` does not exist and
  `-f` means "format". Linux examples will not work there unchanged.
- **Forgetting `-L` on links.** Without it, you get the size and times of the link, not of the file.

> **Try it** In the [playground](/playground), run `stat /etc/hosts`, then
> `stat -c '%a %U %n' /etc/shadow /etc/passwd`, then `touch t`, `stat t`, `chmod 600 t` and `stat t`
> again: which times moved?

## Good to know

- `stat` works on directories too: a directory's `Links` count is 2 plus the number of
  subdirectories it contains.
- `stat -f /` shows filesystem facts such as the block size, total and free blocks, and free inodes.
- To change the times that `stat` reports, use [`touch`](/commands/touch); to change permissions,
  [`chmod`](/commands/chmod).
