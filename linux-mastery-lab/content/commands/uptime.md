---
name: uptime
category: System information
summary: Show how long the system has been running, how many users are logged in, and the load averages.
synopsis: uptime [options]
package: procps
level: beginner
related: top, vmstat, free, lscpu, ps
lessons: memory-and-cpu/monitoring-cpu-and-memory
tags: load average, uptime, monitoring
---

## In one sentence

`uptime` prints one line: the current time, how long the machine has been up since its last boot, the
number of logged-in users, and the three **load averages**.

## How to think about it

The uptime itself answers "did this server reboot?". The interesting part is the **load average**.

**Load** is the number of tasks that want to run: those running or waiting for a CPU, **plus** those in
uninterruptible sleep (state `D`, usually waiting for disk or network storage). The three numbers are
averages over the last **1, 5 and 15 minutes**.

| Load compared with the number of CPU cores | Meaning                                                       |
| ------------------------------------------ | ------------------------------------------------------------- |
| Well below the core count                  | Spare capacity                                                |
| About equal to the core count              | Fully used, no queue                                          |
| Well above the core count                  | Work is waiting: for CPU, or for I/O if `D` tasks are counted |

Reading the three together shows the trend: `4.10, 2.00, 0.50` means load is **rising**, while
`0.50, 2.00, 4.10` means it is **falling** after a busy period.

> **Key idea** A load average means nothing without the number of cores. Load 4 is a full 4-core
> machine but only half of an 8-core one. Check the core count with `nproc`.

## Options you will actually use

| Option       | What it does                               |
| ------------ | ------------------------------------------ |
| (no options) | The classic one-line summary               |
| `-p`         | "Pretty" format: only the uptime, in words |
| `-s`         | The date and time the system booted        |
| `-V`         | Print the version of procps                |

## Examples

### The standard line

```bash
$ uptime
 10:15:02 up 3 days,  4:12,  2 users,  load average: 0.08, 0.03, 0.01
```

Time now, up for 3 days 4 hours 12 minutes, two login sessions, and load averages for 1, 5 and 15
minutes. Your values will differ.

### Only the uptime, in words

```bash
$ uptime -p
up 3 days, 4 hours, 12 minutes
```

### When did it boot?

```bash
$ uptime -s
2024-05-03 06:03:11
```

Useful after an unexpected outage: compare the boot time with the time the problem started.

### Compare load with the core count

```bash
$ nproc
4
$ uptime
```

With 4 cores, a 1-minute load near 4 means the CPUs are fully busy. The numbers are examples.

### Read the raw values

```bash
$ cat /proc/loadavg
```

The first three fields are the same three load averages; `uptime` and `top` read them from here.

## Common mistakes

- **Treating load as a percentage.** It is a count of tasks, not a share of CPU. A load of 2.0 is
  not "200%".
- **Assuming high load means busy CPUs.** Tasks waiting for slow disks or a stuck network filesystem
  (state `D`) also count. Check `top` or `vmstat`: high load with idle CPUs and high `wa` points to
  I/O.
- **Reacting to the 1-minute number alone.** A short spike is normal; the 15-minute value shows
  whether it is sustained.
- **Reading "users" as people.** It counts login **sessions**; one person with three terminals can
  count several times.

> **Try it** In the [playground](/playground), run `uptime`, `uptime -p` and `nproc`. Decide whether
> the load shown is high for that number of cores.

## Good to know

- `top` and `w` print the same uptime line at the top of their output.
- In a container, `uptime` normally shows the **host's** uptime and load, because those come from the
  shared kernel.
