---
name: gzip
category: Archives and compression
summary: Compress files to .gz to save space, and decompress them again.
synopsis: gzip [ -acdfhklLnNrtvV19 ] [-S suffix] [ name ... ]
package: gzip
level: beginner
related: tar, du, ls, cat, less
lessons:
tags: compression, gz, archive, logs
---

## In one sentence

`gzip` compresses each file you name into a smaller `NAME.gz` file, and `gzip -d` (or `gunzip`) turns
it back into the original.

## How to think about it

`gzip` works on **single files**. For each file it writes a compressed copy with `.gz` added and then
**deletes the original**, keeping its permissions and modification time on the new file. Decompressing
reverses that: `report.txt.gz` becomes `report.txt` again.

It does not bundle. To compress a whole directory, bundle it first with [`tar`](/commands/tar), which
can call `gzip` for you:

```text
directory  --tar-->  project.tar  --gzip-->  project.tar.gz
```

How much it saves depends on the data. Text such as logs, CSV and source code often shrinks a lot;
photos, videos and files that are already compressed barely shrink at all.

> **Key idea** `gzip file` **replaces** `file` with `file.gz`. Use `-k` when you want to keep the
> original.

## Options you will actually use

| Option        | What it does                                                        |
| ------------- | ------------------------------------------------------------------- |
| `-d`          | Decompress (the same as running `gunzip`)                           |
| `-k`          | Keep the input file instead of deleting it                          |
| `-c`          | Write to standard output and leave the original unchanged           |
| `-l`          | List compressed and uncompressed sizes and the ratio                |
| `-t`          | Test the compressed file's integrity                                |
| `-r`          | Compress every file in a directory tree, one by one                 |
| `-v`          | Show each file's name and how much it shrank                        |
| `-1` ... `-9` | Speed versus size: `-1` fastest, `-9` smallest; the default is `-6` |

## Examples

### Compress a log file

```bash
$ gzip access.log
$ ls
access.log.gz
```

The original is gone, replaced by the compressed file.

### Keep the original too

```bash
$ gzip -k data.csv
```

Now both `data.csv` and `data.csv.gz` exist.

### Decompress

```bash
$ gunzip access.log.gz
```

`gzip -d access.log.gz` does the same.

### Read a compressed file without decompressing it

```bash
$ zcat access.log.gz | grep ' 500 '
$ zless access.log.gz
```

Rotated logs in `/var/log` are often `.gz`; `zcat`, `zless` and `zgrep` read them directly.

### See how much it saved

```bash
$ gzip -l access.log.gz
```

Prints the compressed size, uncompressed size, ratio and name.

### Compress a stream

```bash
$ mysqldump shop | gzip > shop.sql.gz
```

`gzip` with no file name compresses standard input to standard output, so a dump never needs to be
stored uncompressed.

## Common mistakes

- **Expecting the original to stay.** `gzip` deletes it after compressing. Add `-k`, or use `-c` with a
  redirect.
- **Trying to gzip a directory.** `gzip` skips it with a message that it is a directory. Use
  `tar -czf dir.tar.gz dir`, or `gzip -r` if you really want every file compressed separately.
- **Compressing already compressed data.** JPEGs, MP4s and `.zip` files gain almost nothing.
- **Treating compression as protection.** A `.gz` file is not encrypted; anyone can decompress it.

> **Try it** The [playground](/playground) does not simulate `gzip`. On a real Linux machine, run
> `seq 1 100000 > numbers.txt`, `ls -l numbers.txt`, `gzip -k numbers.txt`, `ls -l numbers.txt*` and
> `gzip -l numbers.txt.gz`, and work out how much smaller the `.gz` is.

## Good to know

- `xz` and `zstd` usually compress better (`xz`) or faster (`zstd`) than `gzip`, but `gzip` is
  available everywhere.
- `gunzip -c file.gz > copy.txt` decompresses into a file of your choice and leaves the `.gz` in place.
