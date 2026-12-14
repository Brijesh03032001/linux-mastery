---
name: export
category: Shell essentials
summary: Mark shell variables so that programs started from this shell inherit them.
synopsis: export [-fn] [name[=word]] ...
package: bash (builtin)
level: beginner
related: env, echo, source, alias, type
lessons: processes-and-environment/environment-variables, processes-and-environment/path-and-command-lookup
tags: environment, variables, path, bash builtin
---

## In one sentence

`export` turns a shell variable into an **environment variable**, so that every program you start from
this shell receives a copy of it.

## How to think about it

A shell has two kinds of variables:

| Kind                 | Created by          | Seen by programs you start?              |
| -------------------- | ------------------- | ---------------------------------------- |
| Shell variable       | `NAME=value`        | **No**, only by this shell               |
| Environment variable | `export NAME=value` | **Yes**, copied into every child process |

When the shell starts a program, the kernel gives that new process a **copy** of the shell's exported
variables. Inheritance goes **down, never up**: a child can change its copy, but the parent never sees
the change.

That is why `export` must be a **bash builtin**. It changes the shell's own memory. A separate program
in `/usr/bin` would run as a child process, change _its_ copy, exit, and leave your shell untouched.

> **Key idea** `export` affects this shell and the programs it starts from now on. It never affects the
> parent that started your shell, and it disappears when the shell exits.

## Options you will actually use

| Option              | What it does                                      |
| ------------------- | ------------------------------------------------- |
| `export NAME=value` | Set the variable and export it in one step        |
| `export NAME`       | Export a variable that already exists             |
| `export -n NAME`    | Stop exporting it (it stays as a shell variable)  |
| `export -p`         | List all exported variables as `declare -x` lines |
| `export -f FUNC`    | Export a shell function to child bash shells      |

## Examples

### Shell variable versus environment variable

```bash
$ GREETING=hello
$ bash -c 'echo "child sees: $GREETING"'
child sees:
$ export GREETING
$ bash -c 'echo "child sees: $GREETING"'
child sees: hello
```

The child bash only receives `GREETING` after it is exported.

### Add a directory to PATH

```bash
$ export PATH="$HOME/bin:$PATH"
```

`$PATH` on the right keeps the existing directories; your own `~/bin` is searched first.

### Make it permanent

```bash
$ echo 'export EDITOR=vim' >> ~/.bashrc
$ source ~/.bashrc
```

New terminals read `~/.bashrc`; `source` applies it to the current one now.

### Set a variable for one command only

```bash
$ LANG=C sort names.txt
```

No `export` needed: the variable is placed in that one command's environment and nowhere else.

### See what is exported

```bash
$ export -p | head -3
```

Each line looks like `declare -x HOME="/home/ana"`; the names and values will differ.

## Common mistakes

- **Exporting in a script and expecting it in your terminal.** `./setenv.sh` runs in a child shell;
  its exports vanish when it exits. Run it with `source setenv.sh` instead.
- **Spaces around `=`.** `export NAME = value` fails with
  ``bash: export: `=': not a valid identifier``. Write `export NAME=value`.
- **Overwriting PATH.** `export PATH=/opt/tool/bin` throws away every other directory, and commands
  such as `ls` stop being found. Always include `$PATH`.
- **Expecting `sudo` to pass your variables on.** `sudo` resets most of the environment for safety.
  Pass a variable explicitly (`sudo NAME=value cmd`), where the sudoers policy allows it.
- **Expecting services and cron jobs to see it.** They never read your `~/.bashrc`. Set variables in
  the unit file or the crontab.

> **Try it** In the [playground](/playground), run `X=1` and `bash -c 'echo "X is $X"'`, then
> `export X` and the same `bash -c` line again. Finally run `export -n X` and repeat once more.

## Good to know

- `env` and `printenv` list the environment from a program's point of view.
- `unset NAME` removes a variable completely.
- Login shells read `~/.profile`; interactive terminals read `~/.bashrc`. Put exports where the shells
  you use will read them.
