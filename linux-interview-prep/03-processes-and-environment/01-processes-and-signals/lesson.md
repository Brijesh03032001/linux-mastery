# Lesson 3.1: Processes and Signals

> **Syllabus topic (supports Q5, Q7, Q9).** Programs, processes, threads, PID and PPID. Scheduling, context switching, memory isolation. `fork`, `exec`, `wait`. `ps aux`, `ps -ef`, `top`, `pgrep`. CPU time versus elapsed time, RSS versus VSZ. Process states. Orphans and zombies. Signals (TERM, KILL, STOP, CONT). Foreground and background jobs. Nice values. File descriptors.
> **Priority:** Medium. **Reading time:** 30 minutes.

## What you will be able to do after this lesson

- Distinguish program, process and thread, and read `ps` output.
- Describe process states, and what zombies and orphans are.
- Explain `fork`, `exec` and `wait`, and signals (TERM vs KILL, STOP and CONT).
- Use jobs (`&`, `jobs`, `fg`, `bg`), `nice`, and explain file descriptors.

---

## 1. Start with a recipe and a cook

A **program** is a recipe in a book: it sits on a shelf doing nothing. A **process** is a cook **actually cooking** from that recipe, with their own bench, ingredients and a timer. Two cooks can follow the same recipe at once: two processes, one program. A **thread** is a helper working at the **same bench** as the cook, sharing the ingredients, doing a different step.

| Term | Meaning |
|---|---|
| **Program** | A file on disk (code) |
| **Process** | A running instance: its own **virtual memory**, open files, environment, **PID** |
| **Thread** | A flow of execution **inside** a process, sharing its memory. The kernel schedules threads |
| **PID** / **PPID** | Process ID, and the ID of its **parent** |

Processes are **isolated**: each has its own virtual address space (Lesson 2.1), so one cannot read another's memory. The kernel **schedules** them: it gives each CPU time in short slices, switching between them (a **context switch**: save one's state, load another's). Switching has a cost, which is part of why real-time kernels trade throughput (Lesson 2.4).

---

## 2. How processes are created: fork, exec, wait

(See Lesson 1.1 for the story.)
- **`fork`** (implemented by `clone`): copy the calling process. Parent and child continue from the same point, with different PIDs.
- **`exec`** (`execve`): the process **replaces its program** with another. Same PID, new code.
- **`wait`**: the parent waits for a child to end and collects its **exit status**.
- Every process has a parent, up to **PID 1** (systemd).

---

## 3. Seeing processes

| Command | Shows |
|---|---|
| `ps aux` | All processes, BSD style: user, PID, %CPU, %MEM, VSZ, RSS, state, start, TIME, command |
| `ps -ef` | All processes, System V style: UID, PID, **PPID**, start, command |
| `ps -p PID -o pid,ppid,stat,etime,time,rss,vsz,cmd` | Chosen fields for one process |
| `top` / `htop` | Live view, sorted by CPU. Press `M` to sort by memory |
| `pgrep name`, `pkill name` | Find / signal by name |
| `pstree` | Parent-child tree |

**Fields that cause confusion:**

| Field | Meaning |
|---|---|
| **TIME** | **CPU time** used. A shell open for hours may show 0:00.30, since it mostly waits |
| **ELAPSED** (`etime`) | Wall-clock time since the process started |
| **VSZ** | **Virtual** size: everything mapped |
| **RSS** | **Resident** set size: pages in RAM now (shared pages are counted in each process) |
| **STAT** | State letter (below), plus flags: `s` session leader, `+` foreground, `l` multi-threaded, `<` high priority, `N` low priority |
| **TTY** | Controlling terminal, `?` if none (a daemon) |

---

## 4. Process states

![Process states](diagrams/process-states.png)

| Letter | State | Notes |
|---|---|---|
| **R** | Running or runnable | On a CPU or waiting in the run queue |
| **S** | Sleeping (interruptible) | Waiting for an event. Most processes, most of the time |
| **D** | **Uninterruptible sleep** | Waiting on I/O (disk, NFS). **Cannot be interrupted, even by `SIGKILL`**, until the I/O returns. Many D processes means an I/O problem, and they inflate **load average** |
| **T** | Stopped | By `SIGSTOP` or Ctrl+Z, or being traced |
| **Z** | **Zombie** | Has exited, but the parent has not collected its status |
| **I** | Idle kernel thread | |

### Zombies and orphans

- **Zombie:** a finished process whose entry stays in the process table because the **parent has not called `wait`**. It uses no CPU or memory, only a table slot and a PID. You cannot kill a zombie, since it is already dead. **Fix the parent** (make it reap) or **terminate the parent**, after which the zombie is adopted and reaped.
- **Orphan:** a **running** process whose parent has exited. The kernel **re-parents** it to PID 1 (or a "subreaper"), which will reap it when it ends. Orphans are normal. Daemons are deliberately orphaned.

---

## 5. Signals

A **signal** is a small asynchronous message sent to a process. The process can handle it, ignore it, or take the default action.

| Signal | Number (Linux) | Meaning | Catchable? |
|---|---|---|---|
| `SIGHUP` | 1 | Terminal closed. Many daemons reload config | Yes |
| `SIGINT` | 2 | Interrupt (**Ctrl+C**) | Yes |
| `SIGQUIT` | 3 | Quit and core dump (Ctrl+\\) | Yes |
| `SIGKILL` | 9 | **Kill immediately** | **No** |
| `SIGSEGV` | 11 | Invalid memory access | Yes |
| `SIGTERM` | 15 | **Polite request to terminate** (the default of `kill`) | Yes |
| `SIGCONT` | 18 | Continue a stopped process | Yes |
| `SIGSTOP` | 19 | **Stop** the process | **No** |
| `SIGTSTP` | 20 | Stop from the terminal (**Ctrl+Z**) | Yes |

Numbers can differ on other systems (for example macOS), so use **names**: `kill -TERM`, `kill -KILL`.

**`SIGTERM` vs `SIGKILL`:** TERM lets the program **clean up** (flush files, close connections, remove temp files). KILL **cannot be caught**: the kernel removes the process at once with no cleanup, which can leave lock files or corrupted data. **Always try TERM first**, wait, and use KILL as a last resort. KILL does not work on D-state processes until I/O returns.

Commands: `kill PID` (TERM), `kill -9 PID`, `kill -STOP PID`, `kill -CONT PID`, `pkill name`, `killall name`, `kill -l` (list).

---

## 6. Jobs, the terminal and surviving logout

| Action | How |
|---|---|
| Run in the **background** | `command &` |
| List the shell's jobs | `jobs` |
| Bring a job to the **foreground** | `fg %1` |
| Resume a stopped job in the **background** | `bg %1` |
| **Stop** the foreground job | Ctrl+Z (sends `SIGTSTP`) |
| **Interrupt** the foreground job | Ctrl+C (sends `SIGINT`) |

When you **close the terminal**, the shell sends `SIGHUP` to its jobs, and they normally die. To survive:
- `nohup command &` (ignores SIGHUP, output to `nohup.out`),
- `disown` a job in Bash,
- run it inside **`tmux` or `screen`**, or
- better for services, make it a **systemd service**.

---

## 7. Priority: nice

**Nice values** run from **-20 (highest priority) to +19 (lowest)**, default 0. A higher nice value means the process is "nicer" to others. `nice -n 10 command` starts lower priority. `renice -n 5 -p PID` changes a running one. Only root can lower a nice value (raise priority). It is a **preference**: it affects how the scheduler shares CPU, not a guarantee. (Real-time policies, Lesson 2.4, are different.)

---

## 8. File descriptors

A **file descriptor** is a small integer a process uses to refer to an open file, socket or pipe.

| FD | Name | Default |
|---|---|---|
| 0 | stdin | Keyboard or input |
| 1 | stdout | Screen or output |
| 2 | stderr | Screen (errors) |

Programs read from FD 0 and write to FD 1 and 2 without knowing what is behind them, which is why **redirection and pipes** work: the shell connects the FDs before starting the program. `cmd > out.txt 2> err.txt`, `cmd > all.txt 2>&1`, `cmd1 | cmd2`. See your own with `ls -l /proc/$$/fd`. **Open files and deleted files:** a process holding a file open keeps its data alive even after `rm`, which is the "disk full but I deleted it" mystery (Lesson 4.4).

---

## 9. Tell it like this (about 60 seconds)

> "A program is a file, a process is a running instance with its own virtual memory and a PID, and threads share a process's memory. A shell starts a process with fork and exec, and the parent waits. A process is mostly sleeping, in state S. D means uninterruptible I/O wait, which can't be killed and inflates load. A zombie is a finished process whose parent hasn't reaped it, so I fix the parent. A signal is a message: SIGTERM asks politely and can be handled, SIGKILL can't be caught, so I use TERM first. I can background jobs with `&`, and keep them alive after logout with nohup, tmux or, better, a systemd service."

---

## 10. Self-test

<details><summary>1. Program vs process vs thread?</summary>A program is a file. A process is a running instance with its own memory. A thread is an execution flow inside a process sharing its memory.</details>
<details><summary>2. What is a zombie, and how do you remove it?</summary>A finished process whose parent has not reaped it. You cannot kill it. Fix or end the parent.</details>
<details><summary>3. TERM vs KILL?</summary>TERM can be caught, allowing cleanup. KILL cannot be caught and ends the process at once. Try TERM first.</details>
<details><summary>4. What does state D mean, and why is it a problem?</summary>Uninterruptible I/O wait. It cannot be killed until I/O completes, and it counts toward load average.</details>
<details><summary>5. CPU time vs elapsed time?</summary>CPU time is the processor time used. Elapsed is wall-clock time since start.</details>
<details><summary>6. VSZ vs RSS?</summary>Virtual size mapped vs the part resident in RAM.</details>
<details><summary>7. What happens to jobs when you close the terminal?</summary>They get SIGHUP and usually die. Use nohup, disown, tmux or a systemd service.</details>
<details><summary>8. What are file descriptors 0, 1, 2?</summary>stdin, stdout, stderr.</details>

## 11. Summary

A process is a running instance of a program with its own virtual memory and a PID, created by fork and exec and reaped by wait. States include R, S, D (uninterruptible), T and Z (zombie). Signals notify processes: TERM is catchable, KILL and STOP are not. Jobs can be backgrounded and survive logout with nohup or tmux. Nice values set CPU preference. File descriptors 0, 1 and 2 enable redirection and pipes.
