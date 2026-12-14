---
name: wc
category: Viewing and searching text
summary: Count the lines, words and bytes in files or in a pipeline.
synopsis: wc [OPTION]... [FILE]...
package: coreutils
level: beginner
related: grep, sort, uniq, cut, head
lessons: files-permissions-storage/files-and-text-tools
tags: count, lines, words, bytes
---

## In one sentence

`wc` ("word count") counts the **lines**, **words** and **bytes** in its input.

## How to think about it

`wc` reads everything and reports totals. With no options it prints three numbers, then the file
name:

```text
 2  5 24 notes.txt
 │  │  │
 │  │  └─ bytes
 │  └──── words (runs of characters separated by spaces, tabs or newlines)
 └─────── lines (more exactly: newline characters)
```

Most of the time you want only one of them, and `wc -l` ("how many lines?") is by far the most used,
usually at the end of a pipeline: "how many users?", "how many errors?", "how many files?".

> **Key idea** `wc -l FILE` prints the count **and** the name. `wc -l < FILE` (or a pipe) prints
> only the number, which is what scripts want.

## Options you will actually use

| Option | What it does                                                         |
| ------ | -------------------------------------------------------------------- |
| `-l`   | Count lines (newline characters)                                     |
| `-w`   | Count words                                                          |
| `-c`   | Count bytes                                                          |
| `-m`   | Count characters (differs from bytes for non-ASCII text such as `é`) |
| `-L`   | Print the length of the longest line                                 |

## Examples

### Count the lines in a file

```bash
$ wc -l /etc/passwd
34 /etc/passwd
```

One line per account, so this is the number of accounts (yours will differ).

### Get only the number

```bash
$ wc -l < /etc/passwd
34
```

When `wc` reads standard input it has no file name to print, so you get a bare number.

### See all three counts

```bash
$ cat notes.txt
one two three
four five
$ wc notes.txt
 2  5 24 notes.txt
```

2 lines, 5 words, 24 bytes (14 for the first line and 10 for the second, counting each newline).

### Count the results of another command

```bash
$ grep -v nologin /etc/passwd | wc -l
```

Any command's output can be counted. `ls /etc | wc -l` counts the names in `/etc` in the same way.

### Compare bytes and characters

```bash
$ printf 'café\n' | wc -c
6
$ printf 'café\n' | wc -m
5
```

In UTF-8, `é` takes two bytes but is one character, so the two counts differ (`-m` needs a UTF-8
locale, the default on Ubuntu).

## Common mistakes

- **Missing the last line.** `wc -l` counts newline characters. A file whose last line has no newline
  at the end reports one line fewer than you see.
- **Getting a name when you wanted a number.** `count=$(wc -l file)` stores `34 file`. Use
  `count=$(wc -l < file)`.
- **Calling `-c` a character count.** `-c` counts bytes; `-m` counts characters.
- **Trusting `ls | wc -l` as an exact file count.** A file name that contains a newline counts as two
  lines. Such names are rare, but scripts that must be exact should not count lines of `ls` output.

> **Try it** In the [playground](/playground), run `wc -l /etc/passwd`, `wc -l < /etc/passwd`,
> `wc /etc/hosts` and `grep nologin /etc/passwd | wc -l`, and explain the difference between the
> first two outputs.

## Good to know

- With several files, `wc` prints one line per file and a final `total` line.
- `grep -c PATTERN file` counts matching lines directly, without a pipe into `wc -l`.
- Error messages name the file without quotes: `wc: notes.txt: No such file or directory`.
