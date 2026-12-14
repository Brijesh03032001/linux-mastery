---
name: cut
category: Transforming text
summary: Extract chosen columns (fields) or character positions from each line.
synopsis: cut OPTION... [FILE]...
package: coreutils
level: intermediate
related: awk, tr, sort, uniq, grep
lessons: files-permissions-storage/files-and-text-tools
tags: columns, fields, csv, extract
---

## In one sentence

`cut` keeps only the **columns** you ask for from every line, using a single-character separator or
fixed character positions.

## How to think about it

`cut` sees each line as a row of **fields** separated by one **delimiter** character. You name the
delimiter with `-d` and the fields you want with `-f`. Fields are numbered from 1.

```text
ana:x:1000:1000:Ana:/home/ana:/bin/bash
 1  2  3    4    5      6        7        cut -d: -f1,7  ──►  ana:/bin/bash
```

A field list can be a single number (`3`), several (`1,7`), a range (`2-4`), or open-ended (`5-`
means 5 to the end, `-3` means 1 to 3).

> **Key idea** `cut` splits on **every single** delimiter character. That is perfect for `/etc/passwd`
> and CSV files, and wrong for text aligned with several spaces, where [`awk`](/commands/awk) is the
> right tool.

## Options you will actually use

| Option                   | What it does                                                        |
| ------------------------ | ------------------------------------------------------------------- |
| `-d C`                   | Use the character `C` as the field delimiter (the default is a tab) |
| `-f LIST`                | Print only these fields                                             |
| `-c LIST`                | Print only these character positions                                |
| `--complement`           | Print everything **except** the selected fields or characters       |
| `-s`                     | Skip lines that do not contain the delimiter at all                 |
| `--output-delimiter=STR` | Join the printed fields with `STR` instead of the input delimiter   |

## Examples

### List the user names on the system

```bash
$ cut -d: -f1 /etc/passwd | head -n 3
root
daemon
bin
```

`/etc/passwd` separates its seven fields with `:`; field 1 is the account name.

### Pick several fields

```bash
$ cut -d: -f1,7 /etc/passwd | head -n 3
root:/bin/bash
daemon:/usr/sbin/nologin
bin:/usr/sbin/nologin
```

Name and login shell. The output keeps `:` between the fields you chose.

### Read one column of a CSV file

```bash
$ cat scores.csv
name,score
ana,91
sam,78
$ cut -d, -f2 scores.csv
score
91
78
```

Add `| tail -n +2` to drop the header line.

### Take characters by position

```bash
$ echo 2026-12-14 | cut -c1-4
2026
```

`-c1-4` keeps characters 1 to 4, useful for fixed-width data such as dates.

### Change the separator in the output

```bash
$ cut -d: -f1,3 --output-delimiter=' ' /etc/passwd | head -n 2
root 0
daemon 1
```

Name and user ID, separated by a space instead of `:`.

## Common mistakes

- **Columns separated by several spaces.** With `ana   91`, `cut -d' ' -f2` prints an empty field,
  because each space starts a new field. Squeeze the spaces first (`tr -s ' ' | cut -d' ' -f2`) or use
  `awk '{print $2}'`.
- **Expecting the default delimiter to be a space.** It is a tab. Always give `-d` unless your data is
  tab-separated.
- **Expecting to reorder fields.** `cut -f3,1` prints field 1 and then field 3, in file order. Use
  `awk '{print $3, $1}'` to reorder.
- **A multi-character delimiter.** `-d', '` is refused: the delimiter must be a single character.
- **Forgetting `-f`, `-c` or `-b`.** `cut` stops with
  `cut: you must specify a list of bytes, characters, or fields`.

> **Try it** In the [playground](/playground), run `cut -d: -f1 /etc/passwd`,
> `cut -d: -f1,7 /etc/passwd` and `cut -d: -f7 /etc/passwd | sort | uniq -c`.

## Good to know

- In GNU `cut` on Ubuntu 22.04 and 24.04, `-c` counts **bytes**, the same as `-b`, so it can split a
  multi-byte character such as `é` in half.
- CSV files with quoted fields that contain commas (`"Smith, Ana",91`) are beyond `cut`; use a real CSV
  tool or a script.
