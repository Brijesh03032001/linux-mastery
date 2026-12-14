---
name: touch
category: Working with files
summary: Create an empty file, or update the timestamps of a file that already exists.
synopsis: touch [OPTION]... FILE...
package: coreutils
level: beginner
related: mkdir, stat, ls, rm, umask
lessons: files-permissions-storage/files-and-text-tools
tags: create, timestamp, empty file, mtime
---

## In one sentence

`touch` sets a file's access and modification times to now, and **creates an empty file** if the
name does not exist yet.

## How to think about it

Every file carries timestamps in its **inode** (the record the filesystem keeps about a file):

| Time                     | Meaning                                                               | Changed by `touch`?    |
| ------------------------ | --------------------------------------------------------------------- | ---------------------- |
| **atime** (access)       | Last time the contents were read                                      | Yes                    |
| **mtime** (modification) | Last time the contents were written                                   | Yes                    |
| **ctime** (change)       | Last time the inode itself changed (permissions, owner, links, times) | Yes, always set to now |

`touch` was made for the second job: telling programs such as `make` that a file is "new" without
editing it. Creating empty files is a side effect that turned out to be very handy.

> **Key idea** `touch` never changes a file's contents. An existing file keeps every byte; only its
> times move.

## Options you will actually use

| Option      | What it does                                                                          |
| ----------- | ------------------------------------------------------------------------------------- |
| `-c`        | Do not create the file if it does not exist (no error either)                         |
| `-a`        | Change only the access time                                                           |
| `-m`        | Change only the modification time                                                     |
| `-d STRING` | Use a readable date instead of now, such as `-d '2024-01-31 08:00'` or `-d yesterday` |
| `-t STAMP`  | Use a compact date `[[CC]YY]MMDDhhmm[.ss]`, such as `-t 202401310800`                 |
| `-r FILE`   | Copy the times from `FILE`                                                            |

## Examples

### Create an empty file

```bash
$ touch notes.txt
$ ls -l notes.txt
-rw-r--r-- 1 ana ana 0 Mar  3 10:40 notes.txt
```

Size 0, owned by you. The permissions come from your **umask**: with `022` you get `rw-r--r--`, and
with `002` (the usual default for regular users on Ubuntu) you get `rw-rw-r--`.

### Update the time of an existing file

```bash
$ ls -l report.txt
-rw-r--r-- 1 ana ana 512 Jan 10 08:00 report.txt
$ touch report.txt
$ ls -l report.txt
-rw-r--r-- 1 ana ana 512 Mar  3 10:41 report.txt
```

The size is still 512 bytes; only the time changed (your dates will differ).

### Create several files at once

```bash
$ touch day{1..3}.log
$ ls
day1.log  day2.log  day3.log
```

The shell expands `day{1..3}.log` into three names before `touch` runs.

### Give a file a date in the past

```bash
$ touch -d '2024-01-31 08:00' old.log
$ ls -l old.log
-rw-r--r-- 1 ana ana 0 Jan 31  2024 old.log
```

Handy for testing cleanup jobs such as `find -mtime +30`. `ls` shows the year because the date is
more than six months ago.

### Update only if the file exists

```bash
$ touch -c missing.txt
$ ls missing.txt
ls: cannot access 'missing.txt': No such file or directory
```

`-c` refuses to create anything, so a typo in a name cannot leave a stray empty file behind.

## Common mistakes

- **Expecting `touch` to empty a file.** It does not. To truncate a file to zero bytes, use
  `: > file` or `truncate -s 0 file`.
- **Touching a file in a directory that does not exist.** `touch logs/app.log` fails with
  `touch: cannot touch 'logs/app.log': No such file or directory`. Create the directory first with
  [`mkdir -p logs`](/commands/mkdir).
- **A typo that creates a new file.** `touch reprot.txt` quietly creates a second, empty file instead
  of updating `report.txt`. Use `-c` when you mean "update only".
- **Trying to set the ctime.** No option sets the inode change time; any change to a file, including
  `touch`, sets it to now.

> **Try it** In the [playground](/playground), run `touch a.txt`, `stat a.txt`, then `touch a.txt` again
> and `stat a.txt`, and compare the `Modify` and `Change` lines.

## Good to know

- To see all the timestamps of a file at once, use [`stat`](/commands/stat).
- Reading a file does not always update its atime: Ubuntu mounts filesystems with `relatime`, which
  updates atime on a read only if the file changed since it was last read, or the stored atime is more
  than 24 hours old. This saves disk writes.
- `touch -h link` changes the times of a symbolic link itself instead of the file it points to.
