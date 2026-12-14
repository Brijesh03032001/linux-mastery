# Interview Prep: Monitoring CPU and Memory (supports Q3, Q18)

**Q. What is load average? How do you interpret it?**
The average number of tasks that are runnable or in uninterruptible sleep over 1, 5 and 15 minutes. Compare it with the core count: load near the number of cores means busy, well above means queuing. The three values show the trend.

**Q. The load is 20 but CPU is 5% used. What's going on?**
Tasks are blocked in D state, usually waiting on disk or network storage, and Linux counts them in load. Check `vmstat` (`b` and `wa`), `iostat -x`, and the storage device.

**Q. How do you read `free -h`?**
Look at **available**, an estimate of memory usable without swapping. "Free" is unused memory and is usually small, because Linux uses spare RAM as reclaimable cache.

**Q. Swap shows 70% used. Is that bad?**
Not necessarily. Idle pages may simply be parked there. Look at `si` and `so` in `vmstat`: constant swap-in and out means thrashing.

**Q. How do you find which process uses the most memory or CPU?**
`top` (sort `M` or `P`), `ps aux --sort=-%mem | head`, `pidstat`.

**Q. A process disappeared. How do you check for an OOM kill?**
`journalctl -k | grep -i oom` or `dmesg`. It logs "Out of memory: Killed process ...".

**Q. My container restarts with exit code 137 though the host has free memory. Why?**
It exceeded its cgroup memory limit and was killed (137 = 128 + SIGKILL). Check the limit and usage with `docker stats` or `kubectl describe pod`.

**Q. What is steal time (`st`)?**
In a VM, time the virtual CPU wanted to run but the hypervisor ran something else. High steal suggests an overloaded host.

**Q. What is PSI?**
Pressure Stall Information in `/proc/pressure/{cpu,memory,io}`: how much time tasks were stalled waiting for that resource.

**Q. What commands show hardware?**
`lscpu` (CPU), `lsblk` (disks), `lspci` (PCI), `lsusb` (USB), `lshw` (inventory), `dmidecode` (firmware data), `uname -m` (architecture), `nproc`, `systemd-detect-virt`.

**Q. What does `vmstat 1` show?**
Per second: `r` runnable, `b` blocked, memory, `si`/`so` swap, `bi`/`bo` block I/O, and CPU `us sy id wa st`.

**Q. How do you check if you are inside a VM or container?**
`systemd-detect-virt`, `lscpu` hypervisor line, `/proc/1/cgroup` or `/.dockerenv` for containers.

## Traps

"Low free memory means a problem." · "High load means CPU is the bottleneck." · "Swap used means swapping."
