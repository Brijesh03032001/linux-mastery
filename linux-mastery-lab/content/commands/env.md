---
name: env
category: Shell essentials
summary: Print the environment, or run a command in a modified environment.
synopsis: env [OPTION]... [-] [NAME=VALUE]... [COMMAND [ARG]...]
package: coreutils
level: beginner
related: export, echo, which, source, crontab
lessons: processes-and-environment/environment-variables
tags: environment, variables, shebang
---

## In one sentence

`env` lists the environment variables a program receives, or starts a command with variables added,
removed or cleared.

## How to think about it

Every process carries an **environment**: a list of `NAME=value` strings it received from its parent
when it started, such as `PATH`, `HOME`, `LANG` and `USER`. Programs read it to decide where to look
for commands, which language to speak, which editor to open.

`env` is an ordinary program (from coreutils), and that is precisely why it is useful: it shows you the
environment **as a child process sees it**. Shell variables that were never exported do not appear.

It has two jobs:

| Form                    | Job                                                                              |
| ----------------------- | -------------------------------------------------------------------------------- |
| `env`                   | Print the current environment, one `NAME=value` per line                         |
| `env [changes] COMMAND` | Start `COMMAND` with a modified copy of the environment; your shell is unchanged |

> **Key idea** `env` changes the environment of the **command it starts**, never of your shell. To
> change your shell's environment, use `export`.

## Options you will actually use

| Option               | What it does                                                |
| -------------------- | ----------------------------------------------------------- |
| (none)               | Print the environment                                       |
| `NAME=VALUE COMMAND` | Run `COMMAND` with this variable set                        |
| `-i`                 | Start with an empty environment                             |
| `-u NAME`            | Remove `NAME` from the environment for the command          |
| `-C DIR`             | Change to directory `DIR` before running the command        |
| `-S STRING`          | Split `STRING` into separate arguments (used in `#!` lines) |

## Examples

### List the environment, sorted

```bash
$ env | sort
```

Every exported variable, alphabetically. The values are specific to your session.

### Run a command in another language setting

```bash
$ env LANG=C date
```

`date` prints in the plain C locale; your shell's `LANG` is unchanged. (In bash, `LANG=C date` does
the same without `env`.)

### Imitate the bare environment of cron

```bash
$ env -i PATH=/usr/bin:/bin HOME="$HOME" ./backup.sh
```

Scripts that only work in your terminal fail here the same way they would fail in cron, which makes
the problem quick to reproduce.

### Run a command without a proxy setting

```bash
$ env -u https_proxy curl https://example.com
```

### Find the interpreter through PATH in a script

```bash
$ head -1 tool.py
#!/usr/bin/env python3
```

The kernel runs `/usr/bin/env` with `python3` as its argument, and `env` finds `python3` in `PATH`.
The script then works wherever `python3` is installed.

## Common mistakes

- **Expecting `env NAME=value` to change your shell.** It only affects the command it runs. With no
  command, it prints the environment including that one change.
- **Looking for a shell variable in `env`'s output.** Plain `NAME=value` without `export` is not part of
  the environment.
- **Passing options in a `#!/usr/bin/env` line.** `#!/usr/bin/env python3 -u` passes `python3 -u` as one
  argument on Linux. Use `#!/usr/bin/env -S python3 -u`.
- **Printing secrets.** `env` shows every variable, including tokens in `API_KEY` or `DATABASE_URL`.
  Think before pasting its output into a ticket.

> **Try it** In the [playground](/playground), run `env | sort | head`, then `env -i env` (an empty
> environment prints nothing), then `env GREETING=hi env | grep GREETING`, and finally `echo $GREETING`
> to confirm your shell never got it.

## Good to know

- `printenv NAME` prints one variable's value, handy in scripts.
- `/proc/PID/environ` holds the environment a running process started with (NUL-separated):
  `tr '\0' '\n' < /proc/$$/environ`.
