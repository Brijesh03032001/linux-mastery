# Lesson 2.3: Monitoring CPU and Memory

> **Syllabus topic (supports Q3, Q18).** CPU utilisation versus load average. High load with low CPU. Runnable tasks versus tasks blocked in uninterruptible sleep. `free -h`, `vmstat`, `top` and process memory. Free versus available RAM and reclaimable cache. Swap usage versus swapping activity. Memory pressure and OOM killing. Container memory limits even when the host has spare RAM. Kernel and service logs. **Also the hardware inspection commands:** `lscpu`, `uname -m`, `lsblk`, `lspci`, `lsusb`, `lshw`, `dmidecode`.
> **Priority:** Medium. **Reading time:** about 30 minutes.

## What you will be able to do after this lesson

- Explain CPU utilisation and load average, and why high load can come with a quiet CPU.
- Name the process states that load average counts.
- Read `free -h` correctly (free versus **available**), and read a line of `vmstat`.
- Tell swap _usage_ from swapping _activity_.
- Recognise memory pressure and OOM kills, including inside containers.
- Name the hardware inspection commands and what each shows.

---

## 1. Start with a restaurant kitchen

The cooks are the **CPUs**. **CPU utilisation** is the share of time the cooks are actually cooking. **Load average** is the **length of the queue of orders** that are either being cooked or **waiting for something**: a free cook, but also, in Linux, **the delivery of ingredients** (data from the disk).

If the queue is long but the cooks are standing idle, the problem is not the cooks. They are waiting for the ingredients. That is "high load, low CPU", the single most useful idea in this lesson.

> **Analogy** Where it breaks: a real kitchen queue is a list you can count at any instant. Load average is an _average_ over the last few minutes, so it lags behind sudden changes.

---

## 2. CPU: utilisation and load average

### 2.1 CPU utilisation: where the time goes

Every moment, each CPU core is doing one of a few things. Tools such as `top` and `vmstat` report the share of time spent in each:

| Field                  | Time spent                                                                                   | What a high value suggests          |
| ---------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------- |
| `us` (user)            | Running ordinary program code                                                                | Busy applications                   |
| `sy` (system)          | Running kernel code, mostly system calls                                                     | Heavy I/O or many system calls      |
| `ni` (nice)            | Running programs whose priority was lowered with `nice`                                      | Background jobs                     |
| `id` (idle)            | Nothing to do                                                                                | Spare capacity                      |
| `wa` (I/O wait)        | Idle, while some task waits for disk I/O                                                     | A slow or overloaded disk           |
| `hi` / `si` (in `top`) | Handling hardware / software interrupts                                                      | Very high network or device traffic |
| `st` (steal)           | In a VM: the virtual CPU wanted to run but the hypervisor gave the real CPU to another guest | An overloaded host                  |

> **Common mistake** Reading `si` the same way everywhere. In `top`'s CPU line, `si` means **software interrupts**. In `vmstat`, `si` means **swap-in**. Same letters, different meaning.

### 2.2 Process states: what a task is doing right now

To understand load, you need three of the states a task (a process or thread) can be in. [`ps`](/commands/ps) shows them in its `STAT` or `S` column:

| State | Name                  | Meaning                                                                                                                                  |
| ----- | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **R** | Running or runnable   | On a CPU now, or ready and waiting for a free CPU                                                                                        |
| **S** | Interruptible sleep   | Waiting for an event (a key press, a network message, a timer). Most processes, most of the time                                         |
| **D** | Uninterruptible sleep | Waiting for I/O to finish, usually disk or a network filesystem. Signals, even `kill -9`, usually have no effect until the I/O completes |

```mermaid title="Which tasks count in the load average?"
flowchart LR
  T[All tasks] --> R["R: running or ready for a CPU"]
  T --> D["D: waiting for disk I/O"]
  T --> S["S: sleeping, waiting for an event"]
  R --> L[Counted in load]
  D --> L
  S --> N[Not counted]
```

### 2.3 Load average

The **load average** is the average number of tasks in state **R** plus tasks in state **D**, over roughly the last **1, 5 and 15 minutes** (recent moments weigh more). [`uptime`](/commands/uptime) shows it at the end of its line:

```text
 10:15:32 up 3 days,  2:04,  1 user,  load average: 3.90, 3.00, 1.20
```

(The numbers here are illustrative.) Read it in two steps:

1. **Compare with the number of CPU cores** (`nproc` prints it). On a 4-core machine, a load around 4 means roughly fully used. A load of 12 would mean about three times more work than the cores can serve, so tasks are queuing.
2. **Read the trend.** The three numbers are 1, 5 and 15 minutes. Here the 1-minute value (3.90) is far above the 15-minute value (1.20): the load is **rising**. Something started in the last few minutes.

> **Try it** In the [playground](/playground), run `uptime`, then `cat /proc/loadavg`. The file starts with the same three numbers. The fourth field, such as `1/112`, means "1 task runnable now, out of 112 in total", and the last is the most recent process ID. Then run `ps -eo pid,stat,comm` and look at the `STAT` column: almost everything is `S`.

### 2.4 High load with low CPU

On Linux, load counts tasks in **D state** as well as runnable tasks. So a **slow disk or an unresponsive NFS server** (a network filesystem) raises the load average while the CPUs sit idle.

![Diagnosing high load](diagrams/high-load-low-cpu.png)

| Symptom pattern                                     | Likely cause                                |
| --------------------------------------------------- | ------------------------------------------- |
| High load, **high `us`/`sy`**, low `id`             | CPU-bound: more runnable work than cores    |
| High load, **low CPU, high `wa`**, many **D** tasks | **I/O-bound**: slow disk or network storage |
| High load, low CPU, high **`si`/`so` in `vmstat`**  | **Memory pressure and swapping**            |
| High `st` in a VM                                   | A noisy neighbour or an over-committed host |

> **Key idea** Load average measures _demand_, not CPU use. High load with idle CPUs means tasks are waiting for something other than the CPU, usually the disk.

---

## 3. Memory: free versus available

### 3.1 Reading `free -h`

[`free`](/commands/free) `-h` (the `-h` means human-readable sizes) prints something like this (illustrative values):

```text
               total        used        free      shared  buff/cache   available
Mem:            62Gi       9.0Gi       1.2Gi       300Mi        52Gi        52Gi
Swap:          8.0Gi          0B       8.0Gi
```

| Column         | Meaning                                                                                                                                                            |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **total**      | Installed RAM available to the OS                                                                                                                                  |
| **used**       | Memory in use by processes and the kernel, not counting the reclaimable cache                                                                                      |
| **free**       | Memory **completely unused**. It is normal for this to be small                                                                                                    |
| **shared**     | Memory shared between processes, such as `tmpfs` files                                                                                                             |
| **buff/cache** | Memory the kernel uses for **file caching** (the page cache and buffers). **Reclaimable**: dropped quickly when programs need memory                               |
| **available**  | An estimate of memory **available to start new applications without swapping**: roughly free plus the cache that can be reclaimed. **This is the number to watch** |

Walk through the example: only 1.2 GiB is "free", which looks alarming. But 52 GiB is file cache that the kernel can drop at once, so 52 GiB is "available". This machine has plenty of memory.

**Linux uses idle RAM as a disk cache.** Low "free" is healthy: it means the cache is working. **A system is short of memory when "available" is low**, not when "free" is low.

> **Common mistake** "Free is almost zero, so we are out of memory." Unused RAM is wasted RAM, so Linux fills it with cache. Look at `available`.

> **Try it** In the [playground](/playground), run `free -h` and compare the `free` and `available` columns: `available` is much larger, because it counts the cache the kernel can drop. Then run `ps aux --sort=-%mem | head -5` to list the processes using the most memory (`RSS` is in KiB).

### 3.2 Swap: usage versus activity

- **Swap used** shows how much data is **sitting** in swap. It can be high and harmless: idle pages evicted long ago and not touched since (Lesson 2.2).
- **Swapping activity** shows whether the system is **moving pages now**. Continuous non-zero swap-in and swap-out is the real warning: thrashing.

You see activity with [`vmstat`](/commands/vmstat) `1`, which prints one line per second. On a real Linux machine (Ubuntu 22.04 shown; newer versions add a final `gu` column; values are illustrative):

```text
procs -----------memory---------- ---swap-- -----io---- -system-- ------cpu-----
 r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st
 1  0      0 812344  64520 1532100    0    0     5    12   80  150  3  1 95  1  0
```

Read it in groups, left to right:

| Group  | Columns                         | Meaning                                                 |
| ------ | ------------------------------- | ------------------------------------------------------- |
| procs  | `r`, `b`                        | Tasks runnable (R) and blocked (D) right now            |
| memory | `swpd`, `free`, `buff`, `cache` | KiB in swap, unused, and used as cache                  |
| swap   | `si`, `so`                      | KiB per second swapped **in** and **out**: the activity |
| io     | `bi`, `bo`                      | Blocks per second read from and written to disks        |
| system | `in`, `cs`                      | Interrupts and context switches per second              |
| cpu    | `us sy id wa st`                | The CPU time split from section 2.1                     |

The first line is an average since boot; watch the lines that follow. Here `si` and `so` are 0, `b` is 0 and `id` is 95: a calm machine.

### 3.3 Memory pressure and the OOM killer

When available memory is exhausted and reclaim fails, the kernel's **OOM killer** ends a process (Lesson 2.1). Signs:

- [`dmesg`](/commands/dmesg) or [`journalctl`](/commands/journalctl) `-k` shows `Out of memory: Killed process ...`.
- A service is suddenly gone.
- `vmstat` shows swap storms (high `si`/`so`).

Linux also exposes **PSI (pressure stall information)** in `/proc/pressure/memory`, `/proc/pressure/cpu` and `/proc/pressure/io`: the share of time tasks were stalled waiting for that resource. A file looks like this:

```text
some avg10=0.00 avg60=0.00 avg300=0.00 total=0
full avg10=0.00 avg60=0.00 avg300=0.00 total=0
```

`some` is the percentage of time at least one task was stalled; `full` is the percentage of time all active tasks were stalled at once. The `avg` values cover the last 10, 60 and 300 seconds. Rising numbers mean the resource is a bottleneck.

### 3.4 Containers: limits apply even when the host has spare RAM

A container runs in a **cgroup with a memory limit** (Lesson 8.1). If it exceeds that limit, the kernel kills it, **even though the host has free memory**.

- The symptom is a container restarting with exit code **137**: 128 + 9, meaning it was killed by signal 9, SIGKILL.
- `docker inspect` or `kubectl describe` reports "OOMKilled".
- Host-level `free -h` looks fine, which is what confuses people.

Check the container's own limit and usage: `docker stats`, or the cgroup files `memory.max` and `memory.events` under `/sys/fs/cgroup/`.

---

## 4. Worked example: "the server is slow"

Here is the order an experienced administrator follows. Each step rules something in or out.

1. **`uptime`**: is the load high compared with the core count, and is it rising?
2. **`vmstat 1`** for a few seconds: high `us`/`sy`? (CPU-bound.) High `wa` and `b`? (I/O.) Non-zero `si`/`so`? (Memory.)
3. **`top`**, sorted by CPU (`P`) or memory (`M`): which process is responsible?
4. **`free -h`**: is `available` low?
5. **`journalctl -k`** and **`journalctl -u <service>`**: did the OOM killer act, or did the service log errors?

Suppose step 1 shows load 9 on 4 cores, and step 2 shows `us` 2, `wa` 70 and `b` 8. The CPUs are not the problem: eight tasks are blocked on I/O. The next tool is `iostat -x 1` to see which disk is saturated.

---

## 5. Tools

| Tool                                                             | Use                                                                                   |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| [`uptime`](/commands/uptime)                                     | Load averages                                                                         |
| [`top`](/commands/top) / `htop`                                  | Live CPU and memory by process (`M` sorts by memory, `P` by CPU, `1` shows each core) |
| [`vmstat`](/commands/vmstat) `1`                                 | `r` runnable, `b` blocked (D), `si`/`so`, `bi`/`bo`, `us sy id wa st`                 |
| [`free`](/commands/free) `-h`                                    | RAM and swap                                                                          |
| `iostat -x 1`, `iotop`                                           | Disk activity and saturation                                                          |
| `sar`, `mpstat`, `pidstat`                                       | History and per-CPU or per-process detail                                             |
| [`ps`](/commands/ps) `aux --sort=-%mem`                          | Top memory consumers                                                                  |
| `cat /proc/meminfo`, `/proc/loadavg`                             | Raw values                                                                            |
| [`dmesg`](/commands/dmesg), `journalctl -k`, `journalctl -u svc` | Kernel and service logs during troubleshooting                                        |

---

## 6. Hardware inspection commands

| Command                         | Shows                                                                                    |
| ------------------------------- | ---------------------------------------------------------------------------------------- |
| [`lscpu`](/commands/lscpu)      | CPU model, architecture, cores, threads, caches, **virtualization** details              |
| [`uname`](/commands/uname) `-m` | Machine architecture (`x86_64`, `aarch64`). `uname -a` for the full kernel line          |
| [`lsblk`](/commands/lsblk)      | Block devices: disks, partitions, mount points                                           |
| `lspci`                         | PCI devices (network cards, GPUs, storage controllers)                                   |
| `lsusb`                         | USB devices                                                                              |
| `lshw`                          | Detailed hardware inventory (run with `sudo`; `-short` for a summary)                    |
| `dmidecode`                     | BIOS and hardware data from firmware tables (`sudo`): manufacturer, serial, memory slots |
| `nproc`                         | Number of processing units                                                               |
| `systemd-detect-virt`           | Whether you are in a VM or container, and which                                          |

`uname -m` matters in cloud work, where the same image name may exist for `x86_64` and `aarch64`.

> **Try it** In the [playground](/playground), run `uname -m` to see the architecture of the simulated machine, and `cat /proc/meminfo | head -3` to read the same total, free and available figures that `free` summarises.

---

## 7. Tell it like this (about 60 seconds)

> "CPU utilisation is how busy the cores are, while load average is the number of tasks that are runnable or blocked in uninterruptible sleep, averaged over one, five and fifteen minutes, which I compare with the core count. So high load with a quiet CPU usually means tasks are stuck on disk or network I/O, which I'd confirm with `vmstat` and `iostat`. For memory I look at available, not free, because Linux uses spare RAM as a reclaimable cache. Swap used can be harmless, but constant swap-in and swap-out is a warning. If a process vanishes I check the kernel log for the OOM killer, and in containers I remember the cgroup memory limit applies even if the host has spare RAM."

---

## 8. Self-test

<details>
<summary>1. What does load average count on Linux?</summary>

Runnable tasks (R) plus tasks in uninterruptible sleep (D), averaged over roughly 1, 5 and 15 minutes.
</details>

<details>
<summary>2. Why can load be high with an idle CPU?</summary>

Tasks blocked on I/O in state D are counted. A slow disk or NFS server raises load without using CPU.
</details>

<details>
<summary>3. "free" is small. Is memory short?</summary>

Not necessarily. Check "available". Linux fills spare RAM with reclaimable cache.
</details>

<details>
<summary>4. Swap is 60% used. Problem?</summary>

Not by itself. Check swapping activity (`si`/`so` in `vmstat`). Constant activity is the problem; parked pages are not.
</details>

<details>
<summary>5. A container keeps restarting with exit 137 and the host has free RAM. Why?</summary>

It hit its cgroup memory limit and was OOM-killed (137 = 128 + 9, killed by SIGKILL). The limit applies to the container no matter how much RAM the host has.
</details>

<details>
<summary>6. Which command shows disks and partitions? PCI devices? CPU details?</summary>

`lsblk`, `lspci`, `lscpu`.
</details>

<details>
<summary>7. <code>uptime</code> shows <code>load average: 3.90, 3.00, 1.20</code> on a 4-core machine. What is happening?</summary>

Right now the machine is close to fully loaded (about 4 tasks wanting to run or waiting for I/O, on 4 cores). Fifteen minutes ago the load was much lower, so it is rising: something started recently. Check `vmstat 1` and `top` to see whether it is CPU work or I/O waiting.
</details>

<details>
<summary>8. <code>vmstat 1</code> shows <code>us</code> 2, <code>wa</code> 70 and <code>b</code> 8 on every line. Where do you look next, and why?</summary>

At the disks, with `iostat -x 1` or `iotop`. The CPUs are mostly idle, eight tasks are blocked in D state, and 70% of the time is spent waiting for I/O, so storage is the bottleneck, not the CPU.
</details>

<details>
<summary>9. <code>free -h</code> shows 300 MiB available out of 16 GiB, and <code>vmstat</code> shows large <code>so</code> values every second. What is happening, and what may come next?</summary>

Real memory pressure: little is available and the kernel is busy pushing pages out to swap, so the system is thrashing or close to it. If reclaim cannot keep up, the OOM killer will end a process; check `journalctl -k` for it.
</details>

---

## 9. Summary

CPU utilisation is the share of busy time. Load average is runnable plus D-state tasks over 1, 5 and 15 minutes, compared with core count, so I/O stalls can give high load with low CPU. For memory watch "available", not "free", since cache is reclaimable. Swap usage is harmless unless `si`/`so` show constant activity. The OOM killer logs to the kernel log, and containers are killed at their cgroup limit even if the host has RAM to spare. `lscpu`, `lsblk`, `lspci`, `lsusb`, `lshw` and `dmidecode` inspect hardware.
