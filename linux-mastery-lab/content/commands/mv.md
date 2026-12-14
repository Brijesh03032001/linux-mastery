---
name: mv
category: Working with files
summary: Move or rename files and directories.
synopsis: mv [OPTION]... [-T] SOURCE DEST
package: coreutils
level: beginner
related: cp, rm, ln, mkdir
lessons: files-permissions-storage/files-and-text-tools, files-permissions-storage/hard-links-vs-symlinks
tags: move, rename
---

## In one sentence

`mv` ("move") gives a file or directory a new name, a new location, or both, without making a copy.

## How to think about it

A file's name is not stored in the file. It lives in a **directory entry** that points to the file's
**inode** (its record of owner, permissions, size and data). On the same filesystem, `mv` only removes
the old entry and writes a new one. The inode and the data do not move at all, which is why renaming
a 50 GB file is instant.

When the destination is on a **different filesystem** (another disk or partition), an entry there
cannot point to an inode here. `mv` then falls back to copy-then-delete, which takes time and gives
the file a new inode.

| Command                   | Meaning                                    |
| ------------------------- | ------------------------------------------ |
| `mv draft.txt final.txt`  | Rename                                     |
| `mv final.txt archive/`   | Move into the existing directory `archive` |
| `mv a.txt b.txt archive/` | Move several files into `archive`          |

> **Key idea** `mv` overwrites an existing destination file without asking, exactly like `cp`. Use
> `-i` or `-n` when that matters.

## Options you will actually use

| Option   | What it does                                                                           |
| -------- | -------------------------------------------------------------------------------------- |
| `-i`     | Ask before overwriting an existing file                                                |
| `-n`     | Never overwrite an existing file                                                       |
| `-v`     | Print each move as it happens                                                          |
| `-u`     | Move only when the source is newer than the destination, or the destination is missing |
| `-b`     | Keep a backup of any file that would be overwritten (named with a trailing `~`)        |
| `-t DIR` | Name the destination directory first, which is handy with `xargs`                      |

## Examples

### Rename a file

```bash
$ mv -v draft.txt final.txt
renamed 'draft.txt' -> 'final.txt'
```

Without `-v`, `mv` prints nothing when it succeeds.

### Move files into a directory

```bash
$ mv *.jpg photos/
```

Every `.jpg` in the current directory goes into `photos`. The trailing `/` makes your intent clear and
fails loudly if `photos` is not a directory.

### See that the inode does not change

```bash
$ ls -i report.txt
1311045 report.txt
$ mv report.txt archive/
$ ls -i archive/report.txt
1311045 archive/report.txt
```

Same inode number: the file did not move on disk, only its name did (your number will differ).

### Rename a directory

```bash
$ mv old-project new-project
```

No `-r` is needed: renaming a directory changes one entry, whatever is inside it.

### Avoid overwriting by accident

```bash
$ mv -i new.conf app.conf
mv: overwrite 'app.conf'?
```

Answer `n` to keep the existing `app.conf`.

## Common mistakes

- **Silently replacing a file.** `mv notes.txt todo.txt` destroys the old `todo.txt` if it existed. Add
  `-i` (or `alias mv='mv -i'` in `~/.bashrc`) while you are learning.
- **Moving into a directory you thought was a file name.** If `backup` is an existing directory,
  `mv data backup` puts `data` _inside_ it as `backup/data` instead of renaming it.
- **Breaking a relative symbolic link.** A link like `../config.yml` is resolved from where the link
  sits. Move the link elsewhere and it can point to nothing. See
  [Lesson 4.2](../04-files-permissions-storage/02-hard-links-vs-symlinks/lesson.md).
- **Expecting a fast move across disks.** Moving a large file to another filesystem copies every byte,
  and the source disappears only at the end.

> **Try it** In the [playground](/playground), run `touch old.txt`, `ls -i old.txt`,
> `mv -v old.txt new.txt` and `ls -i new.txt`, and check that the inode number stayed the same.

## Good to know

- A rename within one filesystem is **atomic**: other programs see either the old name or the new
  one, never a half-moved file. That is why tools write a temporary file and then `mv` it over the
  real one.
- Moving a file requires write and execute permission on both directories, not on the file itself.
- To rename many files by a pattern, use a loop such as
  `for f in *.jpeg; do mv -- "$f" "${f%.jpeg}.jpg"; done`.
