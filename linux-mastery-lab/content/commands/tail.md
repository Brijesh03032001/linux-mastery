---
name: tail
category: Viewing and searching text
summary: Print the last lines of files, or follow a log file as it grows.
synopsis: tail [OPTION]... [FILE]...
package: coreutils
level: beginner
related: head, less, grep, journalctl
lessons: files-permissions-storage/files-and-text-tools
tags: logs, follow, last lines, monitoring
---

## In one sentence

`tail` prints the **end** of a file (the last 10 lines by default), and with `-f` keeps printing new
lines as they are written.

## How to think about it

Log files grow at the bottom, so the newest and most interesting lines are always at the end. `tail`
jumps straight there without reading the whole file. With `-f` ("follow") it then waits, and every time
a program appends a line, `tail` prints it. It is the classic way to watch a service while you test
it.

| Command           | Shows                                                             |
| ----------------- | ----------------------------------------------------------------- |
| `tail file`       | The last 10 lines                                                 |
| `tail -n 50 file` | The last 50 lines                                                 |
| `tail -n +2 file` | Everything from line 2 onwards (skips a header line)              |
| `tail -f file`    | The last 10 lines, then each new line as it arrives, until Ctrl+C |

> **Key idea** `-f` follows the file you opened. `-F` follows the **name**, so it keeps working when
> log rotation replaces the file with a new one.

## Options you will actually use

| Option      | What it does                                                                           |
| ----------- | -------------------------------------------------------------------------------------- |
| `-n N`      | Print the last `N` lines                                                               |
| `-n +N`     | Print from line `N` to the end                                                         |
| `-f`        | Follow: keep printing data appended to the file                                        |
| `-F`        | Follow by name and retry, surviving log rotation (the same as `--follow=name --retry`) |
| `-c N`      | Print the last `N` bytes                                                               |
| `--pid=PID` | With `-f`, stop following when process `PID` exits                                     |

## Examples

### See the latest log entries

```bash
$ sudo tail -n 20 /var/log/syslog
```

The 20 newest lines. `sudo` is needed because system logs are not readable by every user.

### Watch a web server's requests live

```bash
$ sudo tail -f /var/log/nginx/access.log
```

Load a page in your browser and watch the request appear. Press Ctrl+C to stop.

### Keep following through log rotation

```bash
$ sudo tail -F /var/log/syslog
```

When the log is rotated (renamed and replaced by a fresh file), `tail -F` notices and continues with
the new file, while `tail -f` would sit on the old one.

### Skip a header line

```bash
$ cat scores.csv
name,score
ana,91
sam,78
$ tail -n +2 scores.csv
ana,91
sam,78
```

`+2` means "start at line 2", which drops the header before you sort or count.

### Follow only the lines you care about

```bash
$ tail -f app.log | grep ERROR
```

Only new lines containing `ERROR` appear. If you add another command after `grep`, give `grep` the
`--line-buffered` option so lines are passed on immediately.

## Common mistakes

- **Waiting for `tail -f` to finish.** It never ends on its own; press Ctrl+C.
- **Using `-f` on rotated logs.** After rotation `tail -f` shows nothing new, which looks like "the
  service stopped logging". Use `-F`.
- **Confusing `-n 5` and `-n +5`.** `-n 5` is the last five lines; `-n +5` starts at line 5.
- **Looking for logs that live in the journal.** Many systemd services log only to the journal. Follow
  those with `journalctl -u NAME -f` instead.

> **Try it** In the [playground](/playground), run `tail -n 3 /etc/passwd`, `tail -n +2 /etc/hosts` and
> `tail -n 1 /etc/group`. (The playground's `tail -f` prints and stops; on a real machine it keeps
> waiting.)

## Good to know

- `tail -f a.log b.log` follows several files and prints a `==> a.log <==` header whenever the source
  changes.
- `less +F file` is an alternative to `tail -f` that also lets you scroll back and search (see
  [`less`](/commands/less)).
- [`head`](/commands/head) is the mirror image: the first lines instead of the last.
