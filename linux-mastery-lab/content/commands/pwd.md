---
name: pwd
category: Navigating the filesystem
summary: Print the full path of the directory you are currently in.
synopsis: pwd [-LP]
package: bash builtin (also /usr/bin/pwd from coreutils)
level: beginner
related: cd, ls, realpath, readlink, type
lessons: processes-and-environment/path-and-command-lookup, linux-foundations/kernel-vs-shell
tags: navigation, working directory, path, builtin
---

## In one sentence

`pwd` ("print working directory") prints the **absolute path** of the directory your shell is
working in right now.

## How to think about it

Every process has a **current working directory**: the directory it starts from when it meets a
**relative path** (a path that does not begin with `/`). When you type `cat notes.txt`, the shell
looks for `notes.txt` in the working directory. `pwd` answers the question "where am I?" so you can
predict what a relative path will mean.

```text
/home/ana        <- pwd prints this
├── notes.txt    <- "notes.txt" means /home/ana/notes.txt
└── projects/    <- "projects/site" means /home/ana/projects/site
```

There are two ways to describe the same place when **symbolic links** (files that point to another
path) are involved:

| Mode                        | What you see                                 | Example after `cd /bin` on Ubuntu |
| --------------------------- | -------------------------------------------- | --------------------------------- |
| Logical (`-L`, the default) | The path as you travelled it, links included | `/bin`                            |
| Physical (`-P`)             | The real directory, every link resolved      | `/usr/bin`                        |

> **Key idea** The working directory belongs to the shell process. `pwd` only reports it; `cd`
> changes it. Neither touches any file.

## Options you will actually use

| Option   | What it does                                                                    |
| -------- | ------------------------------------------------------------------------------- |
| (none)   | Print the logical path, the same as `-L`                                        |
| `-L`     | Print the path as stored in `$PWD`, keeping any symbolic links you went through |
| `-P`     | Print the physical path, with every symbolic link resolved                      |
| `--help` | Show the builtin's short help (the same text as `help pwd`)                     |

## Examples

### Find out where you are

```bash
$ pwd
/home/ana
```

A new terminal usually starts in your home directory. Your user name will differ.

### See the real directory behind a symbolic link

```bash
$ cd /bin
$ pwd
/bin
$ pwd -P
/usr/bin
```

On modern Ubuntu `/bin` is a symbolic link to `usr/bin`. `pwd` remembers the route you took;
`pwd -P` shows where you really are.

### Use the current directory in a command

```bash
$ cp report.txt "$(pwd)/backup/"
$ echo "$PWD"
/home/ana
```

`$(pwd)` inserts the output of `pwd` into another command. The shell also keeps the same value in
the variable `$PWD`, which is quicker to use.

### Remember where you were before

```bash
$ cd /var/log
$ cd /etc
$ echo "$PWD and before that $OLDPWD"
/etc and before that /var/log
```

The shell records the previous directory in `$OLDPWD`. That is the directory `cd -` takes you back to.

## Common mistakes

- **Expecting `pwd` in a script to show where the script lives.** It prints the directory the script
  was _started from_. To find the script's own folder, use `dirname "$(realpath "$0")"`.
- **Trusting the logical path when symbolic links matter.** Tools that resolve links (backups,
  `find -samefile`, disk usage checks) see the physical path. Check it with `pwd -P`.
- **Thinking a script's `cd` changes your terminal's directory.** A script runs in a child process, and
  its `cd` ends with it. Your `pwd` afterwards is unchanged.

> **Try it** In the [playground](/playground), run `pwd`, then `cd /bin`, `pwd` and `pwd -P`, and
> compare the last two answers.

## Good to know

- There are two `pwd`s. Bash runs its builtin (`type pwd` prints `pwd is a shell builtin`), and
  coreutils provides `/usr/bin/pwd`. The external one prints the physical path by default, so
  `/usr/bin/pwd` after `cd /bin` prints `/usr/bin`.
- [`cd`](/commands/cd) changes the directory, [`realpath`](/commands/realpath) turns any path into an
  absolute one, and [`ls`](/commands/ls) shows what is in the directory `pwd` names.
