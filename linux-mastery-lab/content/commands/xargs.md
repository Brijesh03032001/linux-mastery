---
name: xargs
category: Shell essentials
summary: Turn lines of input into command-line arguments for another command.
synopsis: xargs [options] [command [initial-arguments]]
package: findutils
level: intermediate
related: find, grep, rm, echo
lessons: files-permissions-storage/files-and-text-tools
tags: arguments, pipeline, batch, find
---

## In one sentence

`xargs` reads items from standard input and **runs a command with those items as its arguments**.

## How to think about it

A pipe connects one program's output to another program's **standard input**. That works for
filters like `grep` or `sort`, which read text. But many commands ignore standard input and only act
on their **arguments**: `rm`, `chmod`, `mkdir`, `ls`, `grep PATTERN FILE...`. `xargs` is the adapter
between the two worlds:

```mermaid title="xargs turns input into arguments"
flowchart LR
  F["find prints names: a.log b.log c.log"] -- "pipe (stdin)" --> X["xargs collects them"]
  X -- "arguments" --> R["rm a.log b.log c.log"]
```

`xargs` packs as many items as fit on one command line and runs the command as few times as
possible. With no command at all, it runs `echo`.

> **Key idea** If a command expects **file names as arguments** but you have them **as text in a
> pipe**, put `xargs` in between. Pair `find -print0` with `xargs -0` whenever names might contain
> spaces.

## Options you will actually use

| Option    | What it does                                                                            |
| --------- | --------------------------------------------------------------------------------------- |
| `-0`      | Items are separated by NUL bytes, as printed by `find -print0` (safe for any file name) |
| `-n N`    | Use at most `N` items per command run                                                   |
| `-I {}`   | Run the command once per input line, replacing `{}` with the line                       |
| `-r`      | Do not run the command at all if the input is empty                                     |
| `-t`      | Print each command to standard error before running it                                  |
| `-p`      | Ask for confirmation before each run                                                    |
| `-P N`    | Run up to `N` commands in parallel                                                      |
| `-d '\n'` | Split input only at newlines, so spaces inside a line are kept                          |

## Examples

### See what xargs builds

```bash
$ printf 'a\nb\nc\n' | xargs echo
a b c
$ printf 'a\nb\nc\n' | xargs -n 1 echo
a
b
c
```

The three lines become three arguments of one `echo`; with `-n 1`, `echo` runs three times.

### Delete the files that find selects, safely

```bash
$ find . -name '*.tmp' -print0 | xargs -0 rm -f
```

`-print0` and `-0` separate names with NUL bytes, which cannot appear in a file name, so
`my notes.tmp` stays one name instead of two.

### Search inside the files you found

```bash
$ find /etc -name '*.conf' -print0 2>/dev/null | xargs -0 grep -l 'Listen'
```

`find` chooses the files by name and `grep -l` reports which of them contain `Listen`.

### Put each item into a specific place in the command

```bash
$ ls *.log | xargs -I {} cp {} {}.bak
```

`-I {}` runs one `cp` per line and substitutes the name wherever `{}` appears.

### Watch the commands before they run

```bash
$ printf 'one\ntwo\n' | xargs -t touch
touch one two
```

`-t` prints the command line it is about to execute, a good habit before anything destructive.

### Compress many files in parallel

```bash
$ find logs -name '*.log' -print0 | xargs -0 -n 1 -P 4 gzip
```

Up to four `gzip` processes run at the same time, one file each.

## Common mistakes

- **Names with spaces or quotes.** Plain `xargs` splits on any blank and treats quotes specially, so
  `my file.txt` becomes two arguments and a name with an apostrophe stops `xargs` with an error. Use
  `find -print0 | xargs -0`, or `-d '\n'` for line-based input.
- **Empty input still runs the command.** `find . -name '*.nothing' | xargs rm` runs `rm` with no
  arguments and prints `rm: missing operand`. Add `-r` so nothing runs when there is nothing to do.
- **Piping names into a command that reads text.** `find . -name '*.py' | grep TODO` searches the list
  of names, not the files. You need `| xargs grep TODO` (or `-print0 | xargs -0 grep TODO`).
- **Expecting `-I` to batch.** `-I {}` runs the command once per line, which is slow for thousands of
  files. Use it only when the argument must go in the middle of the command.

> **Try it** In the [playground](/playground), run `cut -d: -f1 /etc/passwd | head -n 3 | xargs`,
> then the same with `xargs -n 1`, then `find /etc -maxdepth 1 -name '*.conf' | xargs ls -l`.

## Good to know

- `find ... -exec CMD {} +` does the same batching as `xargs` without a pipe; see
  [`find`](/commands/find).
- `xargs` splits very long lists into several runs automatically, so it never hits the "argument list
  too long" limit that `rm *` can hit in a huge directory.
