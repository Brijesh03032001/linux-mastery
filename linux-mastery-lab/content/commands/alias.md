---
name: alias
category: Shell essentials
summary: Define or list short names that the shell expands into longer commands.
synopsis: alias [-p] [name[=value] ...]
package: bash (builtin)
level: beginner
related: type, source, history, export, which
lessons: processes-and-environment/path-and-command-lookup
tags: shortcuts, bashrc, shell, bash builtin
---

## In one sentence

`alias` gives a long command a short name, so that typing `ll` runs `ls -alF`.

## How to think about it

An **alias** is plain text substitution. When the **first word** of a command matches an alias, bash
replaces that word with the alias's text before running anything:

```text
you type:     ll /etc
bash runs:    ls -alF /etc
```

`alias` is a **bash builtin**, because aliases live inside the running shell's memory. That has two
consequences:

1. An alias exists only in the shell where you defined it, and is gone when that shell exits. To keep
   it, put the definition in `~/.bashrc` (Ubuntu's `~/.bashrc` also reads `~/.bash_aliases` if it
   exists).
2. Other programs, including scripts, do not see your aliases.

Ubuntu's default `~/.bashrc` already defines several, such as `ll`, `la`, `l`, and `ls` itself (as
`ls --color=auto`).

> **Key idea** Aliases are for typing less at the prompt. For anything with arguments in the middle,
> logic, or use in scripts, write a shell function or a script.

## Options you will actually use

| Option                  | What it does                                   |
| ----------------------- | ---------------------------------------------- |
| `alias` (or `alias -p`) | List every alias in this shell                 |
| `alias NAME='TEXT'`     | Define an alias                                |
| `alias NAME`            | Show one alias                                 |
| `unalias NAME`          | Remove an alias (`unalias -a` removes all)     |
| `\NAME`                 | Run the real command once, bypassing the alias |

## Examples

### See the aliases you already have

```bash
$ alias
alias l='ls -CF'
alias la='ls -A'
alias ll='ls -alF'
alias ls='ls --color=auto'
```

Part of the list on a default Ubuntu account; yours may contain more.

### Define a shortcut

```bash
$ alias gs='git status'
$ gs
```

### Add a safety net

```bash
$ alias rm='rm -i'
```

Now `rm` asks before each deletion. `\rm file` skips the question when you are sure.

### Keep an alias for future terminals

```bash
$ echo "alias gs='git status'" >> ~/.bash_aliases
$ source ~/.bashrc
```

### Remove one

```bash
$ unalias gs
```

## Common mistakes

- **Spaces around `=`.** `alias gs = 'git status'` defines nothing: bash receives `gs`, `=` and
  `git status` as three separate arguments and prints errors. Write `alias gs='git status'`.
- **Expecting aliases in scripts.** Non-interactive shells do not expand aliases by default, so a script
  that uses `ll` fails with "command not found". Write the full command in scripts.
- **Wanting an argument in the middle.** `alias cpto='cp $1 /backup'` does not work: aliases do not take
  parameters. Use a function: `cpto() { cp "$1" /backup/; }`.
- **Double quotes that expand too early.** `alias here="cd $PWD"` stores the directory you were in when
  you defined it. Use single quotes so `$PWD` is expanded each time the alias runs.

> **Try it** In the [playground](/playground), run `alias`, then `alias hi='echo hello from an alias'`,
> `hi`, `type hi` and `unalias hi`. Run `hi` once more to see it gone.

## Good to know

- `type NAME` shows whether a name is an alias and what it expands to.
- If an alias's text ends with a space, bash also checks the **next** word for an alias. That is why
  `alias sudo='sudo '` makes your aliases work after `sudo`.
