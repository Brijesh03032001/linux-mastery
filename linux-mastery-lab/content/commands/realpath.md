---
name: realpath
category: Navigating the filesystem
summary: Convert a path into one clean absolute path, with symbolic links, dots and extra slashes resolved.
synopsis: realpath [OPTION]... FILE...
package: coreutils
level: intermediate
related: readlink, pwd, namei, ln
lessons:
tags: path, absolute, canonical, symlink
---

## In one sentence

`realpath` turns any path, relative or messy, into its **canonical** form: one absolute path with no
`.`, no `..` and no symbolic links left in it.

## How to think about it

The same file can be reached by many paths: `notes.txt`, `./notes.txt`, `../ana/notes.txt`,
`/home//ana/notes.txt`, or through a symbolic link. `realpath` walks the path the way the kernel
would and prints the single answer:

| Input (from `/home/ana`)                      | `realpath` prints     |
| --------------------------------------------- | --------------------- |
| `notes.txt`                                   | `/home/ana/notes.txt` |
| `../ana/./notes.txt`                          | `/home/ana/notes.txt` |
| `/bin/bash` (with `/bin` a link to `usr/bin`) | `/usr/bin/bash`       |

By default every part of the path except the last must exist. That lets you ask for the full path of a
file you are about to create.

> **Key idea** `realpath` answers "where exactly is this?", which makes it the safe way to compare two
> paths or to log where a script is working.

## Options you will actually use

| Option              | What it does                                                             |
| ------------------- | ------------------------------------------------------------------------ |
| `-e`                | Require every part of the path, including the last, to exist             |
| `-m`                | Allow any part to be missing (pure text clean-up)                        |
| `-s`                | Do not resolve symbolic links; only clean up `.`, `..` and extra slashes |
| `--relative-to=DIR` | Print the result relative to `DIR` instead of as an absolute path        |
| `-q`                | Do not print error messages                                              |

## Examples

### Get the absolute path of a file

```bash
$ cd /etc/ssh
$ realpath sshd_config
/etc/ssh/sshd_config
```

Useful when a command or a colleague needs the full path, not "the one in this directory".

### Resolve dots and links in one step

```bash
$ realpath /usr/bin/../../bin
/usr/bin
```

`/usr/bin/../..` is `/`, then `bin` is a link to `usr/bin`, so the real directory is `/usr/bin`.

### Keep the links, only tidy the path

```bash
$ realpath -s /bin/../etc//hosts
/etc/hosts
```

With `-s` the `..` is removed as text, without looking at what `/bin` points to.

### Work out a relative path between two places

```bash
$ realpath --relative-to=/var/log /etc/hosts
../../etc/hosts
```

Handy when you create a relative symbolic link and want to know what to store in it.

### Name a file that does not exist yet

```bash
$ cd /tmp
$ realpath report-2026.txt
/tmp/report-2026.txt
$ realpath missing-dir/report.txt
realpath: missing-dir/report.txt: No such file or directory
```

The last part may be missing, but a missing directory in the middle is an error (use `-m` to allow it).

## Common mistakes

- **Using `realpath` as an existence test.** By default it happily prints a path whose last part does
  not exist. Add `-e` when the file must be there.
- **Expecting the link's own location.** `realpath` resolves links. If you want the path _with_ the link
  name in it, use `-s`.
- **Assuming the same options on every system.** These options belong to GNU coreutils; other systems
  have different `realpath` tools.

> **Try it** In the [playground](/playground), run `cd /etc`, `realpath hosts`, `realpath /bin`,
> `realpath -s /bin` and `realpath --relative-to=/var/log /etc/hosts`.

## Good to know

- `readlink -f` gives the same answer as `realpath`, but stays silent on errors unless you add `-v`
  (see [`readlink`](/commands/readlink)).
- In scripts, `dir=$(dirname "$(realpath "$0")")` finds the directory the script file lives in.
- [`pwd -P`](/commands/pwd) is the `realpath` of the directory you are in.
