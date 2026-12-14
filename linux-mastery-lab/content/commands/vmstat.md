---
name: vmstat
category: System information
summary: Report processes, memory, swap, disk I/O and CPU activity, once or at regular intervals.
synopsis: vmstat [options] [delay [count]]
package: procps
level: intermediate
related: free, top, uptime, swapon, ps
lessons: memory-and-cpu/monitoring-cpu-and-memory, memory-and-cpu/virtual-memory-and-swap
tags: memory, swap, cpu, io, monitoring
---

## In one sentence

`vmstat` ("virtual memory statistics") prints one compact line per interval that shows, side by side,
whether the system is short of CPU, memory, swap or disk.

## How to think about it

`top` shows _who_ is busy; `vmstat` shows _what kind_ of busy. Run it with a delay, such as
`vmstat 1`, and watch the columns for a few seconds.

| Group  | Column                          | Meaning                                                                          |
| ------ | ------------------------------- | -------------------------------------------------------------------------------- |
| procs  | `r`                             | Tasks running or waiting for a CPU                                               |
|        | `b`                             | Tasks blocked in uninterruptible sleep (state `D`, usually I/O)                  |
| memory | `swpd`, `free`, `buff`, `cache` | Swap used, idle RAM, buffers, page cache (KiB by default)                        |
| swap   | `si`, `so`                      | Memory swapped **in** from disk and **out** to disk, per second                  |
| io     | `bi`, `bo`                      | Blocks read from and written to block devices, per second                        |
| system | `in`, `cs`                      | Interrupts and context switches per second                                       |
| cpu    | `us`, `sy`, `id`, `wa`, `st`    | Percent of CPU time: user, kernel, idle, waiting for I/O, stolen by a hypervisor |

Newer versions may add a column to the CPU group; the ones above are the core set.

> **Key idea** The **first line** is an average since boot. The lines after it describe each interval.
> Judge the system by the later lines.

## Options you will actually use

| Option        | What it does                                                     |
| ------------- | ---------------------------------------------------------------- |
| `DELAY`       | Print a new line every `DELAY` seconds                           |
| `DELAY COUNT` | Stop after `COUNT` lines                                         |
| `-S M`        | Show memory in MiB (`k`, `K`, `m`, `M` are accepted units)       |
| `-w`          | Wide output, easier to read on large machines                    |
| `-t`          | Add a timestamp to each line                                     |
| `-s`          | Print a table of memory and event counters since boot, then exit |
| `-d`          | Print disk statistics instead                                    |

## Examples

### Watch the system second by second

```bash
$ vmstat 1
```

A new line every second until Ctrl+C. Ignore the first line; read the rest.

### Take five samples, two seconds apart

```bash
$ vmstat 2 5
```

### Check for swapping

```bash
$ vmstat -S M 1 10
```

If `si` and `so` stay above zero line after line, the machine is moving pages between RAM and disk
right now: that is the real sign of memory pressure, much more than a large `swpd`.

### Record with timestamps

```bash
$ vmstat -t 5 > vmstat.log
```

Leave it running during a slow period, then read the log to see when the trouble began.

## Common mistakes

- **Reading the first line as current activity.** It averages everything since boot.
- **Worrying about `swpd` alone.** Swap used can be old, idle pages. Watch `si` and `so` for activity.
- **Blaming the CPU when `wa` is high.** `wa` is idle time spent waiting for I/O; the disk or network
  storage is the bottleneck. Many tasks in `b` points the same way.
- **Running it with no delay and expecting a trend.** `vmstat` alone prints one line, the since-boot
  average.

> **Try it** The [playground](/playground) does not simulate `vmstat`. On a real Linux machine, run
> `vmstat 1 5`, then start something heavy in another terminal (for example `yes > /dev/null`) and run
> it again. Watch `r` and `us` rise, then stop `yes` with Ctrl+C.

## Good to know

- `r` larger than the number of CPUs for a sustained period means tasks are queueing for CPU time.
- `st` (steal) above a few percent on a cloud VM means the hypervisor is running other guests on your
  CPU time.
- For per-disk detail, `iostat -x 1` (package `sysstat`) goes further than `vmstat -d`.
