---
name: kill
category: Processes and jobs
summary: Send a signal to a process, by default the polite request to terminate.
synopsis: kill [options] <pid> [...]
package: bash (builtin), procps
level: beginner
related: pkill, pgrep, ps, jobs, top, systemctl
lessons: processes-and-environment/processes-and-signals
tags: signals, sigterm, sigkill, processes
---

## In one sentence

`kill` sends a **signal** to a process. The name is misleading: by default it sends `SIGTERM`, a
polite request to finish, and other signals can pause, resume or reload a process instead.

## How to think about it

A **signal** is a small message the kernel delivers to a process. The process can **handle** it (run
its own code, such as saving work), **ignore** it, or let the **default action** happen. Two signals
are special: `SIGKILL` and `SIGSTOP` can be neither handled nor ignored.

| Signal | Number | Default action                  | Typical use                                                       |
| ------ | ------ | ------------------------------- | ----------------------------------------------------------------- |
| `HUP`  | 1      | Terminate                       | "Your terminal hung up"; many daemons reload their config instead |
| `INT`  | 2      | Terminate                       | What Ctrl+C sends                                                 |
| `KILL` | 9      | Terminate, **cannot be caught** | Last resort                                                       |
| `TERM` | 15     | Terminate                       | **The default.** Asks the program to clean up and exit            |
| `CONT` | 18     | Continue                        | Resume a stopped process                                          |
| `STOP` | 19     | Stop, **cannot be caught**      | Pause a process                                                   |

The numbers are those of Linux on x86 and ARM; other systems differ, so prefer the **names** in
scripts (`kill -TERM`, not `kill -15`).

> **Key idea** `kill` delivers a message, it does not guarantee a death. Send `TERM`, give the
> program a few seconds to clean up, and only then reach for `KILL`.

In bash, `kill` is a **builtin**: the shell itself runs it. That matters because the builtin
understands **job specs** such as `%1` (the jobs only your shell knows about), and it still works when
you have hit the limit on processes and cannot start a new program. `/usr/bin/kill` from procps does
the same job for PIDs.

## Options you will actually use

| Option      | What it does                                                             |
| ----------- | ------------------------------------------------------------------------ |
| `-SIGNAL`   | Send this signal, by name or number: `-TERM`, `-HUP`, `-9`               |
| `-s SIGNAL` | The same, written as an option with an argument                          |
| `-l`        | List signal names; `kill -l 15` prints the name for a number             |
| `-0`        | Send no signal; only check the process exists and that you may signal it |
| `%N`        | (bash builtin) Target job number `N` from `jobs` instead of a PID        |

## Examples

### Ask a process to finish

```bash
$ kill 4321
```

Sends `TERM` to PID 4321. Find the PID first with `pgrep` or `ps`.

### Force a stuck process to end

```bash
$ kill -TERM 4321
$ sleep 5
$ kill -KILL 4321
```

Try `TERM` first and wait. `KILL` ends the process immediately, with no chance to flush files or
remove lock files.

### Pause and resume a process

```bash
$ kill -STOP 4321
$ kill -CONT 4321
```

A stopped process keeps its memory but gets no CPU time until it receives `CONT`.

### Kill a background job of this shell

```bash
$ sleep 300 &
[1] 5120
$ kill %1
```

The `%1` refers to job number 1 in this shell. The PID (here 5120) will differ.

### Translate between signal names and numbers

```bash
$ kill -l 15
TERM
$ kill -l KILL
9
```

### Check whether a process is still alive

```bash
$ kill -0 4321 && echo "still running"
```

`-0` sends nothing; the exit status is 0 only if the process exists and you are allowed to signal it.

## Common mistakes

- **Starting with `kill -9`.** `KILL` skips the program's cleanup, which can leave lock files, half
  written data or orphaned temporary files. Use it only after `TERM` has failed.
- **Killing a service that systemd manages.** systemd may start it again. Use
  `sudo systemctl stop name` instead.
- **Trying to kill a zombie.** A zombie (state `Z`) has already exited; only its entry in the process
  table remains. Its **parent** must collect it, so fix or end the parent.
- **Expecting `KILL` to work on a process in state `D`.** A process in uninterruptible I/O wait
  receives the signal only when the I/O returns.
- **Signalling another user's process without sudo.** bash answers
  `bash: kill: (4321) - Operation not permitted`.
- **Typing `kill -9 -1`.** A PID of `-1` means "every process I am allowed to signal", which for a
  normal user includes the session you are working in.

> **Try it** In the [playground](/playground), run `sleep 300 &`, then `jobs`. Run `kill -STOP %1`
> and `jobs` again (the job is now `Stopped`), then `kill -CONT %1` (`Running` again), and finally
> `kill %1`.

## Good to know

- A negative PID such as `kill -TERM -4321` signals the whole **process group** 4321, which is how
  you stop a pipeline and all its children.
- To signal processes by name, use [`pkill`](/commands/pkill); to see what you would hit first, use
  [`pgrep`](/commands/pgrep).
- When a process ends because of a signal, its exit status as seen by the shell is 128 plus the signal
  number: 143 for `TERM`, 137 for `KILL`.
