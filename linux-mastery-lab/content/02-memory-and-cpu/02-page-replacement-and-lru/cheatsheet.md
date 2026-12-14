# Cheat Sheet: Page Replacement and LRU (Q4)

## The answer in one line

**Linux approximates LRU. The hardware sets an accessed bit when a page is touched. The kernel clears and samples it, keeps active and inactive lists, and `kswapd` evicts from the cold end, giving referenced pages a second chance.**

## Why not exact LRU

Memory accesses are handled by the CPU and MMU with no kernel code. Exact order would mean the kernel runs on every access. Far too slow.

## The mechanism

| Piece            | Role                                                                                |
| ---------------- | ----------------------------------------------------------------------------------- |
| Accessed bit     | Set by MMU on any access. Kernel clears it, checks it later ("clear, wait, look")   |
| Dirty bit        | Set by MMU on write. Page must be saved before being freed                          |
| rmap             | Finds every page-table entry that maps a frame, so all accessed bits can be checked |
| Software marking | For page-cache pages touched through `read()`/`write()` (no page-table bit exists)  |
| Active list      | Pages that proved useful (referenced again)                                         |
| Inactive list    | Candidates for eviction. New pages generally start here                             |
| Lists kept       | Per NUMA node and per memory cgroup, separately for anonymous and file pages        |
| `kswapd`         | Background reclaim thread. Wakes at the **low watermark**                           |
| Direct reclaim   | At the **min watermark**, the allocating process reclaims itself and is paused      |
| OOM killer       | Reclaim cannot free enough                                                          |

![Page flow between lists](diagrams/reclaim-lists.png)

## What eviction does

| Victim          | Action                                                                    | Return path                 |
| --------------- | ------------------------------------------------------------------------- | --------------------------- |
| Clean file page | Dropped                                                                   | Re-read from file           |
| Dirty file page | Written back, then freed                                                  | Re-read from file           |
| Anonymous page  | PTE marked not present (swap slot recorded), written to swap, frame freed | Major fault, read from swap |

## Clock (second chance) in 3 lines

1. Look at the page under the hand.
2. Accessed bit 1: clear it, move on.
3. Accessed bit 0: evict.

![Clock algorithm](diagrams/clock-algorithm.png)

## Aging (counter with history)

Each tick: `counter = (counter >> 1) | (accessed << top bit)`. Lowest counter is evicted. Breaks ties by recency. Example: A, B, C each used twice, ending A = 0011, B = 0110, C = 1001. Evict A.

## Algorithms compared (20 refs, 3 frames: 7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1)

| Algorithm | Faults | Note                                             |
| --------- | ------ | ------------------------------------------------ |
| FIFO      | 15     | Suffers Belady's anomaly                         |
| LRU       | 12     | Practical standard, approximated in real kernels |
| OPT       | 9      | Needs the future. Benchmark only                 |

**Belady's anomaly** (FIFO only): `1 2 3 4 1 2 5 1 2 3 4 5` gives 9 faults at 3 frames and 10 at 4. LRU is a stack algorithm, so it does not do this.

**LRU's weak spot:** a loop over more pages than frames (4 pages, 3 frames: every reference faults). Linux's two lists give scan resistance.

## Refinements

| Feature                        | Facts                                                                                                                                                          |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Refault / workingset detection | Shadow entries show a page was evicted too early. It is promoted to active                                                                                     |
| MGLRU                          | Added in **Linux 6.1**. Pages in generations by age (oldest = coldest). Switch: `/sys/kernel/mm/lru_gen/enabled`. `min_ttl_ms` protects the recent working set |
| `vm.swappiness`                | 0 to 200, default 60. Balance of anonymous vs file reclaim. Not an off switch                                                                                  |

## Where to look (real Linux)

| Command                                    | Shows                                          |
| ------------------------------------------ | ---------------------------------------------- |
| `grep -E 'Active\|Inactive' /proc/meminfo` | Sizes of the active and inactive lists         |
| `ps -ef \| grep kswapd`                    | The reclaim thread(s), `[kswapd0]`             |
| `vmstat 1`                                 | `si`/`so` swap traffic                         |
| `grep -E 'pgscan\|pgsteal' /proc/vmstat`   | Pages scanned and reclaimed (kswapd vs direct) |
| `cat /sys/kernel/mm/lru_gen/enabled`       | Whether MGLRU is on (if the kernel has it)     |

## Words to use

accessed/referenced bit, approximates LRU, second chance, active and inactive lists, `kswapd`, watermark, reclaim, anonymous vs file-backed, dirty, writeback, major page fault.

## Four-beat narration

1. **Exact LRU is too expensive, so Linux approximates it.**
2. **Hardware accessed bit: clear, wait, look.**
3. **Active/inactive lists, `kswapd`, second chance.**
4. **Clean dropped, dirty written back, anonymous to swap.**

## Do not say

- "The kernel keeps an ordered list of last-use times."
- "Everything old goes to swap."
- "MGLRU is always on."
