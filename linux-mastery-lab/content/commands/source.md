---
name: source
category: Shell essentials
summary: Run the commands in a file inside the current shell, so their changes persist.
synopsis: source filename [arguments]
package: bash (builtin)
level: beginner
related: export, alias, env, echo, type
lessons: processes-and-environment/shell-scripting-basics, processes-and-environment/environment-variables
tags: scripts, environment, bashrc, bash builtin
---

## In one sentence

`source FILE` (or `. FILE`) reads a file of commands and runs them **in your current shell**, so any
variables, aliases, functions or directory changes they make stay in effect afterwards.

## How to think about it

There are two ways to run the commands in a file, and they differ in **which process** runs them:

| How                                 | Runs in                      | Variables, `cd`, aliases afterwards |
| ----------------------------------- | ---------------------------- | ----------------------------------- |
| `./script.sh` or `bash script.sh`   | A **new child** bash process | Lost when the child exits           |
| `source script.sh` or `. script.sh` | **This** shell               | Kept                                |

A child process gets a copy of the parent's environment and can never change the parent's. So a
script that does `export DB_HOST=...` or `cd /srv/app` has no effect on your terminal when you run it
normally, but it does when you `source` it.

`source` must be a **bash builtin** for exactly this reason: an external program would itself be a
child process. (`.` is the POSIX name; `source` is bash's more readable synonym.) The file does not need
execute permission, because bash reads it as text.

> **Key idea** Execute a script to **do** a job. Source a file to **change your shell**: load settings,
> variables, aliases or functions.

## Options you will actually use

| Option                | What it does                                            |
| --------------------- | ------------------------------------------------------- |
| `source FILE`         | Run `FILE`'s commands in the current shell              |
| `. FILE`              | The same, POSIX form (works in `sh` too)                |
| `source FILE ARGS...` | Run it with `$1`, `$2`... set to `ARGS` during the file |
| `source ./FILE`       | Use the file in the current directory explicitly        |

## Examples

### Apply changes to ~/.bashrc without opening a new terminal

```bash
$ source ~/.bashrc
```

New aliases and exports from the file are now active in this shell.

### Activate a Python virtual environment

```bash
$ source .venv/bin/activate
```

The `activate` file changes `PATH` and the prompt of your current shell, which only works when sourced.

### Load variables from a settings file

```bash
$ cat app.env
DB_HOST=192.0.2.15
DB_PORT=5432
$ set -a; source app.env; set +a
$ env | grep DB_
```

`set -a` exports every variable assigned while it is on, so programs you start can see them.

### See the difference for yourself

```bash
$ printf 'cd /tmp\nGREETING=hi\n' > demo.sh
$ bash demo.sh; pwd; echo "$GREETING"
$ source demo.sh; pwd; echo "$GREETING"
```

After `bash demo.sh` nothing has changed. After `source demo.sh` you are in `/tmp` and `GREETING` is
set.

## Common mistakes

- **`exit` in a sourced file.** It exits **your** shell and can close the terminal. In files meant to
  be sourced, use `return`.
- **Sourcing untrusted files.** Every command in the file runs as you, in your shell. Read it first.
- **`source` in a `#!/bin/sh` script.** On Ubuntu, `sh` is `dash`, which has no `source` command. Use
  `. ./file`.
- **Expecting `./script.sh` to set variables in your terminal.** It cannot; run it with `source`.
- **A name without a slash.** `source file` first searches `PATH` for `file`; write `./file` to be sure
  you get the one in the current directory.

> **Try it** In the [playground](/playground), run `echo 'GREETING=hi; cd /tmp' > env.sh`, then
> `bash env.sh`, `pwd` and `echo $GREETING`. Now run `source env.sh` and check `pwd` and
> `echo $GREETING` again.

## Good to know

- `~/.bashrc` itself is sourced by bash when an interactive shell starts, and it often sources other
  files such as `~/.bash_aliases`.
- `source FILE` returns the exit status of the last command the file ran.
