---
name: which
category: Shell essentials
summary: Show which executable file a command name would run, by searching PATH.
synopsis: which [-a] filename ...
package: debianutils
level: beginner
related: type, env, export, alias, ls
lessons: processes-and-environment/path-and-command-lookup
tags: path, command lookup, executables
---

## In one sentence

`which` searches the directories in your `PATH`, in order, and prints the full path of the first
executable file with the name you give.

## How to think about it

When you type a bare command name such as `python3`, bash looks for it in this order: **alias**,
**function**, **builtin**, and only then an executable **file** in the directories of `PATH`. `which`
only knows about the last step.

That is because on Ubuntu `which` is a small external program (a shell script from `debianutils`). It
runs as a separate process, so it cannot see your shell's aliases, functions or builtins.

| Question                                          | Tool            |
| ------------------------------------------------- | --------------- |
| Which **file** in `PATH` is called `python3`?     | `which python3` |
| What will **bash** actually run when I type `ls`? | `type ls`       |

> **Key idea** `which` answers "where is the program file?". [`type`](/commands/type) answers "what will
> the shell do with this name?". They differ whenever an alias, function or builtin is involved.

## Options you will actually use

| Option        | What it does                                    |
| ------------- | ----------------------------------------------- |
| `NAME`        | Print the first match for `NAME` in `PATH`      |
| `-a`          | Print every match in `PATH`, not only the first |
| Exit status 0 | Every name was found and is executable          |
| Exit status 1 | At least one name was not found                 |

## Examples

### Where is a program?

```bash
$ which python3
/usr/bin/python3
```

### Are there several copies?

```bash
$ which -a python3
```

If a second `python3` exists in, for example, `/usr/local/bin`, the first line printed is the one that
runs, because `PATH` is searched from left to right.

### Find the real file behind a command

```bash
$ ls -l "$(which java)"
```

Often a symlink, for example into `/etc/alternatives/`.

### Check whether a tool is installed, in a script

```bash
$ if which jq > /dev/null; then echo "jq is installed"; fi
```

The exit status is 0 only when the program was found. (`command -v jq` is the builtin, more portable
way.)

### See where which falls short

```bash
$ which cd
$ echo $?
1
```

Nothing is printed and the status is 1: `cd` is a shell builtin, not a file in `PATH`.

## Common mistakes

- **Trusting `which` for aliases.** On Ubuntu `ls` is an alias for `ls --color=auto`, but `which ls`
  prints only `/usr/bin/ls`. Use `type ls`.
- **"which says it is there, but a different version runs."** bash remembers paths it found earlier
  (the hash table). After installing a new copy earlier in `PATH`, run `hash -r` or open a new shell.
- **Expecting it to search outside PATH.** A program in a directory not listed in `PATH` is not found.
  Search with `find` or check the package's files with `dpkg -L`.

> **Try it** In the [playground](/playground), run `which ls`, `type ls`, `which -a ls` and `which cd`.
> Then `echo $?` after the last one. Which commands does `which` miss, and why?

## Good to know

- `whereis NAME` also finds manual pages and source files, in fixed standard locations.
- In scripts, prefer `command -v NAME`: it is built into the shell, specified by POSIX, and also
  reports aliases, functions and builtins.
