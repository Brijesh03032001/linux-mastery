---
name: ln
category: Working with files
summary: Create hard links and symbolic links, extra names that lead to an existing file.
synopsis: ln [OPTION]... [-T] TARGET LINK_NAME
package: coreutils
level: intermediate
related: readlink, realpath, stat, ls, find, cp
lessons: files-permissions-storage/hard-links-vs-symlinks
tags: link, symlink, hard link, inode
---

## In one sentence

`ln` ("link") gives an existing file another name: a **hard link** by default, or a **symbolic link**
with `-s`.

## How to think about it

A file's data and details live in an **inode**; a **directory entry** maps a name to that inode. The
two kinds of link differ in what the new name points to:

|                          | Hard link (`ln a.txt b.txt`)         | Symbolic link (`ln -s a.txt b.txt`)           |
| ------------------------ | ------------------------------------ | --------------------------------------------- |
| What it is               | A second name for the **same inode** | A tiny separate file that **contains a path** |
| Delete the original name | The other name still works           | The link breaks ("dangling")                  |
| Across filesystems       | No                                   | Yes                                           |
| To a directory           | No                                   | Yes                                           |
| `ls -l` shows            | A normal file with link count 2      | `l` type and `b.txt -> a.txt`                 |

The argument order is the same as `cp`: **the thing that exists first, the new name second**.

> **Key idea** A hard link is another name for the file. A symbolic link is a signpost to a _name_,
> and a relative signpost is read from the directory where the link sits.

## Options you will actually use

| Option | What it does                                                                                                         |
| ------ | -------------------------------------------------------------------------------------------------------------------- |
| `-s`   | Make a symbolic link instead of a hard link                                                                          |
| `-f`   | Remove an existing file at the link name first                                                                       |
| `-n`   | If the link name is a symbolic link to a directory, replace it instead of creating a link inside it (use with `-sf`) |
| `-r`   | With `-s`, store a path relative to the link's location                                                              |
| `-v`   | Print each link created                                                                                              |
| `-i`   | Ask before replacing an existing file                                                                                |

## Examples

### Create a hard link

```bash
$ ln a.txt hard.txt
$ ls -li a.txt hard.txt
1311026 -rw-r--r-- 2 ana ana 6 Mar  3 11:00 a.txt
1311026 -rw-r--r-- 2 ana ana 6 Mar  3 11:00 hard.txt
```

Same inode number, link count 2: one file, two names (the numbers will differ on your machine).

### Create a symbolic link

```bash
$ ln -s a.txt soft.txt
$ ls -l soft.txt
lrwxrwxrwx 1 ana ana 5 Mar  3 11:01 soft.txt -> a.txt
```

The link's size, 5, is the length of the path it stores, `a.txt`.

### Point a stable name at the current release

```bash
$ ln -sfn releases/2026-12-14 current
$ ls -l current
lrwxrwxrwx 1 ana ana 19 Mar  3 11:05 current -> releases/2026-12-14
```

Deploy tools repoint `current` like this. Without `-n`, `ln` would follow the old `current` link into
the previous release directory and create the new link inside it.

### Link with an absolute path, or let ln compute a relative one

```bash
$ sudo ln -sv /etc/nginx/sites-available/site /etc/nginx/sites-enabled/site
'/etc/nginx/sites-enabled/site' -> '/etc/nginx/sites-available/site'
$ sudo ln -sr /opt/app/releases/v2 /opt/app/current
```

An absolute target works from anywhere. `-r` stores `releases/v2`, which keeps working if the whole
`/opt/app` tree moves.

### Read the "already exists" error

```bash
$ ln -s a.txt soft.txt
ln: failed to create symbolic link 'soft.txt': File exists
```

Remove the old name first, or add `-f` to replace it.

## Common mistakes

- **Swapping the arguments.** `ln -s LINK_NAME TARGET` is backwards. Say it as "link **to** this,
  **called** that": `ln -s /real/path newname`.
- **Relative targets from another directory.** `ln -s notes.txt /tmp/n` stores the text `notes.txt`,
  which is then looked up inside `/tmp`, so the link is broken. Use an absolute path or `-r`.
- **Hard links across filesystems.** They are impossible, because inode numbers only mean something
  inside one filesystem: `ln: failed to create hard link 'b' => 'a': Invalid cross-device link`. Use
  `-s`.
- **Hard links to directories.** Linux refuses them (`hard link not allowed for directory`) to keep the
  tree free of loops. Use a symbolic link.

> **Try it** In the [playground](/playground), run `touch a.txt`, `ln a.txt hard.txt`,
> `ln -s a.txt soft.txt` and `ls -li`, then `rm a.txt` and try `cat hard.txt` and `cat soft.txt`.

## Good to know

- `ls -l` always shows `lrwxrwxrwx` for a symbolic link; those bits are ignored, and the target's
  permissions apply.
- [`readlink`](/commands/readlink) prints what a link points to, and `find . -xtype l` finds broken
  links.
- The full story, with diagrams, is in
  [Lesson 4.2](../04-files-permissions-storage/02-hard-links-vs-symlinks/lesson.md).
