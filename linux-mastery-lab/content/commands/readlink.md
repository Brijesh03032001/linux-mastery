---
name: readlink
category: Navigating the filesystem
summary: Print the path stored in a symbolic link, or with -f the final resolved path.
synopsis: readlink [OPTION]... FILE...
package: coreutils
level: intermediate
related: realpath, ln, namei, ls
lessons: files-permissions-storage/hard-links-vs-symlinks
tags: symlink, resolve, path
---

## In one sentence

`readlink` shows the text inside a **symbolic link**, and with `-f` follows every link to print the
real path at the end of the chain.

## How to think about it

A symbolic link is a tiny file whose content is a path. `readlink` prints that content exactly as it
was written, one level only. Many links point to other links, so the real file can be several hops
away:

```text
/usr/bin/editor ──► /etc/alternatives/editor ──► /bin/nano ──(/bin is a link to usr/bin)──► /usr/bin/nano
      readlink shows only the first hop           readlink -f walks to the end
```

| Command            | Answers                                                                        |
| ------------------ | ------------------------------------------------------------------------------ |
| `readlink LINK`    | "What text is stored in this link?" (may be relative)                          |
| `readlink -f PATH` | "Which real file or directory does this path finally reach?" (always absolute) |

> **Key idea** Plain `readlink` does not resolve anything; it quotes the link. Add `-f` when you want
> the real location.

## Options you will actually use

| Option | What it does                                                                   |
| ------ | ------------------------------------------------------------------------------ |
| `-f`   | Follow every link in every part of the path; all parts but the last must exist |
| `-e`   | Like `-f`, but every part, including the last, must exist                      |
| `-m`   | Like `-f`, but no part needs to exist                                          |
| `-n`   | Do not print a newline after the result                                        |
| `-v`   | Report errors (by default `readlink` fails silently)                           |

## Examples

### Read a link

```bash
$ readlink /bin
usr/bin
```

On Ubuntu `/bin` is a link that stores the relative path `usr/bin`, resolved from `/`.

### Follow a chain of links to the real program

```bash
$ readlink /usr/bin/editor
/etc/alternatives/editor
$ readlink -f /usr/bin/editor
/usr/bin/nano
```

The first command shows one hop; `-f` follows all of them. The answer depends on which editor is
selected on your system (nano by default on Ubuntu).

### Notice that a regular file is not a link

```bash
$ readlink /etc/hosts
$ echo $?
1
```

`readlink` prints nothing and returns exit status 1 for anything that is not a symbolic link.

### Find the directory a script lives in

```bash
$ here=$(dirname "$(readlink -f "$0")")
```

Inside a script, `$0` is the path used to start it. `readlink -f` makes it absolute and resolves
links, and `dirname` keeps the directory part.

### Check a link before you trust it

```bash
$ readlink -e /etc/nginx/sites-enabled/default
/etc/nginx/sites-available/default
```

On a server with nginx installed, `-e` prints the resolved path only if the target really exists; for a
broken link it prints nothing and fails.

## Common mistakes

- **Expecting an absolute path from plain `readlink`.** Relative links come back relative, such as
  `usr/bin`. Use `-f`.
- **Reading a relative result from the wrong place.** `usr/bin` is relative to the directory that
  contains the link (`/`), not to your current directory.
- **Assuming silence means success.** Without `-v`, `readlink` prints no error message for a missing
  file or a non-link. Check the exit status.

> **Try it** In the [playground](/playground), run `readlink /bin`, `readlink -f /usr/bin/editor`,
> then `ln -s /etc/hosts h`, `readlink h` and `readlink -f h`.

## Good to know

- [`realpath`](/commands/realpath) does the same job as `readlink -f` and reports errors by default.
- [`namei`](/commands/namei) shows every hop and every directory on the way, with permissions, when
  you need to see _why_ a path does not work.
- `ls -l link` also shows the target after `->`.
