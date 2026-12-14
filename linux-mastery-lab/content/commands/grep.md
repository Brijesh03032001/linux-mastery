---
name: grep
category: Viewing and searching text
summary: Print the lines of text that match a pattern, from files or from a pipeline.
synopsis: grep [OPTION...] PATTERNS [FILE...]
package: grep
level: beginner
related: find, sed, awk, cut, wc, xargs
lessons: files-permissions-storage/files-and-text-tools
tags: search, regex, filter, logs
aliases: egrep, fgrep
---

## In one sentence

`grep` reads text line by line and prints **only the lines that match** a pattern.

## How to think about it

Think of `grep` as a sieve: **lines in, matching lines out**. Each line is tested on its own. If the
pattern appears anywhere in the line, the whole line passes through; otherwise it is dropped.

```text
input lines           grep ERROR     output
INFO  start      ──►  dropped
ERROR disk full  ──►  kept      ──►  ERROR disk full
INFO  retry      ──►  dropped
ERROR timeout    ──►  kept      ──►  ERROR timeout
```

The pattern is a **regular expression** (a small language for describing text): `.` means "any
character", `^` "start of line", `$` "end of line", `[0-9]` "one digit", `*` "repeat the previous
item". Plain words like `ERROR` match themselves.

`grep` also reports its result in its **exit status**: 0 if some line matched, 1 if none did, 2 for an
error. Scripts use that in `if grep -q ...; then`.

> **Key idea** [`find`](/commands/find) chooses _files_ by their attributes; `grep` searches the _text_
> inside them. `grep -l` bridges the two by printing the names of files whose contents match.

## Options you will actually use

| Option | What it does                                                                       |
| ------ | ---------------------------------------------------------------------------------- |
| `-i`   | Ignore case: `error` also matches `ERROR` and `Error`                              |
| `-v`   | Invert: print the lines that do **not** match                                      |
| `-n`   | Put the line number in front of each match                                         |
| `-r`   | Search every file under a directory, recursively                                   |
| `-l`   | Print only the names of files that contain a match                                 |
| `-w`   | Match whole words only: `cat` does not match `concatenate`                         |
| `-E`   | Extended regular expressions, so `+`, `?`, `\|` and `( )` work without backslashes |
| `-F`   | Fixed string: treat the pattern as plain text, with no special characters          |

## Examples

### Find matching lines, ignoring case, with line numbers

```bash
$ cat app.log
INFO start
ERROR disk full
info retry
Error: timeout
$ grep -in error app.log
2:ERROR disk full
4:Error: timeout
```

Without `-i`, no line would match: matching is case-sensitive by default, and the file contains no
lowercase `error`.

### Count, and invert

```bash
$ grep -c nologin /etc/passwd
18
$ grep -v nologin /etc/passwd
```

`-c` prints how many lines match (your number will differ); `-v` shows the accounts whose line does
_not_ contain `nologin`, mostly the ones with a real login shell.

### Search a whole directory for the files that mention something

```bash
$ grep -rl 'PermitRootLogin' /etc/ssh
```

`-r` walks the directory and `-l` prints each matching file once, instead of every matching line.

### Search for text that contains dots

```bash
$ cat ips.txt
10.0.0.1
10a0b0c1
$ grep '10.0.0.1' ips.txt
10.0.0.1
10a0b0c1
$ grep -F '10.0.0.1' ips.txt
10.0.0.1
```

In a regular expression `.` matches any character, so the first search also matches `10a0b0c1`. `-F`
makes every character literal.

### Match one of several words

```bash
$ grep -E 'error|warn|fail' /var/log/syslog
```

`|` means "or" in an extended regular expression. Without `-E`, plain `grep` would look for the
literal text `error|warn|fail`.

### Show the lines around each match

```bash
$ grep -n -C 2 'Out of memory' /var/log/kern.log
```

`-C 2` adds two lines of context before and after each match (`-B` before only, `-A` after only).

## Common mistakes

- **Forgetting that the pattern is a regular expression.** `.`, `*`, `[`, `^` and `$` are special. When
  you search for literal text such as an IP address or a file name, use `-F`.
- **Not quoting the pattern.** `grep disk full app.log` searches for `disk` in two files named `full`
  and `app.log`. Write `grep 'disk full' app.log`.
- **Finding `grep` itself.** `ps aux | grep nginx` also lists the `grep nginx` process. Use
  `pgrep -a nginx`, or the trick `grep '[n]ginx'`.
- **Using `|` without `-E`.** Basic regular expressions treat `|` as a normal character, so
  `grep 'a|b'` quietly finds nothing.
- **Piping file names into `grep`.** `find . -name '*.py' | grep TODO` searches the _list of names_,
  not the files. Pass the names as arguments with [`xargs`](/commands/xargs) or `find -exec`.

> **Try it** In the [playground](/playground), run `grep bash /etc/passwd`,
> `grep -c nologin /etc/passwd`, `grep -v nologin /etc/passwd` and `grep -n sudo /etc/group`, and
> predict each result first.

## Good to know

- `egrep` and `fgrep` are old names for `grep -E` and `grep -F`. Newer versions of `grep` print a
  warning when you use them, so prefer the options.
- `-o` prints only the matching part of each line, which is handy for extracting values such as IP
  addresses.
- `-q` prints nothing and only sets the exit status, for `if` tests in scripts.
- `-r` skips symbolic links it finds inside directories; `-R` follows them.
