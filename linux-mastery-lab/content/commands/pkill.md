---
name: pkill
category: Processes and jobs
summary: Send a signal to every process whose name or command line matches a pattern.
synopsis: pkill [options] pattern
package: procps
level: beginner
related: pgrep, kill, ps, systemctl
lessons: processes-and-environment/processes-and-signals
tags: signals, processes, sigterm
---

## In one sentence

`pkill` is [`kill`](/commands/kill) by name: it finds the processes that match a pattern, exactly as
[`pgrep`](/commands/pgrep) would, and sends each of them a signal (`TERM` unless you choose another).

## How to think about it

`pkill` does two things in one step:

1. **Select** processes, with the same rules and options as `pgrep`: the pattern is a regular
   expression compared with the process name (at most 15 characters), or with the full command line
   if you add `-f`.
2. **Signal** every process it selected. The default is `TERM`, the polite "please finish".

Because the selection step is the dangerous part, use the habit below.

> **Key idea** Run `pgrep -a PATTERN` first. If the list is exactly what you meant, press the up
> arrow and change `pgrep -a` to `pkill`.

Like `kill`, `pkill` cannot signal other users' processes unless you run it with `sudo`.

## Options you will actually use

| Option            | What it does                                                      |
| ----------------- | ----------------------------------------------------------------- |
| `-SIGNAL`         | Send this signal instead of `TERM`, for example `-HUP` or `-KILL` |
| `--signal SIGNAL` | The same, as a long option                                        |
| `-f`              | Match the full command line, not only the process name            |
| `-x`              | Only processes whose whole name matches                           |
| `-u USER`         | Only processes run by this user                                   |
| `-e`              | Print each process as it is signalled                             |
| `-n` / `-o`       | Only the newest / the oldest matching process                     |

## Examples

### Ask every copy of a program to finish

```bash
$ pkill firefox
```

Every process with `firefox` in its name receives `TERM`.

### Preview first, then act

```bash
$ pgrep -a -f 'python3 worker.py'
$ pkill -f 'python3 worker.py'
```

The first line shows what would be hit; the second sends the signal to exactly those processes.

### Send a signal other than TERM

```bash
$ pkill -STOP -x backup-tool
$ pkill -CONT -x backup-tool
```

The first line pauses every process named exactly `backup-tool` (an example name); the second
resumes them. Any signal works the same way, but check a program's documentation before sending it
`HUP`: some reload their configuration, others terminate.

### End everything one user is running

```bash
$ sudo pkill -u guest
```

Useful to clear a shared machine; every process of `guest` receives `TERM`, including its login shell.

### See what was signalled

```bash
$ pkill -e sleep
```

`-e` prints a line for each process it signals.

## Common mistakes

- **A pattern that matches more than you meant.** `pkill ssh` also hits `sshd` and `ssh-agent`, and
  `sudo pkill ssh` can drop the connection you are typing in. Preview with `pgrep -a`, and use `-x`.
- **`pkill -f` matching your own shell or editor.** Any process with the text anywhere in its
  command line matches, such as an editor that has `worker.py` open.
- **Using `-9` by reflex.** As with `kill`, `KILL` skips cleanup. Send `TERM`, wait, then escalate.
- **Stopping systemd services this way.** systemd may restart them; use `sudo systemctl stop name`.

> **Try it** In the [playground](/playground), start `sleep 300 &` and `sleep 400 &`. Run
> `pgrep -l sleep` to preview, then `pkill sleep`, then `jobs` to see both jobs end. Finish with
> `pgrep sleep; echo $?`, which prints `1` because nothing matches any more.

## Good to know

- `pkill` exits with status 0 if it signalled at least one process and 1 if nothing matched, so a
  script can tell the two cases apart.
- `killall NAME` is a related tool that matches exact names by default. On some other Unix systems
  `killall` kills _every_ process, so `pkill` is the safer habit to carry between systems.
