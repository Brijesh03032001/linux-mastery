---
name: top
category: Processes and jobs
summary: Watch processes, CPU and memory use live, refreshed every few seconds.
synopsis: top [options]
package: procps
level: beginner
related: ps, uptime, free, vmstat, kill, renice
lessons: memory-and-cpu/monitoring-cpu-and-memory, processes-and-environment/processes-and-signals
tags: monitoring, cpu, memory, load average, processes
---

## In one sentence

`top` fills the terminal with a **live** table of the busiest processes and a summary of the whole
machine, and redraws it every few seconds until you press `q`.

## How to think about it

[`ps`](/commands/ps) is a photograph; `top` is a video. Use `top` when the question is "what is busy
**right now**?" and `ps` when you want a list to search or save.

The screen has two parts. The **summary area** at the top describes the whole machine:

| Line                                  | What it tells you                                                                                                                                                 |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `top - ... up ..., load average: ...` | Time, uptime, logged-in users and the 1, 5 and 15 minute **load averages** (the same line as `uptime`)                                                            |
| `Tasks:`                              | How many processes are running, sleeping, stopped or zombie                                                                                                       |
| `%Cpu(s):`                            | How CPU time is split: `us` user programs, `sy` kernel, `ni` niced programs, `id` idle, `wa` waiting for I/O, `hi`/`si` interrupts, `st` stolen by the hypervisor |
| `MiB Mem` / `MiB Swap`                | RAM and swap totals, the same figures `free` shows                                                                                                                |

Below it, the **task area** lists processes, sorted by %CPU by default. `top` is interactive: while it
runs, single keys change what you see.

| Key | Effect                                                                    |
| --- | ------------------------------------------------------------------------- |
| `P` | Sort by CPU (the default)                                                 |
| `M` | Sort by memory                                                            |
| `1` | Show each CPU core on its own line                                        |
| `c` | Show the full command line instead of the program name                    |
| `k` | Send a signal to a process (asks for the PID; the default signal is TERM) |
| `r` | Renice a process                                                          |
| `h` | Help                                                                      |
| `q` | Quit                                                                      |

> **Key idea** Low "free" memory in `top` is normal: Linux uses idle RAM as a disk cache. Look at
> `avail Mem` instead.

## Options you will actually use

| Option     | What it does                                                         |
| ---------- | -------------------------------------------------------------------- |
| `-d SECS`  | Seconds between updates (the default is 3)                           |
| `-n N`     | Stop after `N` updates                                               |
| `-b`       | Batch mode: plain text, no screen control, for scripts and log files |
| `-p PID`   | Watch only these processes (comma separated)                         |
| `-u USER`  | Show only processes run by this user                                 |
| `-o FIELD` | Sort by this column, for example `-o %MEM`                           |

## Examples

### Watch the machine live

```bash
$ top
```

Press `M` to sort by memory, `1` to see each core, and `q` to leave.

### Start sorted by memory

```bash
$ top -o %MEM
```

### Save one snapshot to a file

```bash
$ top -b -n 1 > top-snapshot.txt
```

`-b` writes plain text and `-n 1` stops after the first screen, so the file is readable later or can
be attached to a bug report.

### Watch only one process

```bash
$ top -p 2210
```

Useful when you already know the PID and want to see its CPU and memory over time.

### Watch one user's processes, updating every second

```bash
$ top -u www-data -d 1
```

## Common mistakes

- **Panicking at a process above 100% CPU.** By default a process's %CPU is relative to _one_ core,
  so a busy program using four cores can show close to 400%.
- **Reading `free` as "memory left".** Most of the gap is `buff/cache`, which the kernel hands back
  when programs need it. `avail Mem` is the number that matters.
- **Comparing load average with 1.** Compare it with the number of CPU cores (`nproc`). A load of 4
  on an 8-core machine is half busy.
- **Using `top` in a script without `-b`.** Without batch mode it expects a terminal and fills the
  output with screen-control codes.
- **Treating high `wa` as a CPU problem.** `wa` is time the CPU sat idle waiting for disk or network
  I/O; the bottleneck is the storage, not the processor.

> **Try it** The [playground](/playground) does not simulate `top`, because it is a full-screen live
> program. On a real Linux machine, run `top`, press `M`, then `1`, then `c`, and notice how each key
> changes the view. Press `q` to quit.

## Good to know

- Changes you make with keys last until you quit. Press `W` to save them to the configuration file
  for next time.
- `htop` is a popular, friendlier alternative with colour and mouse support (`sudo apt install htop`).
  It is not installed by default.
- In a container or a cloud VM, a large `st` (steal) value means the hypervisor is giving your CPU time
  to other guests.
