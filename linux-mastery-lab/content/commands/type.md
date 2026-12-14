---
name: type
category: Shell essentials
summary: Show how the shell will interpret a name: alias, keyword, function, builtin or file.
synopsis: type [-aftpP] name [name ...]
package: bash (builtin)
level: beginner
related: which, alias, echo, export, source
lessons: processes-and-environment/path-and-command-lookup, linux-foundations/kernel-vs-shell
tags: command lookup, builtins, aliases, path, bash builtin
---

## In one sentence

`type` tells you exactly what bash will run when you type a name: an alias, a shell keyword, a
function, a builtin, or a program file found in `PATH`.

## How to think about it

For a bare name, bash checks in this order:

1. **Alias**: a text shortcut, such as `ll` for `ls -alF`.
2. **Keyword**: part of the shell's grammar, such as `if` or `while`.
3. **Function**: a named block of shell code.
4. **Builtin**: a command implemented inside bash, such as `cd` or `export`.
5. **File**: an executable found by searching `PATH` (bash remembers results in its **hash table**).

`type` is itself a **bash builtin**, and it has to be: only the running shell knows its own aliases,
functions and hash table. That is what makes it more truthful than [`which`](/commands/which), an
external program that can only search `PATH`.

> **Key idea** When a command behaves strangely, ask `type -a NAME` first. It shows everything the name
> could mean, in the order bash will try them.

## Options you will actually use

| Option | What it does                                                                     |
| ------ | -------------------------------------------------------------------------------- |
| `-a`   | Show **all** matches: alias, keyword, function, builtin and every file in `PATH` |
| `-t`   | Print one word: `alias`, `keyword`, `function`, `builtin` or `file`              |
| `-p`   | Print the file path only if the name would run a file                            |
| `-P`   | Search `PATH` for a file even if an alias, function or builtin comes first       |
| `-f`   | Ignore shell functions                                                           |

## Examples

### A builtin

```bash
$ type cd
cd is a shell builtin
```

### An alias (Ubuntu's default .bashrc defines this one)

```bash
$ type ls
ls is aliased to `ls --color=auto'
```

### A program file

```bash
$ type python3
python3 is /usr/bin/python3
```

After you have run it once, bash may say `python3 is hashed (/usr/bin/python3)` instead: it remembered
the path.

### Everything a name can mean

```bash
$ type -a echo
echo is a shell builtin
echo is /usr/bin/echo
echo is /bin/echo
```

The builtin wins. On Ubuntu `/bin` is a link to `/usr/bin`, and both are in `PATH`, so the same file is
listed twice.

### One word, for scripts

```bash
$ type -t if
keyword
```

## Common mistakes

- **Using `which` to explain a surprise.** `which` cannot see aliases or functions; `type` can.
- **Forgetting the hash table.** After moving or installing a program, bash may keep running the old
  path it remembered. `type` shows `hashed`; `hash -r` clears the table.
- **Expecting `type` to find files outside `PATH`.** Like the shell itself, it only searches `PATH`.
- **Expecting `man cd`.** Builtins have no man page of their own; use `help cd` or read `man bash`.

> **Try it** In the [playground](/playground), run `type cd`, `type ls`, `type -a echo` and `type -t if`.
> Then define `alias hi='echo hello'` and run `type hi`.

## Good to know

- `command -v NAME` prints a short answer in the same spirit and is defined by POSIX, so it also works
  in `sh` scripts.
- To bypass an alias for one call, write `\ls` or `command ls`.
