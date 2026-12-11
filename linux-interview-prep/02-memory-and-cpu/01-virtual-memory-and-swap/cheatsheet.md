# Cheat Sheet: Virtual Memory and Swap (Q3)

## The answer in one line
**Virtual memory with demand paging, using swap on disk as overflow. It runs the program, but only runs it well if the working set fits in RAM.**

## How it works

![Virtual pages, page table and physical storage](diagrams/address-translation.png)

| Term | Meaning |
|---|---|
| Virtual address space | Private range of addresses per process (128 TiB of user space on x86-64) |
| Page / frame | Fixed block of virtual / physical memory. 4 KiB on x86-64 |
| Page table | Per-process map from page to frame, or to swap, or to "never touched" |
| MMU / TLB | CPU hardware that translates / cache of recent translations |
| Demand paging | Load a page only when it is first touched |
| Page fault | CPU asks the kernel for help with an unmapped page. Normal, not an error |
| Minor / major fault | No disk I/O / disk I/O needed (major is slow) |
| `SIGSEGV` | Fault on an invalid address: "segmentation fault" |
| Working set | Pages in active use now |
| Thrashing | Working set larger than RAM: constant paging, idle CPU, busy disk |

## Translation example (page size 4096)
Virtual 6000 = page 1, offset 1904. Page 1 maps to frame 2. Physical = 2 x 4096 + 1904 = **10096**.

## What swap can hold

| Page type | Eviction |
|---|---|
| Anonymous (heap, stack) | Written to swap |
| Clean file-backed | Dropped, re-read from file |
| Dirty file-backed | Written back to file, then dropped |

## Cost (rounded)

| Medium | Access time |
|---|---|
| RAM | about 100 ns |
| NVMe swap fault | about 100 µs |
| Spinning-disk fault | about 10 ms |

1% of accesses faulting: **11x slower** (NVMe), **1001x slower** (spinning disk).

## Linux specifics

| Item | Value |
|---|---|
| `vm.overcommit_memory` = 0 | Default. Refuse one request larger than RAM + swap |
| `= 1` | Always allow |
| `= 2` | Never overcommit: limit = swap + 50% of RAM (default ratio) |
| `vm.swappiness` | Default 60, range 0 to 200 |
| OOM killer | Last resort. Score in `/proc/<pid>/oom_score`, tune with `oom_score_adj` |
| 300 GB on 256 GB, no swap | Single request **refused** |
| Same machine with about 44 GB+ swap | Request **accepted**. Pages arrive on touch |

## Commands to name (no need to run them)

| Command | Shows |
|---|---|
| `free -h` | RAM and swap totals |
| `swapon --show` | Swap devices |
| `vmstat 1` | `si` / `so` = swap in / out per second |
| `cat /proc/meminfo` | `SwapTotal`, `SwapFree`, `CommitLimit`, `Committed_AS` |
| `ps -o vsz,rss -p PID` | Virtual vs resident size |

## Alternatives to just adding swap
`mmap` the file, process in chunks, zram/zswap (compressed swap), more RAM, distribute.

## Five-beat narration
1. Restate and name: **virtual memory + swap**
2. Mechanism: **pages, page table, demand paging, page fault**
3. Hook: **"pages that haven't been used recently go to swap"**
4. Cost: **working set, thrashing**
5. Close: **overcommit, mmap, chunks, more RAM**

## Do not say
- "Swap is extra RAM."
- "Virtual memory = swap."
- "It always works."
