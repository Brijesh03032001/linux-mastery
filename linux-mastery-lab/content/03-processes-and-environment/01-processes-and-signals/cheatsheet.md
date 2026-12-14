# Cheat Sheet: Processes and Signals

![States](diagrams/process-states.png)

## Terms

| Term           | One line                                                                            |
| -------------- | ----------------------------------------------------------------------------------- |
| Program        | A file of code on disk                                                              |
| Process        | A running instance: own virtual memory, open files, environment, **PID**            |
| Thread         | A flow of execution inside a process; shares the process's memory                   |
| PID / PPID     | The process's ID / its parent's ID. PID 1 = systemd; kernel threads sit under PID 2 |
| Context switch | The kernel saves one thread's registers and loads another's                         |

## Life cycle

| Step              | What happens                                                       |
| ----------------- | ------------------------------------------------------------------ |
| `fork`            | Copy the caller. The child gets a new PID                          |
| `exec` (`execve`) | Replace the program. Same PID, new code                            |
| `exit`            | Process ends; memory freed; a zombie record (PID + status) remains |
| `wait`            | Parent collects the status ("reaps"); the record disappears        |

## States

| STAT      | Meaning                                                           |
| --------- | ----------------------------------------------------------------- |
| **R**     | Running or waiting for a CPU                                      |
| **S**     | Sleeping, waiting for an event (normal)                           |
| **D**     | Uninterruptible I/O wait. Even KILL waits. Counts in load average |
| **T** / t | Stopped (STOP, Ctrl+Z) / stopped by a debugger                    |
| **Z**     | Zombie: exited, not reaped. Fix or stop the **parent**            |
| **I**     | Idle kernel thread                                                |

Orphan = still running after its parent exited; adopted by PID 1 (or a subreaper). Normal.

## Signals

| Name | No. (Linux) | Meaning                         | Catchable |
| ---- | ----------- | ------------------------------- | --------- |
| HUP  | 1           | Terminal closed / reload config | Yes       |
| INT  | 2           | Ctrl+C                          | Yes       |
| QUIT | 3           | Ctrl+\\, quit + core dump       | Yes       |
| KILL | 9           | Kill now, no cleanup            | **No**    |
| SEGV | 11          | Invalid memory access           | Yes       |
| TERM | 15          | Please exit (default of `kill`) | Yes       |
| CONT | 18          | Resume                          | Yes       |
| STOP | 19          | Pause                           | **No**    |
| TSTP | 20          | Ctrl+Z                          | Yes       |

Use names, not numbers (numbers differ on other systems). Killed by signal N: `$?` = 128 + N (130 Ctrl+C, 137 KILL, 143 TERM).

## Stopping a process

1. `kill PID` (TERM), wait a few seconds.
2. Still there? `kill -KILL PID`.
3. Still there? STAT `D`: fix the I/O. STAT `Z`: fix the parent.

## Commands

| Command                                                                                       | Does                                                  |
| --------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| [`ps`](/commands/ps) `aux`, `ps -ef`                                                          | All processes (`-ef` shows PPID)                      |
| `ps -o pid,ppid,stat,etime,time,cmd -p PID`                                                   | Chosen fields for one process                         |
| [`top`](/commands/top), `htop`                                                                | Live view (`M` memory, `P` CPU, `q` quit)             |
| [`pgrep`](/commands/pgrep) `-a`, [`pkill`](/commands/pkill), `killall`                        | Find / signal by name                                 |
| `pstree -p`                                                                                   | Process tree with PIDs                                |
| [`kill`](/commands/kill) `-l`                                                                 | List signals                                          |
| `cmd &`, [`jobs`](/commands/jobs), [`fg`](/commands/fg), [`bg`](/commands/bg), Ctrl+Z, Ctrl+C | Job control                                           |
| [`nohup`](/commands/nohup), `disown`, `tmux`                                                  | Survive logout (SIGHUP)                               |
| [`nice`](/commands/nice) `-n 10 cmd`, [`renice`](/commands/renice) `-n 5 -p PID`              | Priority, -20 (high) to 19 (low); only root lowers it |
| `ls -l /proc/PID/fd`, `lsof -p PID`                                                           | Open files                                            |
| [`ss`](/commands/ss) `-tlnp`, `lsof -i :PORT`                                                 | Who owns a port                                       |

## ps fields

| Field             | Means                                                                       |
| ----------------- | --------------------------------------------------------------------------- |
| TIME              | CPU time used (not age)                                                     |
| ELAPSED (`etime`) | Wall-clock time since start                                                 |
| VSZ               | Virtual size, KiB                                                           |
| RSS               | In RAM now, KiB (shared pages counted in each process)                      |
| TTY `?`           | No terminal (daemon)                                                        |
| STAT flags        | `s` session leader, `+` foreground, `l` threads, `<` high, `N` low priority |

## File descriptors

| FD  | Name   | Redirect                                    |
| --- | ------ | ------------------------------------------- |
| 0   | stdin  | `< file`                                    |
| 1   | stdout | `> file`, `>> file`, `cmd1 \| cmd2`         |
| 2   | stderr | `2> file`, `> file 2>&1` (both to one file) |

A deleted file that is still open keeps its disk space until the process closes it.
