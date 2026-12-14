---
name: free
category: System information
summary: Show how much RAM and swap the system has, uses and could still make available.
synopsis: free [options]
package: procps
level: beginner
related: top, vmstat, swapon, ps, uptime
lessons: memory-and-cpu/monitoring-cpu-and-memory, memory-and-cpu/virtual-memory-and-swap
tags: memory, ram, swap, cache, monitoring
---

## In one sentence

`free` prints a small table of memory: how much RAM and swap exist, how much is used, how much the
kernel is using as cache, and how much is **available** for new programs.

## How to think about it

The most important lesson about `free` is that **"free" is the wrong column to watch**.

Linux puts idle RAM to work as a **cache** for files it has read or written (the _page cache_). Cached
data makes the next read fast, and the kernel drops it the moment a program needs the memory. So on a
healthy machine "free" is often small, and that is good: the RAM is being useful.

| Column       | Meaning                                                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| `total`      | RAM the kernel can use                                                                                                               |
| `used`       | Memory in use by programs and the kernel, not counting reclaimable cache (newer procps versions compute it as total minus available) |
| `free`       | Memory doing nothing at all                                                                                                          |
| `shared`     | Mostly `tmpfs` (memory-backed files) and shared memory                                                                               |
| `buff/cache` | File cache and buffers: **reclaimable**                                                                                              |
| `available`  | The kernel's estimate of memory available to start new programs without swapping                                                     |

The `Swap:` line shows swap space: disk used as overflow when RAM is short.

> **Key idea** A machine is short of memory when **available** is low, not when free is low.

## Options you will actually use

| Option      | What it does                                         |
| ----------- | ---------------------------------------------------- |
| `-h`        | Human-readable sizes (`Gi`, `Mi`), the usual choice  |
| `-m` / `-g` | Show sizes in mebibytes / gibibytes (whole numbers)  |
| `-w`        | Wide: show `buffers` and `cache` as separate columns |
| `-t`        | Add a `Total:` line (RAM plus swap)                  |
| `-s N`      | Repeat every `N` seconds until Ctrl+C                |
| `--si`      | Use powers of 1000 instead of 1024                   |

## Examples

### The everyday check

```bash
$ free -h
               total        used        free      shared  buff/cache   available
Mem:           7.7Gi       2.1Gi       1.2Gi       150Mi       4.4Gi       5.6Gi
Swap:          2.0Gi          0B       2.0Gi
```

Only 1.2 GiB is "free", but 5.6 GiB is available because most of the cache can be reclaimed. Your
values will differ.

### Watch memory while something runs

```bash
$ free -h -s 2
```

A new table every 2 seconds; press Ctrl+C to stop.

### Get plain numbers for a script

```bash
$ free -m | awk '/^Mem:/ {print $7}'
```

Prints the `available` column in MiB, ready to compare with a threshold.

### See buffers and cache separately

```bash
$ free -h -w
```

## Common mistakes

- **"Free is almost zero, we are out of memory!"** Look at `available`. Low free with plenty of
  available memory is a healthy, well-cached system.
- **Treating any swap use as an emergency.** Swap **used** can hold idle pages moved out long ago.
  The warning sign is swap **activity**: `vmstat 1` showing non-zero `si` and `so` continuously.
- **Mixing units.** Without options, `free` shows KiB. `-g` shows whole gibibytes only, so small
  values lose their fraction; use `-h` for reading.
- **Trusting host figures inside a container.** A container can be killed at its own memory limit
  while `free` on the host looks fine.

> **Try it** In the [playground](/playground), run `free`, `free -h` and `free -m -t`. In each, find the
> `available` value and compare it with `free`: which one tells you whether a new program fits?

## Good to know

- `free` reads `/proc/meminfo`; `MemAvailable` there is the source of the `available` column.
- The page cache is why the second run of a command that reads many files is much faster than the
  first.
