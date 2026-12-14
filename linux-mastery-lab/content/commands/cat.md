---
name: cat
category: Viewing and searching text
summary: Print files to the screen, or join several files into one stream.
synopsis: cat [OPTION]... [FILE]...
package: coreutils
level: beginner
related: less, head, tail, tee, grep
lessons: files-permissions-storage/files-and-text-tools
tags: print, concatenate, view, stdin
---

## In one sentence

`cat` ("concatenate") reads files in order and writes their contents, unchanged, to standard output.

## How to think about it

`cat` is the simplest possible filter: bytes in, the same bytes out. Give it one file and it prints
that file. Give it several and it prints them one after another, which is where the name comes from.
Give it no file (or `-`) and it reads **standard input**, the keyboard or a pipe.

```text
cat part1.txt part2.txt  ──►  contents of part1.txt, then contents of part2.txt  ──►  screen or > file
```

It is perfect for short files. For anything longer than a screen, [`less`](/commands/less) lets you
scroll and search, and [`head`](/commands/head) or [`tail`](/commands/tail) show only one end.

> **Key idea** `cat` does not page, wrap or interpret anything. If a file contains odd characters,
> `cat -A` makes them visible.

## Options you will actually use

| Option | What it does                                                                              |
| ------ | ----------------------------------------------------------------------------------------- |
| `-n`   | Number every output line                                                                  |
| `-b`   | Number only the lines that are not blank                                                  |
| `-A`   | Show invisible characters: `$` at each line end, `^I` for tabs, `^M` for carriage returns |
| `-s`   | Squeeze runs of blank lines into a single blank line                                      |
| `-E`   | Show `$` at the end of each line (part of `-A`)                                           |
| `-T`   | Show tabs as `^I` (part of `-A`)                                                          |

## Examples

### Print a short file

```bash
$ cat /etc/hostname
web1
```

Your machine's name will differ.

### Number the lines

```bash
$ cat todo.txt
buy milk

call Sam
$ cat -n todo.txt
     1  buy milk
     2
     3  call Sam
```

`-n` counts every line, including the blank one; `-b` would number only `buy milk` and `call Sam`.

### Join files into one

```bash
$ cat header.csv data-jan.csv data-feb.csv > all.csv
```

The shell's `>` sends the combined output into a new file.

### Find hidden Windows line endings

```bash
$ cat -A fo.sh
#!/bin/bash^M$
echo hello^M$
```

Each `^M` before the `$` is a carriage return. That is why this script fails with a `bad interpreter`
error; convert it with `sed -i 's/\r$//' fo.sh` (see [`sed`](/commands/sed)).

### Type a small file without an editor

```bash
$ cat > notes.txt
first line
second line
```

`cat` copies what you type into `notes.txt`. Press **Ctrl+D** on an empty line to finish.

## Common mistakes

- **Reading and writing the same file.** `cat a.txt b.txt > a.txt` empties `a.txt` before `cat` even
  starts, because the shell opens the output first. Write to a new file, then rename it.
- **`cat` on a binary file.** Programs and images can fill the terminal with garbage and confuse it.
  Ask [`file`](/commands/file) first; if the screen is already scrambled, type `reset`.
- **Using `cat` for long files.** Thousands of lines scroll past. Use `less`, or `head` and `tail`.
- **Piping `cat` into a command that can read files itself.** `cat app.log | grep ERROR` works, but
  `grep ERROR app.log` is simpler and lets `grep` print file names when you search several files.

> **Try it** In the [playground](/playground), run `cat /etc/hostname`, `cat -n /etc/hosts`,
> `cat /etc/hostname /etc/hostname` and `cat -A /etc/hosts`, and explain every `$` you see.

## Good to know

- `tac` prints a file's lines in reverse order, last line first.
- `cat` with no arguments waits for keyboard input; press Ctrl+D to end it or Ctrl+C to abandon it.
- Error messages name the file without quotes, for example `cat: notes.txt: No such file or directory`.
