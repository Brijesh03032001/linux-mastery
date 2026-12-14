---
name: tar
category: Archives and compression
summary: Bundle many files and directories into one archive file, and unpack it again.
synopsis: tar -c [-f ARCHIVE] [OPTIONS] [FILE...]
package: tar
level: beginner
related: gzip, rsync, scp, cp, du
lessons:
tags: archive, backup, tarball, compression
---

## In one sentence

`tar` ("tape archive") packs a directory tree into a single file, keeping names, permissions and
times, and unpacks such a file back into a tree.

## How to think about it

Two jobs are often confused, and on Linux two different tools do them:

| Job                                       | Tool                  | Result                                           |
| ----------------------------------------- | --------------------- | ------------------------------------------------ |
| **Bundle**: many files into one           | `tar`                 | `project.tar` (about the same size as the files) |
| **Compress**: one file into a smaller one | `gzip`, `xz`, `bzip2` | `project.tar.gz`                                 |

A `.tar.gz` (also `.tgz`) is both: a tar bundle, then gzip-compressed. `tar` runs the compressor for
you when you add `-z` (gzip), `-J` (xz) or `-j` (bzip2).

Every `tar` command has **one main mode** and almost always **`-f`** naming the archive:

| Mode | Meaning             | Memory aid            |
| ---- | ------------------- | --------------------- |
| `-c` | Create an archive   | **c**reate            |
| `-t` | List what is inside | **t**able of contents |
| `-x` | Extract files       | e**x**tract           |

So `tar -czf backup.tar.gz dir` reads "create, gzip, file named backup.tar.gz, from dir".

> **Key idea** `tar` bundles, `gzip` compresses. `-c`, `-t`, `-x` choose the job; `-f` names the archive
> and must be followed directly by its name.

## Options you will actually use

| Option              | What it does                                                            |
| ------------------- | ----------------------------------------------------------------------- |
| `-c` / `-t` / `-x`  | Create / list / extract                                                 |
| `-f FILE`           | The archive file to write or read                                       |
| `-v`                | Verbose: list each file as it is processed                              |
| `-z`                | Compress or decompress with gzip (`.tar.gz`)                            |
| `-J`                | Compress or decompress with xz (`.tar.xz`, smaller but slower)          |
| `-C DIR`            | Change to `DIR` first: extract into it, or archive paths relative to it |
| `--exclude=PATTERN` | Leave out matching files                                                |
| `-p`                | On extraction, keep the exact permissions (the default for root)        |

## Examples

### Create a compressed archive of a directory

```bash
$ tar -czf project.tar.gz project/
```

### Look inside before extracting

```bash
$ tar -tzf project.tar.gz | head
```

Always worth doing: you see whether everything sits under one top directory or would spill into the
current one.

### Extract it

```bash
$ tar -xzf project.tar.gz
```

GNU tar also detects the compression by itself when reading a file, so `tar -xf project.tar.gz` works
too.

### Extract into another directory

```bash
$ mkdir -p /tmp/restore
$ tar -xzf project.tar.gz -C /tmp/restore
```

### Extract only one file

```bash
$ tar -xzf project.tar.gz project/config/app.yml
```

Give the path exactly as `tar -t` lists it.

### Back up without junk

```bash
$ tar -czf home-backup.tar.gz --exclude='*.cache' --exclude='node_modules' -C /home ana
```

`-C /home ana` stores paths as `ana/...`, not `/home/ana/...`, which lets you
restore anywhere.

## Common mistakes

- **Putting an option between `-f` and its file name.** In `tar -cfz backup.tar.gz dir`, the archive
  is named `z` and `backup.tar.gz` is taken as a file to add. Keep `f` last: `-czf`.
- **Archiving absolute paths.** `tar -czf b.tar.gz /etc` prints
  ``tar: Removing leading `/' from member names`` and stores `etc/...`. That is a safety feature:
  extracting will not overwrite your real `/etc`. Use `-C /` with a relative path to avoid the message.
- **Extracting a "tarbomb".** An archive without a top directory scatters files into the current
  directory. List it with `-t` first, or extract with `-C` into an empty directory.
- **Overwriting newer files.** Extraction replaces existing files of the same name without asking.
- **Forgetting the compression option.** `tar -cf backup.tar.gz dir` writes an **uncompressed**
  archive with a misleading name. Add `-z` (or `-a`, which picks the compressor from the suffix).

> **Try it** The [playground](/playground) does not simulate `tar`. On a real Linux machine, run
> `mkdir -p demo/sub && echo hi > demo/sub/a.txt`, then `tar -czvf demo.tar.gz demo`, `tar -tzf demo.tar.gz`,
> and extract it with `-C` into a new directory.

## Good to know

- Without `-z`, `-J` or `-j`, `tar` writes an uncompressed `.tar`, which is useful when the contents
  are already compressed (photos, videos).
- `tar -cf - dir | ssh host 'tar -xf - -C /dest'` copies a tree to another machine through a pipe;
  `-` means standard input or output.
