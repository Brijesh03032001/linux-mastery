---
name: head
category: Viewing and searching text
summary: Print the first lines (or bytes) of files or of a pipeline.
synopsis: head [OPTION]... [FILE]...
package: coreutils
level: beginner
related: tail, less, cat, sort, wc
lessons: files-permissions-storage/files-and-text-tools
tags: first lines, preview, pipeline
---

## In one sentence

`head` prints the **beginning** of its input: the first 10 lines unless you ask for another number.

## How to think about it

`head` is a filter that lets the first N lines through and then stops. It is how you peek at a file
without opening it, and how you cut a long, sorted list down to its "top N".

```text
sort -rn counts.txt  ──►  head -n 3  ──►  only the three largest
```

Because it stops reading early, `head` is instant even on huge files.

> **Key idea** `head` = the first lines, [`tail`](/commands/tail) = the last lines. Combine them to
> pull lines out of the middle.

## Options you will actually use

| Option  | What it does                                                      |
| ------- | ----------------------------------------------------------------- |
| `-n N`  | Print the first `N` lines (the default is 10)                     |
| `-n -N` | Print everything except the last `N` lines                        |
| `-c N`  | Print the first `N` bytes instead of lines                        |
| `-q`    | Never print the `==> file <==` headers when reading several files |
| `-v`    | Always print the header, even for a single file                   |

## Examples

### Peek at the start of a file

```bash
$ head -n 3 /etc/passwd
root:x:0:0:root:/root:/bin/bash
daemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin
bin:x:2:2:bin:/bin:/usr/sbin/nologin
```

These three accounts come first on every Ubuntu system.

### Look at several files at once

```bash
$ head -n 1 /etc/hostname /etc/os-release
==> /etc/hostname <==
web1

==> /etc/os-release <==
PRETTY_NAME="Ubuntu 22.04.4 LTS"
```

With more than one file, `head` labels each part (your host name and release will differ).

### Keep only the top results of a pipeline

```bash
$ ls -t ~/Downloads | head -n 5
```

`ls -t` sorts newest first, and `head` keeps the five most recent names.

### Drop the last lines

```bash
$ cat steps.txt
one
two
three
four
$ head -n -1 steps.txt
one
two
three
```

A minus sign before the number means "all but the last N".

### Print a line from the middle

```bash
$ head -n 20 /etc/passwd | tail -n 1
```

The first 20 lines, then the last of those: line 20 exactly.

## Common mistakes

- **Expecting a total across files.** `head -n 5 *.log` prints five lines _per file_, each under its own
  header.
- **Mixing up `-n -N` and `tail -n +N`.** `head -n -2` drops the last two lines; `tail -n +2` starts at
  line 2 (drops the first line).
- **Using `head` to find the newest log lines.** New lines are added at the end of a log. You want
  [`tail`](/commands/tail).

> **Try it** In the [playground](/playground), run `head -n 3 /etc/passwd`, then
> `head -n 1 /etc/hostname /etc/hosts`, then `cut -d: -f1 /etc/passwd | head -n 5`.

## Good to know

- The old short form `head -5` still works and means `head -n 5`.
- `head -c 16 /dev/urandom | od -x` is a classic way to look at a few random bytes.
- Error messages quote the file name: `head: cannot open 'x' for reading: No such file or directory`.
