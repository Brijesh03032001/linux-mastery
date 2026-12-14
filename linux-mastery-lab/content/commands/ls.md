---
name: ls
category: Navigating the filesystem
summary: List the files in a directory, with their permissions, owners, sizes and times on request.
synopsis: ls [OPTION]... [FILE]...
package: coreutils
level: beginner
related: cd, stat, file, find, chmod
lessons: processes-and-environment/path-and-command-lookup, processes-and-environment/script-permission-denied, files-permissions-storage/hard-links-vs-symlinks
tags: list, directory, permissions, hidden files
---

## In one sentence

`ls` ("list") prints the names inside a directory and, with `-l`, the details the filesystem keeps
about each one.

## How to think about it

A **directory** is a list of names, each pointing to an **inode**: the record that holds a file's
type, permissions, owner, size and times (but not its name). Plain `ls` reads only the names. `ls -l`
also reads each inode and prints one line per file:

```text
-rw-r--r-- 1 ana devs 1024 Mar  3 10:20 notes.txt
│└───┬───┘ │ │   │    │    │            └─ name
│    │     │ │   │    │    └─ last modification time
│    │     │ │   │    └─ size in bytes
│    │     │ │   └─ group
│    │     │ └─ owner
│    │     └─ link count (how many names point to this inode)
│    └─ permissions: owner, group, others
└─ type: - file, d directory, l symbolic link
```

Names that start with a dot (`.bashrc`, `.ssh`) are **hidden**: `ls` skips them unless you ask with
`-a` or `-A`.

> **Key idea** `ls DIR` shows what is _inside_ the directory. To see the directory's _own_
> permissions, add `-d`.

## Options you will actually use

| Option | What it does                                                                              |
| ------ | ----------------------------------------------------------------------------------------- |
| `-l`   | Long format: one line per file with type, permissions, links, owner, group, size and time |
| `-a`   | Show all entries, including hidden ones and `.` and `..` (`-A` hides only `.` and `..`)   |
| `-h`   | With `-l`, print sizes as `4.0K`, `12M`, `1.3G` instead of bytes                          |
| `-t`   | Sort by modification time, newest first                                                   |
| `-r`   | Reverse the sort order (so `-ltr` puts the newest file last, next to your prompt)         |
| `-S`   | Sort by size, largest first                                                               |
| `-d`   | List a directory itself, not its contents                                                 |
| `-i`   | Print each file's inode number                                                            |

## Examples

### See everything in your home directory

```bash
$ ls -la
total 28
drwxr-x--- 3 ana  ana  4096 Mar  3 10:15 .
drwxr-xr-x 3 root root 4096 Mar  1 09:00 ..
-rw-r--r-- 1 ana  ana   220 Mar  1 09:00 .bash_logout
-rw-r--r-- 1 ana  ana  3771 Mar  1 09:00 .bashrc
-rw-r--r-- 1 ana  ana   807 Mar  1 09:00 .profile
drwxr-xr-x 2 ana  ana  4096 Mar  3 10:15 projects
-rw-r--r-- 1 ana  ana    96 Mar  3 10:12 todo.txt
```

`.` is the directory itself and `..` its parent. `total` is the disk space used, in 1 KiB blocks. Your
names, sizes and dates will differ.

### Find the file you changed last

```bash
$ ls -ltr /var/log
```

`-t` sorts by time and `-r` reverses it, so the most recently written log is the last line, right
above your prompt.

### Check a directory's own permissions

```bash
$ ls -ld /tmp
drwxrwxrwt 12 root root 4096 Mar  3 10:20 /tmp
```

Without `-d` you would get the contents of `/tmp`. The final `t` is the sticky bit (the link count,
size and date are examples).

### See a symbolic link instead of following it

```bash
$ ls -l /bin
lrwxrwxrwx 1 root root 7 Mar 21  2022 /bin -> usr/bin
```

The `l` type and the arrow show a link; its size, 7, is the length of the text `usr/bin` (the date
will differ). Plain `ls /bin` would follow the link and list the programs in `/usr/bin`.

### Prove two names are the same file

```bash
$ ls -li a.txt hard.txt
1311026 -rw-r--r-- 2 ana ana 6 Mar  3 11:00 a.txt
1311026 -rw-r--r-- 2 ana ana 6 Mar  3 11:00 hard.txt
```

Same inode number and a link count of 2: these are two hard links to one file. Inode numbers differ
on every machine.

### Find the biggest files in a directory

```bash
$ ls -lhS ~/Downloads | head -n 5
```

`-S` sorts by size and `-h` makes the sizes readable; [`head`](/commands/head) keeps the first lines.

## Common mistakes

- **Parsing `ls` output in scripts.** File names can contain spaces and even newlines, which break
  `for f in $(ls)`. Use a glob (`for f in *.log`) or [`find`](/commands/find) instead.
- **Forgetting `-d`.** `ls -l mydir` shows the files inside, not `mydir`'s permissions.
- **Thinking a file is missing because it is hidden.** `ls` skips dot files. Use `ls -A`.
- **Reading a directory's size as the size of its contents.** The `4096` on a directory line is the
  size of the list of names, not of the files. Use `du -sh mydir` for the total.
- **A pattern that matches nothing.** `ls *.txt` in a directory without `.txt` files prints
  `ls: cannot access '*.txt': No such file or directory`, because the shell passed the pattern on
  unchanged.

> **Try it** In the [playground](/playground), run `ls -la`, `ls -ld /tmp`, `ls -l /bin` and
> `ls -li /etc/hostname`, and name each column of the long lines out loud.

## Good to know

- On Ubuntu, `~/.bashrc` defines `alias ls='ls --color=auto'`, plus `ll` (`ls -alF`), `la` (`ls -A`)
  and `l` (`ls -CF`).
- A `+` after the permissions (`-rw-r-----+`) means the file has an ACL; see
  [`getfacl`](/commands/getfacl).
- The time shown is the modification time. `ls -lu` shows the access time and `ls -lc` the inode
  change time; [`stat`](/commands/stat) shows all of them at once.
- Files older than about six months show the year instead of the time, as in `Mar 21  2022`.
