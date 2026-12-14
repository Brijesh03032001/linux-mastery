---
name: tee
category: Shell essentials
summary: Copy standard input to one or more files and to standard output at the same time.
synopsis: tee [OPTION]... [FILE]...
package: coreutils
level: intermediate
related: sudo, cat, grep, echo
lessons: files-permissions-storage/files-and-text-tools, files-permissions-storage/vim-essentials
tags: pipeline, redirect, sudo, logging
---

## In one sentence

`tee` sits in a pipeline like a **T-shaped pipe fitting**: it passes its input through unchanged and
also writes a copy into files.

## How to think about it

A redirection (`> file`) sends output to a file **instead of** the screen. `tee` sends it to a file
**and** on to the screen or the next command:

```mermaid title="tee splits one stream in two"
flowchart LR
  A["command"] -- "stdout" --> T["tee build.log"]
  T --> F["build.log on disk"]
  T --> S["screen or next command"]
```

`tee` has a second, very practical use. Because `tee` itself opens the file, running `sudo tee` lets you
write to a file only root may write, which a plain `sudo command > file` cannot do (the shell opens
that file as you, before `sudo` even starts).

> **Key idea** `tee FILE` overwrites `FILE`; `tee -a FILE` appends. Choose deliberately, especially with
> `sudo`.

## Options you will actually use

| Option    | What it does                                                                                  |
| --------- | --------------------------------------------------------------------------------------------- |
| `FILE...` | Write the same copy to every file named                                                       |
| `-a`      | Append to the files instead of overwriting them                                               |
| `-i`      | Ignore the interrupt signal (Ctrl+C)                                                          |
| `-p`      | Keep writing to the files even if the command reading from `tee` exits early (such as `head`) |

## Examples

### Watch output and save it

```bash
$ ./build.sh 2>&1 | tee build.log
```

You see the build as it runs, and `build.log` keeps everything. `2>&1` adds error messages to the stream,
because a pipe carries only standard output.

### Write a file that belongs to root

```bash
$ echo 'vm.swappiness=10' | sudo tee /etc/sysctl.d/99-swappiness.conf
vm.swappiness=10
```

`sudo` runs `tee` as root, so `tee` can create the file. It also echoes the line to the screen.

### Append to a system file without the echo

```bash
$ echo '192.168.1.50 nas' | sudo tee -a /etc/hosts > /dev/null
```

`-a` adds the line at the end instead of replacing the file, and `> /dev/null` hides the copy that
`tee` prints.

### Save an intermediate step of a pipeline

```bash
$ grep ERROR app.log | tee errors.txt | wc -l
```

`errors.txt` gets the matching lines and `wc -l` counts them, in one pass.

### Write to several files at once

```bash
$ date | tee run1.log run2.log
```

Both files get the same content, and the screen shows it too.

## Common mistakes

- **`sudo echo text > /etc/file`.** The redirection is done by your shell, as you, so it fails with
  `bash: /etc/file: Permission denied` even though `echo` ran under `sudo`. Use
  `echo text | sudo tee /etc/file`.
- **Forgetting `-a`.** `sudo tee /etc/hosts` without `-a` replaces the whole file with your one line.
- **Losing error messages.** `tee` only receives standard output. Write `cmd 2>&1 | tee log` to keep
  errors too.
- **Reading and writing the same file.** `grep x file | tee file` can empty `file` before `grep` has
  read it. Write to a different file.

> **Try it** In the [playground](/playground), run `ls /etc | tee list.txt | wc -l`, then
> `head -n 3 list.txt`, then `grep root /etc/passwd | tee -a list.txt` and `tail -n 2 list.txt`.

## Good to know

- In Vim, `:w !sudo tee %` saves a file you opened without permission, using the same trick (Lesson
  4.5).
- `tee` writes as the data arrives, so `tail -f build.log` in another terminal shows the progress.
