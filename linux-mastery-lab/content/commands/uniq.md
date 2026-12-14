---
name: uniq
category: Transforming text
summary: Collapse or count repeated lines that sit next to each other.
synopsis: uniq [OPTION]... [INPUT [OUTPUT]]
package: coreutils
level: intermediate
related: sort, cut, awk, wc
lessons: files-permissions-storage/files-and-text-tools
tags: duplicates, count, frequency, pipeline
---

## In one sentence

`uniq` removes repeated lines, but **only when the repeats are next to each other**, and with `-c`
counts them.

## How to think about it

`uniq` remembers only one thing: the previous line. If the current line is the same, it is a repeat;
otherwise a new group starts. That makes `uniq` fast and able to handle endless streams, but it also
means that identical lines far apart are never compared.

```text
red   ┐
red   ┘ one group  ──►  red
blue                ──►  blue
red                 ──►  red   (a new group: the earlier reds are forgotten)
```

So the normal recipe is **sort first**, which puts identical lines together, then `uniq`.

> **Key idea** `sort | uniq` removes all duplicates; `sort | uniq -c | sort -rn` counts them and ranks
> the most frequent first.

## Options you will actually use

| Option | What it does                                           |
| ------ | ------------------------------------------------------ |
| `-c`   | Put the number of occurrences in front of each line    |
| `-d`   | Print only lines that were repeated (one copy of each) |
| `-u`   | Print only lines that were never repeated              |
| `-i`   | Ignore case when comparing                             |
| `-f N` | Skip the first `N` fields of each line when comparing  |
| `-s N` | Skip the first `N` characters when comparing           |

## Examples

### See why sorting comes first

```bash
$ cat colors.txt
red
blue
red
red
$ uniq colors.txt
red
blue
red
$ sort colors.txt | uniq
blue
red
```

Unsorted, the first `red` and the last two are not neighbours, so `red` appears twice.

### Count each value

```bash
$ sort colors.txt | uniq -c
      1 blue
      3 red
```

The count is printed right-aligned in a 7-character column, followed by the line.

### Rank by frequency

```bash
$ sort colors.txt | uniq -c | sort -rn
      3 red
      1 blue
```

`sort -rn` puts the biggest counts first.

### Show only the duplicates, or only the unique lines

```bash
$ sort colors.txt | uniq -d
red
$ sort colors.txt | uniq -u
blue
```

`-d` answers "which values appear more than once?", `-u` "which appear exactly once?".

### Find the busiest client in a web log

```bash
$ awk '{print $1}' access.log | sort | uniq -c | sort -rn | head -n 5
```

The first field of each line is the client's IP address; the pipeline prints the five addresses with
the most requests.

## Common mistakes

- **Forgetting to sort.** `uniq` on unsorted input leaves duplicates that are not adjacent.
- **Giving two file names.** In `uniq a.txt b.txt`, the second name is the **output** file, and it is
  overwritten. To read two files, use `sort a.txt b.txt | uniq`.
- **Invisible differences.** A trailing space or a Windows `\r` makes two lines that look identical
  count as different. Clean the input with `sed` or `tr -d '\r'` first.

> **Try it** In the [playground](/playground), compare `cut -d: -f7 /etc/passwd | uniq -c` with
> `cut -d: -f7 /etc/passwd | sort | uniq -c`, and explain why the counts differ.

## Good to know

- `sort -u` gives the same result as `sort | uniq` in one command; `uniq` is still needed for `-c`, `-d`
  and `-u`.
- `uniq` compares whole lines. To de-duplicate by one column while keeping whole lines,
  `sort -u -t, -k1,1 file.csv` or an `awk` program does the job.
