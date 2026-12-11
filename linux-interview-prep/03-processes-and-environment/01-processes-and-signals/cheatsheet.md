# Cheat Sheet: Processes and Signals

![States](diagrams/process-states.png)

## Terms
Program (file) · process (running instance, own memory, PID) · thread (inside a process, shared memory) · PPID (parent). Creation: **fork** (copy), **exec** (replace program), **wait** (reap).

## States
**R** running/runnable · **S** sleeping · **D** uninterruptible I/O (unkillable, raises load) · **T** stopped · **Z** zombie (fix the parent) · orphan = adopted by PID 1.

## Signals

| Name | No. (Linux) | Meaning | Catchable |
|---|---|---|---|
| HUP | 1 | Terminal closed / reload | Yes |
| INT | 2 | Ctrl+C | Yes |
| QUIT | 3 | Quit + core | Yes |
| KILL | 9 | Kill now | **No** |
| TERM | 15 | Please exit (default) | Yes |
| CONT | 18 | Resume | Yes |
| STOP | 19 | Pause | **No** |
| TSTP | 20 | Ctrl+Z | Yes |

TERM first, KILL last. Use names (numbers differ by OS).

## Commands

| Command | Does |
|---|---|
| `ps aux`, `ps -ef` | All processes (`-ef` shows PPID) |
| `top`, `htop` | Live |
| `pgrep`, `pkill`, `killall` | By name |
| `pstree` | Tree |
| `kill -l` | List signals |
| `cmd &`, `jobs`, `fg`, `bg`, Ctrl+Z, Ctrl+C | Job control |
| `nohup`, `disown`, `tmux` | Survive logout |
| `nice -n 10 cmd`, `renice -n 5 -p PID` | Priority (-20..19) |
| `ls -l /proc/PID/fd`, `lsof -p PID` | Open files |
| `ss -tlnp`, `lsof -i :PORT` | Who owns a port |

## ps fields
TIME = CPU time. ELAPSED = wall clock. VSZ = virtual. RSS = resident. TTY `?` = no terminal.

## File descriptors
0 stdin · 1 stdout · 2 stderr. `> f`, `2> f`, `> f 2>&1`, `|`. Deleted-but-open file keeps space until closed.
