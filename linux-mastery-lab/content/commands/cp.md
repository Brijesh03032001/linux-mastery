---
name: cp
category: Working with files
summary: Copy files and directories, creating new and independent files.
synopsis: cp [OPTION]... [-T] SOURCE DEST
package: coreutils
level: beginner
related: mv, rm, ln, mkdir, tar
lessons: files-permissions-storage/files-and-text-tools, files-permissions-storage/hard-links-vs-symlinks
tags: copy, backup, recursive, archive
---

## In one sentence

`cp` ("copy") reads a file and writes its contents to a **new, separate file**, so that changing one
never affects the other.

## How to think about it

A copy is a brand-new file with its own **inode** (the filesystem's record of a file). After
`cp a.txt b.txt` you have two files that happen to hold the same bytes today. Compare this with a
hard link, which is a second name for the _same_ file (see [`ln`](/commands/ln)).

`cp` has two shapes, and the last argument decides which one you get:

| Command                  | Meaning                                                                 |
| ------------------------ | ----------------------------------------------------------------------- |
| `cp a.txt b.txt`         | Copy `a.txt` to a file named `b.txt` (overwriting `b.txt` if it exists) |
| `cp a.txt b.txt backup/` | Copy both files _into_ the existing directory `backup`                  |

By default the copy belongs to **you**, gets a fresh modification time, and takes the source's
permissions minus your umask. Use `-a` or `-p` when the copy must keep the original owner, mode and
times, as backups should.

> **Key idea** `cp` overwrites an existing destination without asking. Add `-i` when that would hurt.

## Options you will actually use

| Option | What it does                                                                                   |
| ------ | ---------------------------------------------------------------------------------------------- |
| `-r`   | Copy directories recursively, with everything inside them (`-R` is the same)                   |
| `-a`   | Archive: recursive, and keep permissions, ownership, timestamps and symbolic links as they are |
| `-p`   | Keep mode, ownership and timestamps (without recursing)                                        |
| `-i`   | Ask before overwriting an existing file                                                        |
| `-n`   | Never overwrite an existing file                                                               |
| `-u`   | Copy only when the source is newer than the destination, or the destination is missing         |
| `-v`   | Print each copy as it happens                                                                  |

## Examples

### Make a quick backup of a file

```bash
$ cp nginx.conf nginx.conf.bak
```

Two separate files now exist. Edit `nginx.conf` freely; the `.bak` copy will not change.

### Copy several files into a directory

```bash
$ cp -v a.txt b.txt backup/
'a.txt' -> 'backup/a.txt'
'b.txt' -> 'backup/b.txt'
```

When the last argument is a directory, every file before it is copied into it. `-v` shows each step.

### Copy a directory

```bash
$ cp projects projects-copy
cp: -r not specified; omitting directory 'projects'
$ cp -r projects projects-copy
```

Without `-r`, `cp` skips directories. With it, the whole tree is copied.

### Back up a configuration tree exactly as it is

```bash
$ sudo cp -a /etc/nginx /etc/nginx.bak
```

`-a` keeps owners, permissions, times and links, so the backup can be restored without surprises.

### Ask before overwriting

```bash
$ cp -i new.conf app.conf
cp: overwrite 'app.conf'?
```

Type `y` to replace the file or `n` to keep it.

## Common mistakes

- **Forgetting `-r` for a directory.** You get `cp: -r not specified; omitting directory 'name'` and
  nothing is copied.
- **A glob with only two matches.** If `*.txt` expands to `a.txt b.txt`, then `cp *.txt` becomes
  `cp a.txt b.txt` and silently overwrites `b.txt`. Always give an explicit destination.
- **Copying into an existing directory twice.** `cp -r site backup` creates `backup` the first time,
  but the second time `backup` exists, so you get `backup/site`. Check with `ls backup`.
- **Losing ownership and times.** A plain `cp` makes you the owner and stamps the current time. For
  backups, use `cp -a`.
- **Expecting a symbolic link to be copied as a link.** Without `-r` or `-a`, `cp link file` copies
  the _contents_ of the target. Use `cp -P` or `cp -a` to copy the link itself.

> **Try it** In the [playground](/playground), run `cp /etc/hosts myhosts`, then
> `ls -li /etc/hosts myhosts` (different inode numbers), then `mkdir box`, `cp box box2` (read the
> error) and `cp -r box box2`.

## Good to know

- Copying a file onto itself is refused: `cp: 'a.txt' and 'a.txt' are the same file`.
- `cp -r` copies symbolic links inside the tree as links, while a plain `cp` of a single link copies
  the target's contents.
- For large trees, or copies between machines, `rsync -a` can resume and copy only what changed.
