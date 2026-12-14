# Interview Prep: Page Replacement and LRU (Q4)

## The question, word for word

> "You mentioned moving the least recently used pages from memory to disk. How does that work? How does the system track which pages were least recently used?"

**Type:** follow-up to Q3. It has two parts: _how does the move work?_ and _how does it track recency?_ Answer both, in that order of difficulty: tracking first (the surprising part), then the move.

**What the interviewer is listening for:** whether you know that exact LRU is not used and that hardware helps, the words "accessed bit" or "referenced bit", some picture of active and inactive lists or the clock idea, and the right outcome per page type.

**Prerequisite:** your Q3 answer planted this question with "pages that haven't been used recently". If the interviewer did not pick it up, still bring it up yourself when they ask about the cost.

---

## The 30-second answer

> "Linux doesn't track exact LRU order, because that would require the kernel to run on every memory access. Instead the hardware sets an **accessed bit** in the page table entry whenever a page is touched. The kernel periodically clears that bit and checks it later, so it can tell recently used pages from idle ones. It keeps pages on **active and inactive lists**, and when memory runs low a kernel thread, **kswapd**, scans the oldest pages on the inactive list. A page with the accessed bit set gets a second chance. Otherwise it's evicted: clean file pages are dropped, dirty ones are written back, and anonymous pages are written to swap."

---

## The narrated answer (about 105 seconds)

| Beat                          | Say                                                                                                                                                                                                                                                                                                                                                                                                                                     | Delivery                                                                                                   |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| **1. The honest insight**     | "That's a good question, because exact LRU is actually too expensive to do. The kernel would have to update a list on every single memory access, and the CPU handles memory accesses without the kernel being involved. So Linux **approximates** LRU, using help from the hardware."                                                                                                                                                  | Slight smile. You are telling the interviewer something they may want to hear. Pause after "approximates". |
| **2. The hardware hint**      | "Each page table entry has an **accessed bit**. The MMU sets it automatically whenever the page is read or written, at no cost to the program. The kernel periodically **clears** the bit and **looks at it later**. If it's set, the page was used in between. If not, it sat idle."                                                                                                                                                   | Make the "clear, wait, look" rhythm audible. It is the whole mechanism.                                    |
| **3. How Linux organises it** | "Linux keeps pages on **active** and **inactive** lists, separately for anonymous and file-backed memory. A page that is referenced again is promoted to the active list, and old active pages are demoted. When free memory drops below a threshold, a kernel thread called **kswapd** scans the **tail of the inactive list**, the oldest pages. If a page's accessed bit is set, it gets a **second chance**. If not, it's evicted." | Say "second chance" clearly and slowly.                                                                    |
| **4. What eviction means**    | "What happens next depends on the page. A clean file-backed page is just **dropped**, since it can be re-read from its file. A dirty one is **written back** first. Only **anonymous** pages, like heap and stack, are **written to swap**. The page table entry is marked not present, and if the program touches the page again, it page-faults and the kernel reads it back."                                                        | A steady tempo, three cases. You can count them on your fingers.                                           |
| **5. Optional depth**         | "Newer kernels, from 6.1, also offer multi-generational LRU, which groups pages into age generations. Same idea: approximate recency using the accessed bit."                                                                                                                                                                                                                                                                           | Only if the interviewer is leaning in. Skip it if you are short on time.                                   |

### How much to say

- **Interviewer nods after beat 2:** wrap up with beat 4 in one sentence.
- **Interviewer asks "what's the second chance?":** go straight to the clock explanation below.
- **Interviewer pushes on theory ("what about FIFO?"):** go to the algorithm comparison below.

---

## The clock algorithm in one breath (have this ready)

> "Imagine frames arranged in a circle with a hand pointing at one. To find a victim, look at the page under the hand. If its accessed bit is 1, clear it and move the hand on, so it gets a second chance. If it's 0, evict it. A page that is genuinely in use gets its bit set again by the hardware between sweeps, so it's spared. A page that is idle is found with a 0 on the next pass."

---

## Follow-up questions and answers

**Q. Why not implement exact LRU?**
It needs the kernel to record order on every access. Memory accesses are handled by hardware, with no kernel involvement, so exact tracking would mean trapping every access. That would make the machine many times slower. Approximation with the hardware accessed bit is cheap.

**Q. What is the accessed (referenced) bit?**
A flag in each page table entry that the MMU sets whenever the page is read or written. The kernel clears it and reads it later to learn whether the page was used in the interval.

**Q. What is the dirty bit?**
A flag in the page table entry that the MMU sets when the page is written. It tells the kernel the page has been modified, so it must be saved before being freed.

**Q. How does the kernel find the accessed bit for a page that several processes map?**
Through reverse mapping (rmap), which lists every page table entry that points at the physical frame. The kernel checks them all.

**Q. How are file pages read through `read()` tracked, since no process maps them?**
There is no page table entry whose bit the hardware would set, so the kernel marks the page as accessed itself, in software, in the system call path.

**Q. What is the second-chance algorithm?**
FIFO with a reference bit. When a page is considered for eviction, if its bit is 1, clear it and give it another turn. If it is 0, evict it. The clock algorithm is the same thing with the pages arranged in a circle.

**Q. What are the active and inactive lists?**
Lists the kernel keeps per NUMA node (and per memory cgroup) for anonymous pages and for file pages. Active holds pages that proved useful by being referenced again. Inactive holds the candidates for eviction. Pages move between them according to references.

**Q. Why two lists and not one?**
Scan resistance. A page read once, such as part of a large file streamed through, lands on the inactive list and is evicted without ever displacing pages that have been used repeatedly.

**Q. What is `kswapd`?**
A kernel thread, one per NUMA node, that reclaims memory in the background. It wakes when free memory drops to the low watermark and scans the lists to free pages before applications have to wait.

**Q. What is direct reclaim?**
When free memory is down to the min watermark, the process requesting memory has to reclaim pages itself and is paused meanwhile. It is the point at which applications feel memory pressure.

**Q. What exactly happens to an anonymous page when it is evicted?**
The kernel finds a free swap slot, writes the page to it, rewrites the page table entry to "not present, in swap slot N", and frees the frame. A later access causes a major page fault, and the kernel reads the page back in.

**Q. What happens to clean pages that belong to files?**
They are dropped without any write, because the file already has the data. They are reloaded from the file on the next access.

**Q. What is `swappiness`?**
A setting from 0 to 200 (default 60) that balances reclaiming anonymous pages (to swap) against file pages. Lower values favour keeping anonymous memory in RAM. It is a preference and not an off switch.

**Q. Compare FIFO, LRU and OPT.**
FIFO evicts the page that arrived first. LRU evicts the page unused for longest. OPT evicts the page that will not be needed for the longest time in the future. OPT is optimal but needs knowledge of the future, so it is used only as a benchmark. On the classic 20-reference string with 3 frames, FIFO causes 15 faults, LRU 12 and OPT 9.

**Q. What is Belady's anomaly?**
The effect where, under FIFO, adding more frames can cause more page faults. The reference string `1 2 3 4 1 2 5 1 2 3 4 5` gives 9 faults with 3 frames and 10 with 4. LRU never behaves this way because it is a stack algorithm.

**Q. What is LRU bad at?**
Cyclic or sequential access over more pages than fit in memory. LRU always evicts the page that is about to be needed. With a loop of 4 pages and 3 frames, every reference faults. Linux's two-list design softens this.

**Q. What is thrashing?**
When the working set exceeds RAM, so pages are evicted and re-fetched constantly, and the system spends its time on paging. (See Lesson 2.1.)

**Q. What is the multi-generational LRU?**
An alternative reclaim implementation merged in Linux 6.1. It groups pages into generations by age, oldest being coldest, and ages them by scanning accessed bits in batches. It aims to reclaim better under memory pressure and to cost less CPU. Whether it is on depends on the kernel configuration, and `/sys/kernel/mm/lru_gen/enabled` shows the switch.

**Q. What is a refault?**
When a page evicted from the page cache is read again soon afterwards. Linux tracks this using shadow entries to detect that it evicted a page too early, and promotes such pages straight to the active list.

**Q. Can all pages be evicted?**
No. Locked pages (`mlock`), kernel data structures and device DMA buffers are not reclaimable. Kernel caches for filesystem metadata are reclaimable in some cases.

**Q. How would you tell whether a system is short of memory?**
Look at `free -h` (the "available" column rather than "free"), `vmstat 1` (`si`/`so` and `wa`), and PSI under `/proc/pressure/memory`. High swap-in/out with low CPU use points to thrashing. The kernel log shows OOM kills.

---

## Traps to avoid

| Trap                                                | Why it hurts                                       | Say this instead                                                                        |
| --------------------------------------------------- | -------------------------------------------------- | --------------------------------------------------------------------------------------- |
| "The kernel keeps a list ordered by last use time." | Describes textbook LRU as if Linux does it. Wrong. | "Linux approximates LRU using the hardware accessed bit and active and inactive lists." |
| Not knowing how recency is tracked                  | This is the second half of the question            | Lead with the accessed bit                                                              |
| "Every LRU page goes to swap."                      | Ignores file pages                                 | "Only anonymous pages go to swap. Clean file pages are just dropped."                   |
| Reciting algorithm names with no mechanism          | Sounds memorised                                   | Always give the "clear, wait, look" picture                                             |
| Claiming MGLRU is the default everywhere            | Depends on kernel config                           | "Newer kernels offer it. Whether it's on depends on configuration."                     |

## If you blank out

> "The CPU sets a bit in the page table when a page is used. The kernel clears and checks that bit now and then, so it can tell which pages haven't been used, and those are the ones moved to disk when memory is short."

## Delivery notes

- Your very first sentence should say that LRU is **approximated**. It is the point that lifts the answer above the textbook one.
- Do not recite details of FIFO or Belady's unless asked. They are good depth in reserve.
- If the interviewer asks "have you seen this in practice?", answer honestly. For example: "I know it from the theory and from reading about `vmstat` and `kswapd` behaviour. I haven't tuned it on a production system." (See `02-how-to-answer.md`, section 4.)
