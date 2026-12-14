---
name: ps
category: Processes and jobs
summary: Show a snapshot of the processes running at the moment you press Enter.
synopsis: ps [options]
package: procps
level: beginner
related: top, pgrep, pkill, kill, jobs, nice
lessons: processes-and-environment/processes-and-signals, memory-and-cpu/monitoring-cpu-and-memory
tags: processes, pid, ppid, rss, monitoring
---

## In one sentence

`ps` ("process status") prints one **snapshot** of the processes on the machine: who owns each one,
its **PID**, how much CPU and memory it has used, its state, and the command that started it.

## How to think about it

A **process** is a running instance of a program. The kernel gives each one a number, the **PID**
(process ID), and remembers which process started it, the **PPID** (parent PID). `ps` reads that
information from `/proc` and prints it once, then exits.

| Tool  | What you get                                         | Use it when                                       |
| ----- | ---------------------------------------------------- | ------------------------------------------------- |
| `ps`  | A **photograph**: one moment, printed as text        | You want to search, filter, sort or save the list |
| `top` | A **live video**: the list redrawn every few seconds | You want to watch what is busy right now          |

`ps` accepts two option styles, for historical reasons, and both are everyday Linux:

| Style         | Example  | Origin                                                            |
| ------------- | -------- | ----------------------------------------------------------------- |
| BSD (no dash) | `ps aux` | All processes, user-oriented columns (%CPU, %MEM, VSZ, RSS, STAT) |
| UNIX (dash)   | `ps -ef` | All processes, full format with the **PPID** column               |

With no options at all, `ps` shows only the processes attached to your current terminal, which
surprises everyone the first time.

> **Key idea** `ps` is a snapshot. Run it twice and you can get two different answers, because
> processes start and end all the time.

## Options you will actually use

| Option       | What it does                                                              |
| ------------ | ------------------------------------------------------------------------- |
| `aux`        | Every process, with user, %CPU, %MEM, VSZ, RSS, state and start time      |
| `-ef`        | Every process in full format, including the parent PID (PPID)             |
| `-p PID`     | Only the process(es) with these PIDs (comma separated)                    |
| `-u USER`    | Only processes run by this user                                           |
| `-C NAME`    | Only processes whose command name is exactly `NAME`                       |
| `-o COLUMNS` | Choose your own columns, for example `-o pid,ppid,stat,etime,cmd`         |
| `--sort=KEY` | Sort the output; a leading `-` sorts in descending order (`--sort=-%mem`) |
| `--forest`   | Draw parent and child processes as a tree                                 |

## Examples

### See the processes in your own terminal

```bash
$ ps
    PID TTY          TIME CMD
   2210 pts/0    00:00:00 bash
   2245 pts/0    00:00:00 ps
```

Only two processes: your shell and `ps` itself. The PIDs will differ on your machine.

### List every process on the system

```bash
$ ps aux
USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND
root           1  0.0  0.1 167744 11800 ?        Ss   09:12   0:02 /sbin/init
ana         2210  0.0  0.0  10052  5120 pts/0    Ss   10:31   0:00 -bash
```

The list is long; only the header and two lines are shown, and your values will differ. A `?` under
TTY means the process has no terminal, which is normal for a background service (a _daemon_).

### Find out who started a process

```bash
$ ps -ef | head -3
UID          PID    PPID  C STIME TTY          TIME CMD
root           1       0  0 09:12 ?        00:00:02 /sbin/init
root           2       0  0 09:12 ?        00:00:00 [kthreadd]
```

The **PPID** column names the parent, and names in square brackets are kernel threads. Your values
will differ.

### Show chosen details for one process

```bash
$ ps -p 2210 -o pid,ppid,stat,etime,time,rss,cmd
```

`etime` is the wall-clock time since the process started, `time` is the CPU time it has actually
used, and `rss` is the memory it holds in RAM, in KiB.

### Find the biggest memory users

```bash
$ ps aux --sort=-%mem | head -5
```

The header plus the four processes using the largest share of RAM.

### Look for a process by name

```bash
$ ps -C sshd -o pid,user,cmd
```

`-C` matches the exact command name. For a quick "is it running?" check, [`pgrep`](/commands/pgrep)
is shorter.

## Common mistakes

- **`ps aux | grep nginx` "finds" a process that is not running.** The `grep nginx` command itself
  appears in the list. Use `pgrep -a nginx`, or the trick `ps aux | grep '[n]ginx'`.
- **Reading %CPU as "CPU use right now".** In `ps` it is the CPU time used divided by the time the
  process has existed, an average over its whole life. For current use, watch `top`.
- **Adding up RSS to get total memory use.** Shared libraries are counted in every process that uses
  them, so the sum is larger than the real figure. Use `free -h` for the system total.
- **Confusing VSZ with memory in use.** VSZ is everything the process has _mapped_, much of which may
  never be touched. RSS is what is in RAM now.
- **Expecting plain `ps` to show everything.** Without options it shows only your terminal's
  processes. Add `aux` or `-ef`.

> **Try it** In the [playground](/playground), run `sleep 300 &` and note the PID that bash prints.
> Then run `ps -p PID -o pid,ppid,stat,cmd` with that number, and `echo $$`. The PPID of `sleep`
> should equal the PID of your shell, because your shell started it.

## Good to know

- The STAT column starts with a state letter: `R` running, `S` sleeping, `D` waiting on I/O and not
  interruptible, `T` stopped, `Z` zombie. Extra flags follow, such as `s` (session leader), `+`
  (in the foreground) and `N` (low priority, a positive nice value).
- `ps -eLf` adds one line per **thread**, with the thread ID in the `LWP` column.
- `ps -o` accepts a header rename: `ps -o pid,comm=NAME` prints the command column under the title
  `NAME`.
