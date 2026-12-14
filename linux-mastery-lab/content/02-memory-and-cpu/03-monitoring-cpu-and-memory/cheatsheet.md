# Cheat Sheet: Monitoring CPU and Memory

![Diagnosis](diagrams/high-load-low-cpu.png)

## CPU

| Field                  | Means                                    |
| ---------------------- | ---------------------------------------- |
| `us` / `sy`            | Program code / kernel code               |
| `ni`                   | Lowered-priority (niced) programs        |
| `id`                   | Idle                                     |
| `wa`                   | Idle while waiting for disk I/O          |
| `hi` / `si` (in `top`) | Hardware / software interrupts           |
| `st`                   | Steal: a VM's CPU time taken by the host |

- **Load average** = runnable (R) + uninterruptible (D) tasks over 1, 5, 15 min. Compare with `nproc`. 1-min > 15-min = rising.
- High load + low CPU + high `wa` / D tasks = **I/O wait**. High `st` = noisy VM host.

## Process states

| State | Means                            | In load? |
| ----- | -------------------------------- | -------- |
| R     | Running or waiting for a CPU     | Yes      |
| D     | Waiting for I/O, uninterruptible | Yes      |
| S     | Sleeping, waiting for an event   | No       |

## Memory (`free -h`)

| Column        | Meaning                                 |
| ------------- | --------------------------------------- |
| free          | Unused. Small is normal                 |
| buff/cache    | Reclaimable file cache                  |
| **available** | **Usable without swapping. Watch this** |

**Swap used** = parked pages (harmless). **`si`/`so` constant** = thrashing.

## `vmstat 1` columns

| Columns                      | Means                             |
| ---------------------------- | --------------------------------- |
| `r` `b`                      | Runnable / blocked (D) tasks      |
| `swpd` `free` `buff` `cache` | KiB in swap, unused, cache        |
| `si` `so`                    | KiB/s swapped in / out (activity) |
| `bi` `bo`                    | Blocks/s read / written           |
| `us sy id wa st`             | CPU time split                    |

First line = average since boot; read the following lines. In `vmstat`, `si` = swap-in; in `top`, `si` = software interrupts.

## OOM and pressure

`journalctl -k | grep -i oom` ("Out of memory: Killed process ..."). Containers killed at cgroup limit (exit **137** = 128 + SIGKILL) even with host RAM free. **PSI**: `/proc/pressure/{cpu,memory,io}`, `some` / `full` stall percentages over 10, 60, 300 s.

## "The server is slow" in five steps

1. `uptime`: load vs cores, trend.
2. `vmstat 1`: `us/sy` (CPU), `wa` + `b` (I/O), `si/so` (memory).
3. `top` (`P` CPU, `M` memory): which process.
4. `free -h`: is `available` low?
5. `journalctl -k`, `journalctl -u svc`: OOM kills, errors.

## Tools

`uptime`, `top`/`htop` (`M`,`P`,`1`), `vmstat 1`, `free -h`, `iostat -x 1`, `iotop`, `sar`, `mpstat`, `pidstat`, `ps aux --sort=-%mem`, `ps -eo pid,stat,comm`, `/proc/meminfo`, `/proc/loadavg`, `dmesg`, `journalctl -k`.

## Hardware

| Command               | Shows                       |
| --------------------- | --------------------------- |
| `lscpu`               | CPU, cores, virtualization  |
| `uname -m`            | Architecture                |
| `lsblk`               | Disks, partitions           |
| `lspci`               | PCI devices                 |
| `lsusb`               | USB                         |
| `lshw`                | Inventory (`sudo`)          |
| `dmidecode`           | Firmware/BIOS data (`sudo`) |
| `nproc`               | CPU count                   |
| `systemd-detect-virt` | VM or container?            |

## Do not say

"Low free means no memory." · "High load means busy CPU." · "Swap used means swapping."
