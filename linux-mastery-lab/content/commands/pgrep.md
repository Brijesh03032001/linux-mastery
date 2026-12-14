---
name: pgrep
category: Processes and jobs
summary: Find the PIDs of running processes by name, user or command line.
synopsis: pgrep [options] pattern
package: procps
level: beginner
related: pkill, ps, kill, top
lessons: processes-and-environment/processes-and-signals
tags: processes, pid, search
---

## In one sentence

`pgrep` searches the list of running processes and prints the **PID** of every one whose name matches
a pattern, which is exactly what you need before you inspect or signal it.

## How to think about it

`pgrep` is `ps` and `grep` rolled into one, without the classic trap of `grep` finding itself. It
compares your pattern with each process's **name** and prints the matching PIDs, one per line.

Three details decide what matches:

| Detail             | Default                                                                | Change it with                          |
| ------------------ | ---------------------------------------------------------------------- | --------------------------------------- |
| What is compared   | The process **name**, at most 15 characters (as in `/proc/PID/stat`)   | `-f` compares the **full command line** |
| How it is compared | An extended **regular expression** that may match anywhere in the name | `-x` requires the whole name to match   |
| Which processes    | Everyone's                                                             | `-u USER` limits to one user            |

The **exit status** makes it handy in scripts: 0 if at least one process matched, 1 if none did.

> **Key idea** `pgrep` and [`pkill`](/commands/pkill) take the same options. Run `pgrep` first to
> see exactly which processes your pattern selects, then swap in `pkill`.

## Options you will actually use

| Option      | What it does                                                       |
| ----------- | ------------------------------------------------------------------ |
| `-l`        | Print the process name next to each PID                            |
| `-a`        | Print the full command line next to each PID                       |
| `-f`        | Match the pattern against the full command line, not only the name |
| `-x`        | Only exact matches of the whole name                               |
| `-u USER`   | Only processes run by this user (name or UID)                      |
| `-c`        | Print only how many processes matched                              |
| `-n` / `-o` | Only the newest / the oldest matching process                      |

## Examples

### Get the PIDs of a program

```bash
$ pgrep sshd
812
2190
```

One PID per line; yours will differ. There may be several, for example one per SSH connection.

### See what you matched

```bash
$ pgrep -a python3
```

`-a` prints each PID with its full command line, so you can tell two scripts run by the same
interpreter apart.

### Match an argument, not the program name

```bash
$ pgrep -f 'backup.sh'
```

A script appears as `bash` or `sh` in the process name; its file name is only in the command line,
so you need `-f`.

### Match one exact name

```bash
$ pgrep -x ssh
```

Without `-x`, the pattern `ssh` would also match `sshd` and `ssh-agent`.

### Use it in a script

```bash
$ if pgrep -x nginx > /dev/null; then echo "nginx is running"; fi
```

The output is discarded; only the exit status is used.

## Common mistakes

- **Patterns that match too much.** `pgrep ssh` matches every name containing `ssh`. Add `-x`, or
  anchor the pattern: `pgrep '^ssh$'`.
- **Long names that never match.** The process name is cut to 15 characters, so a long program name
  must be shortened in the pattern, or matched with `-f`.
- **Forgetting `-f` for scripts.** `pgrep myscript.sh` finds nothing when the process name is `bash`.
- **Quoting.** Patterns are regular expressions: `.` matches any character and `*` means "repeat".
  Quote the pattern so the shell does not expand it first.

> **Try it** In the [playground](/playground), run `sleep 300 &` and `sleep 400 &`. Then try
> `pgrep sleep`, `pgrep -l sleep`, `pgrep -a sleep` and `pgrep -c sleep`. Finally run `pgrep nosuch`
> followed by `echo $?` to see exit status 1.

## Good to know

- `pgrep` never lists its own process, so you do not need the `grep -v grep` trick.
- `pidof name` is a similar tool that matches exact program names only.
- For more columns about the matches, feed the PIDs to `ps`: `ps -o pid,user,etime,cmd -p "$(pgrep -d, nginx)"`
  (`-d,` joins the PIDs with commas).
