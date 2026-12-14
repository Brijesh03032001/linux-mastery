---
name: chmod
category: Permissions and ownership
summary: Change who may read, write or execute a file or directory.
synopsis: chmod [OPTION]... MODE[,MODE]... FILE...
package: coreutils
level: beginner
related: chown, chgrp, umask, ls, stat
lessons: files-permissions-storage/users-groups-permissions-acls, processes-and-environment/script-permission-denied
tags: permissions, mode, executable, octal
---

## In one sentence

`chmod` ("change mode") changes a file's **permission bits**: the nine switches that decide whether
the owner, the group and everyone else may **read**, **write** or **execute** it.

## How to think about it

Every file has three classes of people and three kinds of access, nine switches in all. `ls -l`
shows them as a ten-character string:

```text
-rwxr-x---
│└┬┘└┬┘└┬┘
│ │  │  └─ others: no access
│ │  └──── group: read and execute
│ └─────── owner (user): read, write, execute
└───────── type: - is a regular file, d is a directory
```

You can describe a change in two ways:

| Style    | Example               | Reads as                                           |
| -------- | --------------------- | -------------------------------------------------- |
| Symbolic | `chmod u+x deploy.sh` | "for the **u**ser (owner), **add** e**x**ecute"    |
| Octal    | `chmod 640 notes.txt` | owner `6` = rw-, group `4` = r--, others `0` = --- |

In octal, each digit is the sum of **4** (read) + **2** (write) + **1** (execute). So 7 is `rwx`,
6 is `rw-`, 5 is `r-x`, 4 is `r--` and 0 is `---`.

> **Key idea** Symbolic mode _changes_ only the bits you name and leaves the rest alone. Octal mode
> _replaces_ all nine bits at once. Use symbolic for small fixes, octal when you know the exact result
> you want.

## Options you will actually use

| Option              | What it does                                                         |
| ------------------- | -------------------------------------------------------------------- |
| `-R`                | Apply the change recursively to a directory and everything inside it |
| `-v`                | Print a line for every file processed                                |
| `-c`                | Like `-v`, but only for files that actually changed                  |
| `--reference=RFILE` | Copy the mode of `RFILE` instead of giving one                       |

## Examples

### Make a script executable for its owner

```bash
$ chmod u+x deploy.sh
$ ls -l deploy.sh
-rwxr--r-- 1 ana ana 220 Mar  3 10:15 deploy.sh
```

`u+x` adds execute for the owner only. Now `./deploy.sh` runs (the size and date are examples).

### Set exact permissions with octal

```bash
$ chmod 640 notes.txt
$ ls -l notes.txt
-rw-r----- 1 ana devs 1024 Mar  3 10:20 notes.txt
```

Owner may read and write, the `devs` group may read, everyone else gets nothing.

### See exactly what changed

```bash
$ chmod -v 644 notes.txt
mode of 'notes.txt' changed from 0640 (rw-r-----) to 0644 (rw-r--r--)
```

`-v` reports the old and the new mode, in octal and in `ls` form, for every file it processes.

### Remove access for everyone outside the group

```bash
$ chmod o-rwx report.pdf
```

Others lose read, write and execute; the owner's and the group's bits stay exactly as they were.

### Give a shared directory the setgid bit

```bash
$ sudo chmod g+s /srv/team
```

New files created inside `/srv/team` now belong to the directory's group, and new subdirectories inherit
the setgid bit, which is what a shared team folder needs. `sudo` is needed because root owns the
directory.

## Common mistakes

- **`chmod 777` to "fix" an error.** It lets every user on the machine change or replace the file.
  Find the one bit that is missing instead (usually `u+x` for a script, or `x` on a directory).
- **Forgetting directories need `x`.** To `cd` into a directory, or reach anything inside it, you need
  execute permission on it, and on every directory above it.
- **`chmod -R 755` on a tree of files.** It marks every file executable. For directories only, use
  `find dir -type d -exec chmod 755 {} +`.
- **Expecting `chmod` on a symlink to change the link.** On Linux it changes the file the link points
  to; a symlink's own permission bits are not used.

> **Try it** In the [playground](/playground), run `touch t.sh`, `ls -l t.sh`, `chmod u+x t.sh` and
> `ls -l t.sh` again, and watch the fourth character change from `-` to `x`.

## Good to know

- When you give no class letter (as in `chmod +x file`), the change applies to everyone, except for bits
  that your **umask** blocks. The usual umasks (`022` or `002`) block no `x` bit, so `chmod +x` on a
  `rw-r--r--` file gives `rwxr-xr-x`. But with umask `022`, `chmod +w file` adds write for the owner
  only; write `chmod a+w` if you really mean everyone.
- Only the file's owner, or root, can change its mode. Anyone else gets
  `chmod: changing permissions of 'file': Operation not permitted`.
