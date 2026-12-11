# Lesson 2.3: Monitoring CPU and Memory

> **Syllabus topic (supports Q3, Q18).** CPU utilisation versus load average. High load with low CPU. Runnable tasks versus tasks blocked in uninterruptible sleep. `free -h`, `vmstat`, `top` and process memory. Free versus available RAM and reclaimable cache. Swap usage versus swapping activity. Memory pressure and OOM killing. Container memory limits even when the host has spare RAM. Kernel and service logs. **Also the hardware inspection commands:** `lscpu`, `uname -m`, `lsblk`, `lspci`, `lsusb`, `lshw`, `dmidecode`.
> **Priority:** Medium. **Reading time:** 25 minutes.

## What you will be able to do after this lesson

- Explain CPU utilisation and load average, and why high load can come with a quiet CPU.
- Read `free -h` correctly (free versus **available**), and `vmstat`.
- Tell swap *usage* from swapping *activity*.
- Recognise memory pressure and OOM kills, including inside containers.
- Name the hardware inspection commands and what each shows.

---

## 1. Start with a restaurant kitchen

The cooks are the **CPUs**. **CPU utilisation** is the share of time the cooks are actually cooking. **Load average** is the **length of the queue of orders** that are either being cooked or **waiting for something**: a cook, but also, in Linux, **waiting for the delivery of ingredients (disk I/O)**.

If the queue is long but the cooks are standing idle, the problem is not the cooks. They are waiting for the ingredients. That is "high load, low CPU", the single most useful idea in this lesson.

---

## 2. CPU: utilisation and load average

| Measure | Meaning | Tool |
|---|---|---|
| **CPU utilisation** | Percent of time CPUs spend in each mode: `us` (user), `sy` (kernel), `ni` (nice), `id` (idle), `wa` (**I/O wait**), `hi/si` (interrupts), `st` (**steal**: time a VM wanted CPU but the hypervisor gave it to others) | `top`, `vmstat`, `mpstat` |
| **Load average** | Average number of tasks that are **runnable** (R) **plus** tasks in **uninterruptible sleep** (D), over **1, 5 and 15 minutes** | `uptime`, `top`, `/proc/loadavg` |

**Reading load:** compare it with the **number of CPU cores** (`nproc`). On a 4-core machine, a load around 4 means roughly full. Load of 12 means a queue about three times what the CPUs can serve. The three numbers show the **trend**: 1-minute higher than 15-minute means rising.

### High load with low CPU

On Linux, load counts tasks in **D state** (blocked on disk or network filesystems) as well as runnable tasks. So a **slow disk or an unresponsive NFS** raises the load average while CPUs sit idle.

![Diagnosing high load](diagrams/high-load-low-cpu.png)

| Symptom pattern | Likely cause |
|---|---|
| High load, **high us/sy**, low idle | CPU-bound: more runnable work than cores |
| High load, **low CPU, high `wa`**, many **D** tasks | **I/O bound**: slow disk or network storage |
| High load, low CPU, high **si/so** | **Memory pressure and swapping** |
| High `st` in a VM | A noisy neighbour or an over-committed host |

---

## 3. Memory: free versus available

`free -h` example (illustrative):

```
              total   used   free  shared  buff/cache  available
Mem:           62Gi   9.0Gi  1.2Gi  300Mi      52Gi       52Gi
Swap:         8.0Gi     0B   8.0Gi
```

| Column | Meaning |
|---|---|
| **total** | Installed RAM available to the OS |
| **used** | Memory used by processes and the kernel (not counting reclaimable cache) |
| **free** | Memory **completely unused**. It is normal for this to be small |
| **buff/cache** | Memory the kernel uses for **file caching** (page cache, buffers). **Reclaimable**: dropped quickly when programs need memory |
| **available** | An estimate of memory **available to start new applications without swapping**: free plus reclaimable cache. **This is the number to watch** |

**Linux uses idle RAM as a disk cache.** Low "free" is healthy: it means the cache is working. **A system is short of memory when "available" is low**, not when "free" is low. (This is the key misconception.)

### Swap: usage versus activity

- **Swap used** shows how much data is **sitting** in swap. It can be high and harmless: idle pages evicted long ago and not touched since (Lesson 2.2).
- **Swapping activity** (`vmstat` columns **`si`** swap-in and **`so`** swap-out, per second) shows whether the system is **moving pages now**. **Continuous non-zero `si`/`so`** is the real warning (thrashing).

### Memory pressure and the OOM killer

When available memory is exhausted and reclaim fails, the kernel's **OOM killer** ends a process (Lesson 2.1). Signs: `dmesg` or `journalctl -k` showing `Out of memory: Killed process ...`, a service suddenly gone, `vmstat` showing swap storms. Linux also exposes **PSI (pressure stall information)** in `/proc/pressure/memory`, `cpu` and `io`: the share of time tasks were stalled waiting for that resource.

### Containers: limits apply even when the host has spare RAM

A container runs in a **cgroup with a memory limit** (Lesson 8.1). If it exceeds that limit, the kernel kills it, **even though the host has free memory**. The symptom is a container restarting with exit code **137** (128 + 9, killed by SIGKILL), and "OOMKilled" in `docker inspect` or `kubectl describe`. Host-level `free -h` will look fine. Check the container's limit and usage (`docker stats`, `/sys/fs/cgroup/.../memory.max`, `memory.events`).

---

## 4. Tools

| Tool | Use |
|---|---|
| `uptime` | Load averages |
| `top` / `htop` | Live CPU and memory by process (`M` sorts by memory, `P` by CPU, `1` shows each core) |
| `vmstat 1` | `r` runnable, `b` blocked (D), `si`/`so`, `bi`/`bo`, `us sy id wa st` |
| `free -h` | RAM and swap |
| `iostat -x 1`, `iotop` | Disk activity and saturation |
| `sar`, `mpstat`, `pidstat` | History and per-CPU or per-process detail |
| `ps aux --sort=-%mem` | Top memory consumers |
| `cat /proc/meminfo`, `/proc/loadavg` | Raw values |
| `dmesg`, `journalctl -k`, `journalctl -u svc` | Kernel and service logs during troubleshooting |

---

## 5. Hardware inspection commands

| Command | Shows |
|---|---|
| `lscpu` | CPU model, architecture, cores, threads, caches, **virtualization** details |
| `uname -m` | Machine architecture (`x86_64`, `aarch64`). `uname -a` for the full kernel line |
| `lsblk` | Block devices: disks, partitions, mount points |
| `lspci` | PCI devices (network cards, GPUs, storage controllers) |
| `lsusb` | USB devices |
| `lshw` | Detailed hardware inventory (run with `sudo`; `-short` for a summary) |
| `dmidecode` | BIOS and hardware data from firmware tables (`sudo`): manufacturer, serial, memory slots |
| `nproc` | Number of processing units |
| `systemd-detect-virt` | Whether you are in a VM or container, and which |

`uname -m` matters in cloud work, where the same image name may exist for `x86_64` and `aarch64`.

---

## 6. Tell it like this (about 60 seconds)

> "CPU utilisation is how busy the cores are, while load average is the number of tasks that are runnable or blocked in uninterruptible sleep, averaged over one, five and fifteen minutes, which I compare with the core count. So high load with a quiet CPU usually means tasks are stuck on disk or network I/O, which I'd confirm with `vmstat` and `iostat`. For memory I look at available, not free, because Linux uses spare RAM as a reclaimable cache. Swap used can be harmless, but constant swap-in and swap-out is a warning. If a process vanishes I check the kernel log for the OOM killer, and in containers I remember the cgroup memory limit applies even if the host has spare RAM."

---

## 7. Self-test

<details><summary>1. What does load average count on Linux?</summary>Runnable tasks plus tasks in uninterruptible sleep (D), averaged over 1, 5 and 15 minutes.</details>
<details><summary>2. Why can load be high with an idle CPU?</summary>Tasks blocked on I/O in state D are counted. A slow disk or NFS raises load without using CPU.</details>
<details><summary>3. "free" is small. Is memory short?</summary>Not necessarily. Check "available". Linux fills spare RAM with reclaimable cache.</details>
<details><summary>4. Swap is 60% used. Problem?</summary>Not by itself. Check swapping activity (`si`/`so`). Constant activity is the problem.</details>
<details><summary>5. A container keeps restarting with exit 137 and the host has free RAM. Why?</summary>It hit its cgroup memory limit and was OOM-killed.</details>
<details><summary>6. Which command shows disks and partitions? PCI devices? CPU details?</summary>`lsblk`, `lspci`, `lscpu`.</details>

## 8. Summary

CPU utilisation is the share of busy time. Load average is runnable plus D-state tasks over 1, 5 and 15 minutes, compared with core count, so I/O stalls can give high load with low CPU. For memory watch "available", not "free", since cache is reclaimable. Swap usage is harmless unless `si`/`so` show constant activity. The OOM killer logs to the kernel log, and containers are killed at their cgroup limit even if the host has RAM to spare. `lscpu`, `lsblk`, `lspci`, `lsusb`, `lshw` and `dmidecode` inspect hardware.
