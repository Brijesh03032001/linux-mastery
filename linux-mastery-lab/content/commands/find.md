---
name: find
category: Navigating the filesystem
summary: Search a directory tree for files by name, type, size, age, owner or permissions, and act on each match.
synopsis: find [-H] [-L] [-P] [-D debugopts] [-Olevel] [starting-point...] [expression]
package: findutils
level: intermediate
related: xargs, grep, ls, stat, rm
lessons: files-permissions-storage/files-and-text-tools, files-permissions-storage/hard-links-vs-symlinks
tags: search, files, recursive, exec
---

## In one sentence

`find` **walks a directory tree** and **tests every entry** against the conditions you give, then
prints (or acts on) the entries that pass.

## How to think about it

Picture `find` visiting every file and directory below a **starting point**, one at a time. For each
entry it evaluates your **expression** from left to right: a chain of **tests** (`-name`, `-type`,
`-size`...) joined by an invisible AND. As soon as one test fails, it moves on to the next entry. If
every test passes, it runs the **action**, which is `-print` (print the path) unless you choose
another.

```mermaid title="How find decides what to print"
flowchart LR
  S["Starting point"] --> N["Next entry in the tree"]
  N --> T1{"-type f ?"}
  T1 -- "no" --> N
  T1 -- "yes" --> T2{"-name '*.log' ?"}
  T2 -- "no" --> N
  T2 -- "yes" --> A["Action: print the path"]
  A --> N
```

So `find /var/log -type f -name '*.log'` reads as: "under `/var/log`, for each entry, if it is a
regular file **and** its name ends in `.log`, print it."

> **Key idea** `find` looks at **attributes** (name, type, size, times, owner, permissions). It never
> reads what is inside a file. To search contents, use [`grep`](/commands/grep).

## Options you will actually use

| Option                | What it does                                                                                   |
| --------------------- | ---------------------------------------------------------------------------------------------- |
| `-name 'PATTERN'`     | Match the file name (not the path) against a shell pattern; `-iname` ignores case              |
| `-type f` / `d` / `l` | Keep only regular files, directories or symbolic links                                         |
| `-size +100M`         | Larger than 100 MiB (`-size -N` means smaller; units `c` bytes, `k`, `M`, `G`)                 |
| `-mtime -7`           | Modified less than 7 days ago (`+7`: more than 7 whole days ago)                               |
| `-user NAME`          | Owned by the user `NAME`                                                                       |
| `-maxdepth N`         | Descend at most `N` levels below the starting point                                            |
| `-exec CMD {} +`      | Run `CMD` with the matching paths in place of `{}` (`\;` instead of `+` runs it once per file) |
| `-delete`             | Delete each match (test the same command without it first)                                     |

## Examples

### Find files by name

```bash
$ find ~/projects -name '*.log'
/home/ana/projects/app/error.log
/home/ana/projects/old/2024.log
```

The quotes keep the shell from expanding `*.log` before `find` sees it. Results come in the order
`find` meets them, not sorted.

### Find what is filling the disk

```bash
$ sudo find / -xdev -type f -size +100M
```

`-xdev` keeps `find` on one filesystem, so it does not wander into `/proc` or other mounted disks.

### List configuration files changed in the last two days

```bash
$ find /etc -type f -mtime -2
```

Useful after an upgrade or an incident: "what changed recently?". Add `sudo` to see inside
directories that only root may read.

### Run a command on every match

```bash
$ find ~/scripts -name '*.sh' -exec chmod u+x {} +
```

`{}` stands for the matching paths. With `+`, `find` passes many paths to one `chmod`, which is much
faster than one `chmod` per file.

### Delete old temporary files, safely

```bash
$ find /tmp/build -name '*.tmp' -mtime +7
$ find /tmp/build -name '*.tmp' -mtime +7 -delete
```

Run the command once without `-delete`, read the list, then add `-delete` as the **last** item.

### Silence the "Permission denied" noise

```bash
$ find / -name 'sshd_config' 2>/dev/null
```

As a normal user, `find` cannot enter some directories and reports each one on standard error.
`2>/dev/null` throws those messages away and keeps the results.

## Common mistakes

- **Leaving the pattern unquoted.** In `find . -name *.txt`, the shell replaces `*.txt` with the
  matching names in the _current_ directory before `find` runs. With one match you silently search for
  that one name; with several, `find` stops with the error "paths must precede expression". Always
  write `-name '*.txt'`.
- **Putting `-delete` first.** The expression runs left to right, so `find . -delete -name '*.tmp'`
  deletes _everything_ before it ever tests the name. Tests first, action last.
- **Mixing OR without parentheses.** `find . -name '*.c' -o -name '*.h' -exec rm {} +` applies the
  `-exec` only to the `.h` branch. Group it: `find . \( -name '*.c' -o -name '*.h' \) -exec rm {} +`.
- **Forgetting the end of `-exec`.** Every `-exec` must end with `\;` or `+`, otherwise `find` stops
  with a "missing argument" error.
- **Reading `-mtime +1` as "older than one day".** Ages are counted in whole days, rounded down, so
  `+1` means at least 2 days old. Use `-mmin` (minutes) when you need finer steps.

> **Try it** In the [playground](/playground), run `find /etc -maxdepth 1 -name '*.conf'`, then
> `find /etc -type l`, then `find / -name hosts 2>/dev/null`, and explain why each path matched.

## Good to know

- With no starting point, GNU `find` searches `.` (the current directory).
- `-print0` ends each path with a NUL byte instead of a newline. Pair it with
  [`xargs -0`](/commands/xargs) so names containing spaces arrive intact.
- `find . -xtype l` lists broken symbolic links, and `find / -samefile FILE` finds every hard link to
  a file ([`ln`](/commands/ln) explains both).
- `-size` rounds up to whole units, so `-size -1M` matches only empty files. Use `-size -1048576c`
  (bytes) for exactly "smaller than 1 MiB".
- `-perm -u+x` matches files where the owner has execute permission, and `-newer FILE` matches files
  modified more recently than `FILE`.
