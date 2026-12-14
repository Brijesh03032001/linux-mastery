# Lesson 3.1: Processes and Signals

> **Syllabus topic (supports Q5, Q7, Q9).** Programs, processes, threads, PID and PPID. Scheduling, context switching, memory isolation. `fork`, `exec`, `wait`. `ps aux`, `ps -ef`, `top`, `pgrep`. CPU time versus elapsed time, RSS versus VSZ. Process states. Orphans and zombies. Signals (TERM, KILL, STOP, CONT). Foreground and background jobs. Nice values. File descriptors.
> **Priority:** Medium. **Reading time:** 35 minutes.

## What you will be able to do after this lesson

- Distinguish program, process and thread, and read `ps` output.
- Describe process states, and what zombies and orphans are.
- Explain `fork`, `exec` and `wait`, and signals (TERM vs KILL, STOP and CONT).
- Stop a misbehaving process safely: TERM first, KILL only as a last resort.
- Use jobs (`&`, `jobs`, `fg`, `bg`), `nice`, and explain file descriptors.

---

## 1. Start with a recipe and a cook

Almost every practical Linux task touches processes: finding what is slowing a server down, stopping a program that hangs, running a script in the background. So start with what a process is.

A **program** is a recipe in a book: it sits on the shelf and does nothing. A **process** is a cook actually cooking from that recipe, with their own bench, ingredients and timer. Two cooks can follow the same recipe at once: two processes, one program. A **thread** is a helper working at the same bench as the cook, sharing the ingredients and doing a different step.

The analogy breaks in one important place. A real cook decides when to work and when to rest. A process does not: the **kernel** decides which process gets the CPU, and for how long.

| Term        | Meaning                                                                                                                                                         |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Program** | A file on disk that holds code, such as `/usr/bin/ls`                                                                                                           |
| **Process** | A running instance of a program. It has its own **virtual memory** (Lesson 2.1), its own open files, its own environment (Lesson 3.2) and a number, its **PID** |
| **Thread**  | A flow of execution **inside** a process. The threads of one process share its memory. The kernel schedules threads, not whole processes                        |
| **PID**     | Process ID: the number the kernel uses to name a process                                                                                                        |
| **PPID**    | Parent process ID: the PID of the process that created this one                                                                                                 |

You can see this on any Linux machine. `$$` is a special shell variable that holds the PID of your shell:

```bash
$ echo $$
2817
$ ps -o pid,ppid,stat,cmd -p $$
    PID    PPID STAT CMD
   2817    2790 Ss   -bash
```

Your numbers will differ. Your shell is process 2817, and its parent, 2790, is whatever started it: for an SSH login, the `sshd` process that serves your connection. A `-` in front of the name, as in `-bash`, marks a login shell (Lesson 3.2).

**Isolation.** Each process has its own virtual address space, so one process cannot read or overwrite another's memory by accident. Processes share memory only on purpose, for example through a shared memory segment, or when a debugger with permission attaches.

**Scheduling.** A machine runs hundreds of processes but has only a few CPUs. The kernel's **scheduler** gives each runnable thread a short slice of CPU time, then switches to another. Each switch is a **context switch**: the kernel saves the registers of the thread that was running and loads those of the next one. Switches happen so often that everything seems to run at once. Each one costs a little time, which is one reason a real-time kernel, which switches more eagerly to meet deadlines, gives up some throughput (Lesson 2.4).

> **Key idea** A program is a file. A process is that file running, with its own memory and a PID. The kernel, not the process, decides when it runs.

---

## 2. How processes are created: fork, exec, wait

The shell has a problem to solve. It must start your program, **and** still be there afterwards to print the next prompt. Linux solves it in two moves: copy, then replace. ([Lesson 1.1](../../01-linux-foundations/01-kernel-vs-shell/lesson.md) tells the same story from the shell's side.)

- **`fork`** makes a copy of the calling process (the C library implements it with the `clone` system call). The copy, called the **child**, gets a new PID. Parent and child continue from the same point in the code. `fork` returns 0 in the child and the child's PID in the parent, which is how each one knows which it is.
- **`exec`** (the system call `execve`) replaces the program a process is running with another one. The PID stays the same, and open files stay open (unless the program marked them "close on exec"). The code is what changes.
- **`wait`** makes the parent sleep until a child ends, then hands it the child's **exit status**: a number from 0 to 255, where 0 means success.

Here is what happens when you type `ls` in Bash, step by step:

1. Bash calls `fork`. Now there are two Bash processes: the parent (your shell) and a child with a new PID.
2. The child sets up anything you asked for, such as a redirection like `> out.txt`, then calls `execve` on `/usr/bin/ls`. The child stops being Bash and becomes `ls`, keeping its PID.
3. Meanwhile the parent calls `wait` and sleeps.
4. `ls` prints its output and exits with a status.
5. The kernel wakes the parent and hands it the status. Bash stores it in `$?` and prints the next prompt.

```mermaid title="What happens when you type ls"
sequenceDiagram
  participant S as Bash (parent)
  participant K as Kernel
  participant C as Child
  S->>K: fork
  K-->>C: copy of Bash, new PID
  S->>K: wait
  C->>K: execve /usr/bin/ls
  Note over C: same PID, now runs ls
  C->>K: exit with status 0
  K-->>S: child ended, status 0
  Note over S: $? is 0, next prompt
```

Because every process is created by another, all processes form one family tree. At the top is **PID 1**, started by the kernel at boot. On Ubuntu that is **systemd** (Lesson 1.2), which `ps` often lists as `/sbin/init`, a link to systemd. Kernel threads hang under PID 2, `kthreadd`. Both PID 1 and PID 2 show a PPID of 0, because no process created them: the kernel did.

> **Try it** In the [playground](/playground), run `echo $$`, then `ps -o pid,ppid,stat,cmd -p $$` to see your shell's PID and its parent. Then run `ps -ef | head -3` and find PID 1 and PID 2, each with PPID 0.

---

## 3. Seeing processes

| Command                                             | Shows                                                                                  |
| --------------------------------------------------- | -------------------------------------------------------------------------------------- |
| [`ps`](/commands/ps) `aux`                          | All processes, BSD style: user, PID, %CPU, %MEM, VSZ, RSS, state, start, TIME, command |
| `ps -ef`                                            | All processes, System V style: UID, PID, **PPID**, start time, TIME, command           |
| `ps -p PID -o pid,ppid,stat,etime,time,rss,vsz,cmd` | Only the fields you choose, for one process                                            |
| [`top`](/commands/top) / `htop`                     | A live view, sorted by CPU. Press `M` to sort by memory, `P` for CPU, `q` to quit      |
| [`pgrep`](/commands/pgrep) `-a name`                | PIDs and command lines of processes whose name matches                                 |
| [`pkill`](/commands/pkill) `name`                   | Send a signal (TERM by default) to processes by name                                   |
| `pstree -p`                                         | The parent-child tree, with PIDs                                                       |

The two `ps` styles exist for historical reasons: BSD Unix and System V Unix each had their own `ps`, and Linux accepts both. A line of `ps aux` looks like this (every number differs per machine):

```text
USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND
root           1  0.0  0.1 167784 13096 ?        Ss   08:13   0:03 /sbin/init
```

**The fields that cause confusion:**

| Field                 | Meaning                                                                                                                                                                                      |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **TIME**              | **CPU time**: how long the CPU has actually worked for this process. A shell open all day usually shows `0:00`, because it spends its time waiting for you to type                           |
| **ELAPSED** (`etime`) | Wall-clock time since the process started                                                                                                                                                    |
| **VSZ**               | **Virtual** size in KiB: everything mapped into the process's address space, used or not                                                                                                     |
| **RSS**               | **Resident** set size in KiB: the part that is in RAM right now. Shared pages, such as shared libraries, are counted in every process that uses them, so adding up RSS overstates memory use |
| **STAT**              | The state letter (section 4), plus flags: `s` session leader, `+` in the foreground, `l` multi-threaded, `<` high priority, `N` low priority                                                 |
| **TTY**               | The controlling terminal, or `?` if there is none (typical for a daemon)                                                                                                                     |

> **Common mistake** Reading `TIME` as "how long the process has been running". It is CPU time. A web server up for three weeks may show a few minutes of TIME. For age, ask for `etime`: `ps -o etime,time,cmd -p PID`.

---

## 4. Process states

A process spends most of its life waiting: for a key press, a network packet, a disk read. The STAT column tells you what it is doing at this moment.

![Process states](diagrams/process-states.png)

| Letter | State                     | Notes                                                                                                                                                                                                                    |
| ------ | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **R**  | Running or runnable       | On a CPU, or waiting in the run queue for one                                                                                                                                                                            |
| **S**  | Sleeping (interruptible)  | Waiting for an event. Most processes, most of the time. A signal wakes it                                                                                                                                                |
| **D**  | **Uninterruptible sleep** | Waiting on I/O inside the kernel (a disk, an NFS server). Signals, **even `SIGKILL`**, wait until the I/O returns. Many D processes point to an I/O problem, and they inflate the **load average**, which counts R and D |
| **T**  | Stopped                   | Paused by `SIGSTOP` or Ctrl+Z. A lowercase `t` means stopped by a debugger                                                                                                                                               |
| **Z**  | **Zombie**                | Has exited, but its parent has not yet collected its exit status                                                                                                                                                         |
| **I**  | Idle kernel thread        | A kernel thread with nothing to do. Not counted in the load average                                                                                                                                                      |

> **Key idea** `S` is normal. `D` is the state to worry about when you see many of them: something underneath, usually storage, is not answering.

### Zombies and orphans

Why do zombies exist at all? When a process exits, the kernel frees its memory and closes its files at once. But it keeps one tiny record, the PID and the exit status, because the parent may still ask "how did my child end?". That leftover record is a **zombie**. When the parent calls `wait`, it collects the status (this is called **reaping**), and the record disappears.

- **Zombie:** a finished process whose parent has not called `wait` yet. It uses no CPU and no memory beyond that small record, but it does hold a PID. A few zombies for a moment are normal. Hundreds that never go away mean the parent has a bug. You cannot kill a zombie, because it is already dead. **Fix the parent** so that it reaps, or **stop the parent**: the zombie is then adopted by PID 1, which reaps it at once.
- **Orphan:** a process that is still **running** after its parent exited. The kernel **re-parents** it to PID 1, or to a **subreaper** (a process that has asked to adopt orphans below it, such as `systemd --user`). The adopter reaps it when it ends. Orphans are normal, and classic daemons orphan themselves on purpose.

```mermaid title="How a finished process disappears"
flowchart TD
  A["Child calls exit"] --> B["Zombie: only PID and status remain"]
  B --> C{"Parent still alive?"}
  C -- "yes" --> D{"Parent calls wait?"}
  D -- "yes" --> E["Reaped: record removed"]
  D -- "never (a bug)" --> F["Stays a zombie"]
  F -- "fix or stop the parent" --> G["Adopted by PID 1"]
  C -- "no" --> G
  G --> E
```

To find zombies and their parents on a real Linux machine, list every process with its state and PPID, and keep the lines whose state starts with `Z`. Zombies also show `<defunct>` after their name.

```bash
$ ps -eo pid,ppid,stat,cmd | awk '$3 ~ /^Z/'
```

The PPID column tells you which parent to fix.

> **Common mistake** Running `kill -9` on a zombie and expecting it to vanish. Nothing happens, because there is no running process left to receive the signal. Look at the PPID and deal with the parent.

---

## 5. Signals

Sometimes you need to tell a running process something from outside: "please stop", "pause", "reload your configuration". A **signal** is that message. It is a small numbered notification that the kernel delivers to a process, and it carries no data beyond its number.

When a signal arrives, the process does one of three things:

1. **Takes the default action.** For most signals, that means terminate. For a few, it means stop, continue, or ignore.
2. **Catches it.** The program runs its own handler function, for example to save its work and then exit.
3. **Ignores it.**

Two signals can be neither caught nor ignored: **`SIGKILL`** and **`SIGSTOP`**. The kernel carries them out itself, so the program never gets a say.

| Signal    | Number (Linux) | Meaning                                                                              | Catchable? |
| --------- | -------------- | ------------------------------------------------------------------------------------ | ---------- |
| `SIGHUP`  | 1              | "Hang up": the terminal closed. Many daemons treat it as "reload your configuration" | Yes        |
| `SIGINT`  | 2              | Interrupt (**Ctrl+C**)                                                               | Yes        |
| `SIGQUIT` | 3              | Quit and write a core dump (**Ctrl+\\**)                                             | Yes        |
| `SIGKILL` | 9              | **Kill immediately**                                                                 | **No**     |
| `SIGSEGV` | 11             | Invalid memory access (segmentation fault)                                           | Yes        |
| `SIGTERM` | 15             | **Polite request to terminate** (what `kill` sends by default)                       | Yes        |
| `SIGCONT` | 18             | Continue a stopped process                                                           | Yes        |
| `SIGSTOP` | 19             | **Stop** (pause) the process                                                         | **No**     |
| `SIGTSTP` | 20             | Stop from the terminal (**Ctrl+Z**)                                                  | Yes        |

The numbers are those of Linux on x86 and Arm. Other systems, such as macOS, number some signals differently, so write **names** in commands and scripts: `kill -TERM`, `kill -KILL`.

### TERM versus KILL

**`SIGTERM`** asks the program to finish. A well-written program catches it, **cleans up** (flushes data to disk, closes connections, removes temporary and lock files) and exits. **`SIGKILL`** cannot be caught: the kernel removes the process at once, with no cleanup. That can leave lock files behind, half-written files, or a database that must recover on its next start.

So stop a process in this order:

1. `kill PID` sends TERM.
2. Wait a few seconds, then check: `ps -p PID` prints only its header line once the process is gone.
3. If it is still there, `kill -KILL PID` (the same as `kill -9 PID`).
4. If even KILL has no effect, look at the state. In **D** the process is stuck inside the kernel waiting for I/O, and the signal waits too: investigate the disk or the NFS server. In **Z** it is already dead: look at the parent.

```mermaid title="Stopping a process safely"
flowchart LR
  A["kill PID (TERM)"] --> B{"Gone after a few seconds?"}
  B -- "yes" --> OK["Done, it cleaned up"]
  B -- "no" --> C["kill -KILL PID"]
  C --> D{"Gone?"}
  D -- "yes" --> OK2["Done, no cleanup"]
  D -- "no" --> E["Check STAT: D means I/O, Z means fix the parent"]
```

**Commands:** [`kill`](/commands/kill) `PID` (TERM), `kill -KILL PID`, `kill -STOP PID`, `kill -CONT PID`, [`pkill`](/commands/pkill) `name`, `killall name`, `kill -l` (list every signal).

> **Note** When a process is killed by a signal, the shell reports its exit status as 128 plus the signal number. That is why `$?` shows 130 after Ctrl+C (2), 143 after TERM (15) and 137 after KILL (9).

> **Try it** In the [playground](/playground), start a background process with `sleep 300 &`. Run `jobs`, then `kill -STOP %1` and `jobs` again: it is now Stopped. Resume it with `kill -CONT %1`, then end it politely with `kill %1`. Finish with `kill -l` to see every signal name. For a guided version, try the [runaway process lab](/labs/runaway-process).

---

## 6. Jobs, the terminal and surviving logout

A **job** is a command line you started from your current shell. It may be one process or a pipeline of several. The **foreground** job owns the terminal: it receives your key presses, and the shell waits for it to finish. **Background** jobs run while you keep typing. Jobs are numbered per shell, and `%1` means "job 1 of this shell", while a PID is unique across the whole system.

| Action                                     | How                       |
| ------------------------------------------ | ------------------------- |
| Run in the **background**                  | `command &`               |
| List this shell's jobs                     | [`jobs`](/commands/jobs)  |
| Bring a job to the **foreground**          | [`fg`](/commands/fg) `%1` |
| Resume a stopped job in the **background** | [`bg`](/commands/bg) `%1` |
| **Stop** (pause) the foreground job        | Ctrl+Z (sends `SIGTSTP`)  |
| **Interrupt** the foreground job           | Ctrl+C (sends `SIGINT`)   |

A typical session on a real Linux machine (the PID will differ):

```bash
$ sleep 300 &
[1] 4123
$ fg %1
sleep 300
^Z
[1]+  Stopped                 sleep 300
$ bg %1
[1]+ sleep 300 &
$ kill %1
```

`[1] 4123` means job 1, PID 4123. After Ctrl+Z the job is paused. `bg` lets it carry on in the background.

**Closing the terminal.** "Hang up" dates from terminals connected by phone line. Today, when you close the terminal window or your SSH connection drops, the kernel sends `SIGHUP` to your shell, and Bash passes `SIGHUP` on to every job it started. The default action of `SIGHUP` is to terminate, so those jobs die. To keep work running after you leave:

- `nohup command &` starts the command with `SIGHUP` ignored. If its output was going to the terminal, it goes to the file `nohup.out` instead.
- `disown` (a Bash builtin) removes a job from the shell's list, so Bash will not pass `SIGHUP` on to it.
- `tmux` or `screen` keep a terminal session alive on the server, which you can detach from and re-attach to later.
- For anything long-lived, such as a service, run it as a **systemd service** (Lesson 6.1), which does not depend on any login at all.

---

## 7. Priority: nice

Some work is urgent, such as a web server answering users. Some can wait, such as compressing last night's backup. The **nice value** lets you say "this one can wait".

Nice values run from **-20 (highest priority) to +19 (lowest)**, and the default is 0. A higher number means the process is "nicer" to the others: it accepts a smaller share of the CPU when processes compete.

- `nice -n 10 command` starts a command at nice 10.
- `renice -n 5 -p PID` changes the nice value of a process that is already running ([`nice`](/commands/nice), [`renice`](/commands/renice)).
- An ordinary user may only make a process nicer. Only root can lower a nice value, which raises priority.
- The `NI` column of `top`, or `ps -o pid,ni,cmd`, shows the current value.

Nice is a **preference**, not a guarantee. It matters only when processes compete for the CPU: on an idle machine a process at nice 19 still gets all the CPU it wants. Real-time scheduling policies (Lesson 2.4) are a different, stricter mechanism.

---

## 8. File descriptors

A program needs a way to say "the file I opened earlier" without repeating its name each time. When a process opens a file, socket or pipe, the kernel hands back a small integer, a **file descriptor** (FD). The process then reads and writes through that number.

Every process starts with three, already open:

| FD  | Name                     | Default                        |
| --- | ------------------------ | ------------------------------ |
| 0   | stdin (standard input)   | The keyboard                   |
| 1   | stdout (standard output) | The screen                     |
| 2   | stderr (standard error)  | The screen, for error messages |

On a real Linux machine you can list your shell's descriptors. Each is a link to what it points at (names, dates and terminal numbers differ):

```bash
$ ls -l /proc/$$/fd
total 0
lrwx------ 1 asha asha 64 Dec 14 09:00 0 -> /dev/pts/0
lrwx------ 1 asha asha 64 Dec 14 09:00 1 -> /dev/pts/0
lrwx------ 1 asha asha 64 Dec 14 09:00 2 -> /dev/pts/0
lrwx------ 1 asha asha 64 Dec 14 09:00 255 -> /dev/pts/0
```

All three standard descriptors point at your terminal, `/dev/pts/0`. (Bash keeps descriptor 255 for its own use.)

Programs read from FD 0 and write to FDs 1 and 2 without knowing what is behind them. That is why **redirection and pipes** work: in step 2 of section 2, between `fork` and `exec`, the shell points those descriptors somewhere else.

- `cmd > out.txt 2> err.txt` sends output to one file and errors to another.
- `cmd > all.txt 2>&1` sends both to the same file.
- `cmd1 | cmd2` connects FD 1 of `cmd1` to FD 0 of `cmd2`.

To see the files any process holds open, use `ls -l /proc/PID/fd` or `lsof -p PID`.

**Deleted but still open.** A file's data stays on disk as long as any process holds it open, even after `rm` removes its name. That explains the classic mystery "the disk is full, but I deleted the big log file" ([Lesson 4.4](../../04-files-permissions-storage/04-storage-and-filesystems/lesson.md)).

---

## 9. Tell it like this (about 60 seconds)

> "A program is a file, a process is a running instance with its own virtual memory and a PID, and threads share a process's memory. A shell starts a process with fork and exec, and the parent waits. A process is mostly sleeping, in state S. D means uninterruptible I/O wait, which can't be killed and inflates load. A zombie is a finished process whose parent hasn't reaped it, so I fix the parent. A signal is a message: SIGTERM asks politely and can be handled, SIGKILL can't be caught, so I use TERM first. I can background jobs with `&`, and keep them alive after logout with nohup, tmux or, better, a systemd service."

---

## 10. Self-test

<details>
<summary>1. Program vs process vs thread?</summary>

A program is a file on disk. A process is a running instance of it, with its own virtual memory, open files and PID. A thread is a flow of execution inside a process; the threads of one process share its memory.
</details>

<details>
<summary>2. What is a zombie, and how do you remove it?</summary>

A process that has exited but whose parent has not yet collected its exit status with `wait`. You cannot kill it, because it is already dead. Fix the parent so that it reaps its children, or stop the parent: PID 1 then adopts the zombie and reaps it.
</details>

<details>
<summary>3. TERM vs KILL?</summary>

TERM can be caught, so the program can clean up before exiting. KILL cannot be caught or ignored: the kernel ends the process at once, with no cleanup. Send TERM first, and KILL only if TERM fails.
</details>

<details>
<summary>4. What does state D mean, and why is it a problem?</summary>

Uninterruptible sleep: the process is waiting for I/O inside the kernel. Even KILL waits until the I/O completes, and D processes count toward the load average. Many of them point to a storage or NFS problem.
</details>

<details>
<summary>5. CPU time vs elapsed time?</summary>

CPU time (`TIME`) is how long the CPU actually worked for the process. Elapsed time (`etime`) is wall-clock time since it started. A process that mostly waits has a small CPU time and a large elapsed time.
</details>

<details>
<summary>6. VSZ vs RSS?</summary>

VSZ is the virtual size: everything mapped into the address space. RSS is the resident part, the pages in RAM right now. Shared pages are counted in every process that uses them.
</details>

<details>
<summary>7. What happens to jobs when you close the terminal?</summary>

The shell receives SIGHUP and passes it on to its jobs, which usually terminate. To keep them running, use `nohup`, `disown`, `tmux` or `screen`, or, for long-lived work, a systemd service.
</details>

<details>
<summary>8. What are file descriptors 0, 1, 2?</summary>

stdin, stdout and stderr. The shell can point them at files or pipes before it starts a program, which is how redirection and pipes work.
</details>

<details>
<summary>9\. You ran <code>kill 4123</code> and the process is still there ten seconds later. What do you do next?</summary>

Check its state with `ps -o pid,stat,cmd -p 4123`. If it is still running, it may be ignoring or slowly handling TERM, so send `kill -KILL 4123`. If it shows `D`, it is waiting on I/O and even KILL must wait: look at the storage. If it shows `Z`, it is already dead: look at its parent.
</details>

<details>
<summary>10\. Why does the shell call <code>fork</code> before <code>exec</code>, instead of calling <code>exec</code> on its own?</summary>

`exec` replaces the program of the process that calls it. If the shell called `exec` directly, it would turn into `ls` and be gone when `ls` finished. Forking first means a child becomes `ls` while the parent shell survives, waits, and prints the next prompt.
</details>

<details>
<summary>11\. A server is slow and <code>ps</code> shows a process with TIME <code>0:01</code> but ELAPSED of 3 days. Is this process the one using the CPU?</summary>

Almost certainly not. In three days it has used about one second of CPU, so it spends nearly all its time sleeping. Look for processes with a high `%CPU` or a fast-growing TIME instead, for example with `top`.
</details>

## 11. Summary

A process is a running instance of a program, with its own virtual memory and a PID. The shell creates one with `fork` (copy) and `exec` (replace), and collects its exit status with `wait`. Processes are mostly sleeping (S); D means uninterruptible I/O wait, T stopped, and Z a zombie whose parent has not reaped it. Signals are short messages to a process: TERM can be caught and allows cleanup, while KILL and STOP cannot be caught, so you send TERM first. Jobs can run in the background with `&` and survive logout with `nohup`, `tmux` or a systemd service. Nice values set a CPU preference, and file descriptors 0, 1 and 2 are what make redirection and pipes work.
