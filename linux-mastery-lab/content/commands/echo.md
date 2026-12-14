---
name: echo
category: Shell essentials
summary: Print its arguments, separated by spaces, followed by a newline.
synopsis: echo [-neE] [arg ...]
package: bash (builtin), coreutils
level: beginner
related: export, env, type, source, cat, tee
lessons: processes-and-environment/environment-variables, processes-and-environment/shell-scripting-basics
tags: output, variables, shell, bash builtin
---

## In one sentence

`echo` writes its arguments to standard output, which is how you print messages, show the value of a
variable, or put a line of text into a file.

## How to think about it

In bash, `echo` is a **builtin**: the shell runs it itself, without starting a program, which makes it
fast inside loops. (There is also `/usr/bin/echo` from coreutils; `type -a echo` shows both.)

The key to `echo` is that **the shell works first**. Before `echo` runs, bash expands variables,
wildcards and command substitutions, and splits unquoted text into separate arguments. `echo` only
prints what it is given, with single spaces between arguments:

| You type               | `echo` receives        | Output                     |
| ---------------------- | ---------------------- | -------------------------- |
| `echo Hello   world`   | `Hello`, `world`       | `Hello world`              |
| `echo "Hello   world"` | `Hello   world`        | `Hello   world`            |
| `echo $HOME`           | `/home/ana`            | `/home/ana`                |
| `echo '$HOME'`         | `$HOME`                | `$HOME`                    |
| `echo *.txt`           | every `.txt` file name | the names, space separated |

Double quotes allow `$` expansion but keep spaces; single quotes keep everything literally.

> **Key idea** To see what the shell did to a command line, `echo` it. `echo rm *.log` shows which
> files `rm *.log` would delete.

## Options you will actually use

| Option                 | What it does                                      |
| ---------------------- | ------------------------------------------------- |
| `-n`                   | Do not print the trailing newline                 |
| `-e`                   | Interpret backslash escapes such as `\n` and `\t` |
| `-E`                   | Do not interpret escapes (the default in bash)    |
| `\n`, `\t` (with `-e`) | A newline, a tab                                  |
| `\c` (with `-e`)       | Stop output here, including the final newline     |

## Examples

### Print a variable

```bash
$ echo "Your home is $HOME"
Your home is /home/ana
```

The path is an example. Keep the double quotes so that spaces in values survive.

### See your PATH

```bash
$ echo "$PATH"
```

### Write and append to a file

```bash
$ echo "first line" > notes.txt
$ echo "second line" >> notes.txt
```

`>` replaces the file's contents, `>>` adds to the end.

### Print escapes

```bash
$ echo -e "name\tsize\nfile.txt\t12K"
```

`-e` turns `\t` into a tab and `\n` into a new line.

### Check the exit status of the last command

```bash
$ ls /nonexistent
ls: cannot access '/nonexistent': No such file or directory
$ echo $?
2
```

`$?` holds the exit status of the previous command; `ls` uses 2 for a serious problem such as a missing
file argument.

### Preview what a wildcard matches

```bash
$ echo rm *.log
```

Nothing is deleted; you see the exact command that would run.

## Common mistakes

- **`sudo echo text > /etc/file` fails with "Permission denied".** The redirection is done by **your**
  shell, not by `sudo`. Use `echo text | sudo tee /etc/file` (`tee -a` to append).
- **Unquoted variables.** `echo $msg` collapses runs of spaces and expands any `*` in the value. Write
  `echo "$msg"`.
- **`echo -e` in `/bin/sh` scripts.** On Ubuntu, `sh` is `dash`, whose `echo` does not know `-e`: it
  prints `-e` and interprets escapes anyway. For portable output, use `printf`.
- **Printing a value that starts with `-`.** `echo "$var"` treats `-n` or `-e` as options. `printf '%s\n'
"$var"` prints anything safely.

> **Try it** In the [playground](/playground), run `echo Hello      world`, then `echo "Hello      world"`,
> then `echo '$HOME'` and `echo "$HOME"`. Explain each difference in one sentence.

## Good to know

- `printf` is the more precise tool: `printf '%s has %d files\n' "$dir" "$n"`.
- `echo` alone prints an empty line.
