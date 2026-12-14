---
name: history
category: Shell essentials
summary: List, search, reuse and clear the commands you have typed in the shell.
synopsis: history [n]
package: bash (builtin)
level: beginner
related: alias, source, echo, grep
lessons:
tags: shell, productivity, bash builtin
---

## In one sentence

`history` prints the numbered list of commands you have typed in bash, so you can find, repeat or
remove them.

## How to think about it

bash keeps two copies of your command history:

| Copy      | Where                                            | When it changes                           |
| --------- | ------------------------------------------------ | ----------------------------------------- |
| In memory | Inside the running shell                         | Every command you type is added at once   |
| On disk   | `~/.bash_history` (the file named by `HISTFILE`) | Normally written when the shell **exits** |

`history` is a **bash builtin** because the in-memory list belongs to the shell process; no outside
program could read it. It is also why a command typed in one terminal does not appear in another
terminal that is already open: each shell reads the file only when it starts.

On Ubuntu, the default `~/.bashrc` keeps the last 1000 commands in memory (`HISTSIZE`) and 2000 in the
file (`HISTFILESIZE`), appends to the file instead of overwriting it (`histappend`), and skips
duplicates and commands that start with a space (`HISTCONTROL=ignoreboth`).

> **Key idea** History is a record on disk of everything you typed, including mistakes and secrets.
> Use it to work faster, and keep secrets off the command line.

## Options you will actually use

| Option                | What it does                                                                                       |
| --------------------- | -------------------------------------------------------------------------------------------------- |
| `N`                   | Show only the last `N` commands                                                                    |
| `-c`                  | Clear the in-memory history                                                                        |
| `-d OFFSET`           | Delete the entry with that number                                                                  |
| `-a`                  | Append this session's new commands to the history file now                                         |
| `-w`                  | Write the whole in-memory history to the file now                                                  |
| `!N`, `!!`, `!STRING` | (History expansion) re-run entry `N`, the last command, or the last command starting with `STRING` |

## Examples

### Show the last five commands

```bash
$ history 5
  501  cd /var/log
  502  ls -lh
  503  tail -n 20 syslog
  504  clear
  505  history 5
```

The numbers and commands are examples.

### Find a command you ran last week

```bash
$ history | grep rsync
```

Or press **Ctrl+R** and start typing `rsync`: bash shows the most recent match; press Ctrl+R again for
older ones and Enter to run.

### Repeat the last command with sudo

```bash
$ apt install htop
$ sudo !!
```

`!!` expands to the previous command, so the second line runs `sudo apt install htop`. bash prints the
expanded command before running it.

### Re-run a numbered command

```bash
$ !503
```

### Remove a line you should not have typed

```bash
$ history -d 502
$ history -w
```

`-w` writes the corrected list to `~/.bash_history` so the line is gone from the file too.

## Common mistakes

- **Typing passwords or tokens on the command line.** They are saved to `~/.bash_history`. On Ubuntu,
  starting the command with a space keeps it out of history; better, let the program prompt for the
  secret.
- **`history -c` and expecting the file to be empty.** It clears memory only; `~/.bash_history` keeps
  its contents until you also run `history -w`, which overwrites the file with the now-empty list.
- **Blind `!` expansion.** `!rm` runs the last command starting with `rm`, whatever it was. Add `:p`
  (`!rm:p`) to print it without running it.
- **Expecting history in scripts.** Non-interactive shells do not record history, and `!` expansion is
  off in scripts.

> **Try it** In the [playground](/playground), run a few commands such as `pwd`, `ls` and `date`, then
> `history`, `history 3`, and finally `history -c` followed by `history`.

## Good to know

- `HISTTIMEFORMAT='%F %T '` makes `history` show when each command was run.
- `fc` opens recent commands in an editor, so you can fix a long command and run it again.
