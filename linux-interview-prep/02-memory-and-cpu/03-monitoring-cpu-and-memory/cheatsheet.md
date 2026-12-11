# Cheat Sheet: Monitoring CPU and Memory

![Diagnosis](diagrams/high-load-low-cpu.png)

## CPU
- **Utilisation** `us sy ni id wa hi si st`. **Load average** = runnable (R) + uninterruptible (D) tasks over 1, 5, 15 min. Compare with `nproc`.
- High load + low CPU + high `wa` / D tasks = **I/O wait**. High `st` = noisy VM host.

## Memory (`free -h`)

| Column | Meaning |
|---|---|
| free | Unused. Small is normal |
| buff/cache | Reclaimable cache |
| **available** | **Usable without swapping. Watch this** |

**Swap used** = parked pages (harmless). **`si`/`so` constant** = thrashing.

## OOM
`journalctl -k | grep -i oom`. Containers killed at cgroup limit (exit **137**) even with host RAM free. **PSI**: `/proc/pressure/{cpu,memory,io}`.

## Tools
`uptime`, `top`/`htop` (`M`,`P`,`1`), `vmstat 1`, `free -h`, `iostat -x 1`, `iotop`, `sar`, `mpstat`, `pidstat`, `ps aux --sort=-%mem`, `/proc/meminfo`, `/proc/loadavg`, `dmesg`, `journalctl -k`.

## Hardware

| Command | Shows |
|---|---|
| `lscpu` | CPU, cores, virtualization |
| `uname -m` | Architecture |
| `lsblk` | Disks, partitions |
| `lspci` | PCI devices |
| `lsusb` | USB |
| `lshw` | Inventory (`sudo`) |
| `dmidecode` | Firmware/BIOS data (`sudo`) |
| `nproc` | CPU count |
| `systemd-detect-virt` | VM or container? |

## Do not say
"Low free means no memory." · "High load means busy CPU."
