---
name: man
category: Shell essentials
summary: Open the reference manual page for a command, file format or system call.
synopsis: man [man options] [[section] page ...] ...
package: man-db
level: beginner
related: type, which, less, history
lessons:
tags: documentation, help, manual
---

## In one sentence

`man` opens the **manual page** for a command, a configuration file or a programming interface: the
authoritative description of every option, installed on the machine itself.

## How to think about it

Every well-packaged program ships a manual page. They are grouped into numbered **sections**, because
one name can mean several things:

| Section | Contains                             | Example                                      |
| ------- | ------------------------------------ | -------------------------------------------- |
| 1       | User commands                        | `man 1 crontab` (the `crontab` command)      |
| 5       | File formats and configuration files | `man 5 crontab` (the crontab file format)    |
| 7       | Overviews and conventions            | `man 7 signal` (every signal and its number) |
| 8       | System administration commands       | `man 8 mount`                                |
| 2, 3    | System calls, library functions      | `man 2 open`                                 |

Without a section number, `man` shows the first match, usually section 1.

Pages follow a fixed layout: **NAME**, **SYNOPSIS** (the command's grammar: `[ ]` optional, `...`
repeatable), **DESCRIPTION**, **OPTIONS**, often **EXAMPLES**, **FILES** and **SEE ALSO**.

The page opens in a pager (normally `less`), so the keys are `less` keys:

| Key                | Action                                 |
| ------------------ | -------------------------------------- |
| Space / `b`        | Next / previous page                   |
| `/word` then Enter | Search forward; `n` for the next match |
| `g` / `G`          | Top / bottom                           |
| `q`                | Quit                                   |

> **Key idea** When a command surprises you, read its man page before searching the web: it describes
> the exact version installed on your machine.

## Options you will actually use

| Option             | What it does                                                                     |
| ------------------ | -------------------------------------------------------------------------------- |
| `man SECTION PAGE` | Open the page from one section, for example `man 5 passwd`                       |
| `-k WORD`          | Search page names and short descriptions (the same as `apropos`)                 |
| `-f PAGE`          | Show the one-line description of each page with that name (the same as `whatis`) |
| `-a PAGE`          | Show every matching page, one after another                                      |
| `-w PAGE`          | Print where the page's file is instead of showing it                             |

## Examples

### Read about a command

```bash
$ man ls
```

Press `/` and type `--sort` to jump to that option; press `q` to quit.

### The file format, not the command

```bash
$ man 5 crontab
```

Explains the five time fields, while `man crontab` describes the `crontab` command.

### Which pages exist for a name?

```bash
$ man -f passwd
```

Lists at least `passwd (1)` (the command) and `passwd (5)` (the file format), each with a one-line
description.

### Find a command when you do not know its name

```bash
$ man -k "disk usage"
```

Lists every page whose short description mentions the phrase.

### Look up signal numbers

```bash
$ man 7 signal
```

## Common mistakes

- **`man cd` finds nothing.** `cd`, `export`, `source` and other builtins are part of bash. Use
  `help cd`, or read the SHELL BUILTIN COMMANDS section of `man bash`.
- **`No manual entry` on a server.** Minimized Ubuntu images remove man pages to save space; run
  `unminimize` to restore them.
- **`man -k` finds nothing.** The search index may be out of date; rebuild it with `sudo mandb`.
- **Getting stuck in the pager.** Press `q`.
- **Skipping the short help.** Many commands print a quick summary with `COMMAND --help`, which is
  often enough before reading the whole page.

> **Try it** The [playground](/playground) does not include manual pages. On a real Linux machine, run
> `man 7 signal` and find the numbers of `SIGTERM` and `SIGKILL`, then `man -k partition` and pick one
> result to open.

## Good to know

- `man -K WORD` searches the full text of every page, which is slow but thorough.
- Many projects also have longer manuals in `info` format (`info coreutils`), or in
  `/usr/share/doc/PACKAGE/`.
