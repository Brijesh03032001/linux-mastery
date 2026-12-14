---
name: sort
category: Transforming text
summary: Sort lines of text alphabetically, numerically, by column or by human-readable size.
synopsis: sort [OPTION]... [FILE]...
package: coreutils
level: intermediate
related: uniq, cut, awk, head, wc
lessons: files-permissions-storage/files-and-text-tools
tags: sort, order, columns, pipeline
---

## In one sentence

`sort` reads all its input lines and prints them **in order**: as text by default, or as numbers,
sizes or versions when you ask.

## How to think about it

Unlike most filters, `sort` cannot print anything until it has read **every** line, because the last
line might belong first. Then it compares lines using a **key**, by default the whole line compared as
text, character by character.

That default surprises people with numbers: as text, `10` comes before `9` because the character `1`
comes before `9`. Tell `sort` what kind of data it is looking at:

| Data                           | Option | Order                       |
| ------------------------------ | ------ | --------------------------- |
| Words                          | (none) | `apple`, `banana`, `cherry` |
| Numbers                        | `-n`   | `9`, `10`, `100`            |
| Sizes from `du -h` or `ls -lh` | `-h`   | `900K`, `12M`, `1.5G`       |
| Version numbers                | `-V`   | `1.9`, `1.10`, `1.11`       |

To sort by a column, name the separator with `-t` and the field with `-k`.

> **Key idea** `sort | uniq -c | sort -rn` is the classic "count and rank" pipeline: group identical
> lines, count each group, then put the biggest counts first.

## Options you will actually use

| Option    | What it does                                                                                                           |
| --------- | ---------------------------------------------------------------------------------------------------------------------- |
| `-n`      | Compare as numbers                                                                                                     |
| `-r`      | Reverse the order (largest or last first)                                                                              |
| `-k N,N`  | Sort by field `N` only (`-k 3,3n`: by field 3, numerically)                                                            |
| `-t C`    | Fields are separated by the character `C` (by default fields split at blanks, and each field keeps its leading blanks) |
| `-u`      | Output only the first of each group of equal lines                                                                     |
| `-h`      | Compare human-readable sizes such as `2K`, `10M`, `1G`                                                                 |
| `-V`      | Compare version numbers naturally                                                                                      |
| `-o FILE` | Write the result to `FILE`, which may be the input file                                                                |

## Examples

### Sort numbers correctly

```bash
$ cat sizes.txt
10
9
100
$ sort sizes.txt
10
100
9
$ sort -n sizes.txt
9
10
100
```

Without `-n` the lines are compared as text.

### Sort a file by one column

```bash
$ sort -t: -k3,3n /etc/passwd | head -n 3
root:x:0:0:root:/root:/bin/bash
daemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin
bin:x:2:2:bin:/bin:/usr/sbin/nologin
```

Fields are separated by `:`, and the third field is the numeric user ID.

### Find the largest directories

```bash
$ du -sh /var/* 2>/dev/null | sort -h | tail -n 5
```

`du -h` prints sizes like `48K` and `1.2G`; `sort -h` understands the suffixes, so the five largest end
up at the bottom.

### Rank the most frequent lines

```bash
$ cut -d: -f7 /etc/passwd | sort | uniq -c | sort -rn
```

Shows each login shell with the number of accounts that use it, most common first.

### Sort a file in place, safely

```bash
$ sort -u -o names.txt names.txt
```

`-o` writes the result only after reading all input, so the file is replaced correctly. `-u` also drops
duplicate lines.

## Common mistakes

- **Redirecting into the input file.** `sort names.txt > names.txt` leaves `names.txt` empty, because
  the shell empties the file before `sort` reads it. Use `-o names.txt`.
- **Forgetting `-n` for numbers.** Text order puts `100` before `9`.
- **Writing `-k2` when you mean `-k2,2`.** `-k2` means "from field 2 to the end of the line", so the
  later fields take part in the comparison too. Give a start and an end.
- **Surprising order of capitals and punctuation.** `sort` follows your locale's rules. For plain byte
  order, the same on every machine, use `LC_ALL=C sort`.

> **Try it** In the [playground](/playground), run `cut -d: -f1 /etc/passwd | sort`, then
> `sort -t: -k3,3n /etc/passwd | head -n 5`, then `cut -d: -f7 /etc/passwd | sort | uniq -c`.

## Good to know

- `sort -c file` checks whether a file is already sorted and reports the first line out of order.
- `sort` handles files larger than memory by using temporary files, so it works on huge logs.
- `-f` ignores case and `-b` ignores leading blanks when comparing.
