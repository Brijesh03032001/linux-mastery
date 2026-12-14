---
name: tr
category: Transforming text
summary: Translate, delete or squeeze characters in text read from standard input.
synopsis: tr [OPTION]... SET1 [SET2]
package: coreutils
level: intermediate
related: sed, cut, awk, sort
lessons: files-permissions-storage/files-and-text-tools
tags: characters, translate, delete, case
---

## In one sentence

`tr` ("translate") replaces or removes **individual characters** in a stream, such as lower case to
upper case, or deleting every carriage return.

## How to think about it

`tr` works one **character** at a time, never on words or lines. You give it two sets of characters
of equal length, and each character in the first set becomes the character in the same position of
the second set:

```text
SET1:  a b c ... z
       │ │ │     │
SET2:  A B C ... Z        tr 'a-z' 'A-Z'   hello ──► HELLO
```

With `-d` there is no second set: the characters in SET1 are deleted. With `-s` runs of the same
character are squeezed into one.

`tr` reads **only standard input** and writes standard output. It takes no file names, so you feed it
with a pipe or `<`.

> **Key idea** `tr 'abc' 'xyz'` maps `a` to `x`, `b` to `y` and `c` to `z`, everywhere. It does not
> replace the word `abc`; for words, use [`sed`](/commands/sed).

## Options you will actually use

| Option      | What it does                                                        |
| ----------- | ------------------------------------------------------------------- |
| `SET1 SET2` | Replace each character of SET1 with the matching character of SET2  |
| `-d`        | Delete every character that is in SET1                              |
| `-s`        | Squeeze each run of a repeated character from the last set into one |
| `-c`        | Use the complement of SET1: every character that is **not** in it   |
| `-t`        | Truncate SET1 to the length of SET2 before translating              |

Useful sets: ranges like `a-z` and `0-9`, classes like `[:upper:]`, `[:lower:]`, `[:digit:]`,
`[:space:]`, and escapes `\n` (newline), `\t` (tab), `\r` (carriage return).

## Examples

### Change case

```bash
$ echo Hello | tr 'a-z' 'A-Z'
HELLO
$ echo Hello | tr '[:upper:]' '[:lower:]'
hello
```

`[:upper:]` and `[:lower:]` are named classes; for plain English text they mean the same as `A-Z`
and `a-z`.

### Remove Windows carriage returns

```bash
$ tr -d '\r' < report-win.txt > report.txt
```

Files from Windows end each line with `\r\n`. Deleting `\r` leaves normal Linux line endings.

### Squeeze repeated spaces

```bash
$ echo 'ana     91' | tr -s ' '
ana 91
```

One space between fields makes the line safe for `cut -d' '`.

### Put each item of a list on its own line

```bash
$ echo "$PATH" | tr ':' '\n'
/usr/local/sbin
/usr/local/bin
/usr/sbin
/usr/bin
/sbin
/bin
/usr/games
/usr/local/games
/snap/bin
```

Each `:` becomes a newline, so each directory of your `PATH` sits on its own line. This is a typical
Ubuntu `PATH`; yours may differ.

### Keep only the digits

```bash
$ echo 'Order #A-1042' | tr -cd '0-9\n'
1042
```

`-c` turns the set around ("everything except digits and newline") and `-d` deletes it.

## Common mistakes

- **Giving `tr` a file name.** `tr a-z A-Z notes.txt` fails with an "extra operand" error naming
  `notes.txt`. Write `tr a-z A-Z < notes.txt`.
- **Expecting word replacement.** `echo cat | tr 'cat' 'dog'` prints `dog`, but it also turns every
  `a` in any text into `o`. Use `sed 's/cat/dog/g'` for words.
- **Unquoted sets.** Without quotes, the shell may treat `[a-z]` as a file-name pattern and replace it
  with a matching file name. Always quote the sets.
- **Forgetting the newline when deleting.** `tr -cd '0-9'` also deletes the final newline, so the next
  prompt appears on the same line. Include `\n` in the set.

> **Try it** In the [playground](/playground), run `cat /etc/hostname | tr 'a-z' 'A-Z'`, then
> `head -n 3 /etc/passwd | tr ':' ' '`, then `cut -d: -f1 /etc/passwd | tr '\n' ' '`.

## Good to know

- `tr -s '\n'` squeezes runs of newlines, which removes the blank lines between other lines.
- `tr` works on bytes in GNU coreutils, so it cannot translate multi-byte characters such as `é` into
  other characters reliably.
