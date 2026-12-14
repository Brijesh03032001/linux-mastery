# Case Study 1: The 300 GB Job

**Covers:** Q3 (virtual memory and swap) and Q4 (LRU and reclaim). Read lessons 2.1 and 2.2 first.
**Format:** a scenario, three interviewer questions that escalate, and a full answer to each. Cover the answers, attempt each question aloud, then compare.

---

## The scenario

A data-analytics team runs a nightly job on a server with **256 GB of RAM**. The job loads a dataset and builds an in-memory index. After a software update, the job needs about **300 GB** of memory.

The operations team reports:

- **Tuesday:** the job fails right at startup with "Cannot allocate memory". The server has **no swap**.
- **Wednesday:** someone adds a **512 GB swap file**. The job now starts, but it crawls. What used to take 40 minutes has been running for 9 hours, the disk light is solid, and `top` shows the CPU mostly idle.
- **Thursday:** a second job starts on the same server. Soon after, the log shows `Out of memory: Killed process 4127 (analytics)`.

You are asked to explain all three days and recommend what to do.

---

## Question 1. "Why did it fail on Tuesday, when the address space is enormous?"

**Think before reading the answer.** Address space on 64-bit Linux is 128 TiB. Why was the allocation refused?

<details>
<summary>Answer</summary>

Address space is not the limit. The **overcommit policy** is. In default mode (`vm.overcommit_memory = 0`), the kernel refuses a **single request larger than total RAM plus total swap**. With 256 GB of RAM and no swap, a single 300 GB `malloc` is larger than 256 GB, so the kernel returns an error and the program sees "Cannot allocate memory" (`ENOMEM`).

The fix for this failure is any change that makes the request pass the check: more swap (about 44 GB or more would satisfy this one check), or a program that allocates in smaller pieces, or memory-mapping a file.

**Narration:**

> "The address space isn't the limit. Linux's overcommit heuristic rejects a single allocation bigger than RAM plus swap. With no swap, 300 GB on a 256 GB machine is refused up front."

</details>

---

## Question 2. "Why is it so slow on Wednesday? The CPU is idle."

**Think before reading.** The allocation succeeded. The job runs. Why is it 13 times slower with an idle CPU?

<details>
<summary>Answer</summary>

Adding swap let the allocation pass, but swap cannot make the job fast. This is **thrashing**.

1. The job's **working set**, the pages it actively uses, is bigger than RAM. An index lookup jumps around the whole structure, so it touches pages all over the 300 GB.
2. RAM holds about 240 GB of it. The rest is in swap on disk.
3. Every time the job touches a page that is in swap, a **major page fault** occurs. The job stops, the kernel finds a free frame (first evicting another page, which it will need again soon), reads the page from disk, and resumes.
4. A disk read costs about 100 µs on an NVMe SSD or about 10 ms on a spinning disk, against about 100 ns for RAM.

Here is the arithmetic. Suppose 1% of the job's memory accesses fault, and swap is on an NVMe SSD:

> average access time = 0.99 × 100 ns + 0.01 × 100,000 ns = 1,099 ns, which is about **11 times slower** than all-in-RAM.

That is close to what the team saw (40 minutes became about 9 hours, roughly 13 times slower). Had the swap file been on a spinning disk, the same 1% would give about 1000 times slower. The CPU looks idle because it spends nearly all its time **waiting for the disk**. The solid disk light and the idle CPU together are the classic signature.

**How to confirm it:**

- `vmstat 1`: high `si` and `so` (swap in and out), high `wa` (I/O wait), low `us` (user CPU).
- `free -h` and `swapon --show`: swap heavily used.
- PSI: `/proc/pressure/memory` shows time stalled on memory.

**Narration:**

> "That's thrashing. The working set is bigger than RAM, so the job keeps faulting pages in from swap, and each fault costs thousands of times more than a RAM access. The CPU is idle because it's waiting on the disk. Swap let the job run, but it can't make it run well."

</details>

---

## Question 3. "What killed the job on Thursday, and how does the kernel choose?"

**Think before reading.** A second job started, and then a process was killed. Which mechanism did that?

<details>
<summary>Answer</summary>

The **OOM killer**. When RAM and swap are both exhausted and the kernel cannot reclaim enough pages, it picks a process and kills it so the system can survive.

Here, the 300 GB job already used 240 GB of RAM plus part of swap, and the second job's memory pushed total demand past RAM plus swap. In default overcommit mode, each allocation was individually allowed, because the kernel only checks a single request against RAM plus swap, not the total of what has been promised across processes. Nothing was refused at allocation time, and the shortage appeared later when pages were touched.

The kernel picks the victim using a "badness" score based largely on how much memory a process uses, adjusted by `oom_score_adj` (visible at `/proc/<pid>/oom_score`). The biggest memory user usually scores highest, so the 300 GB job was the natural choice. The kernel log (`dmesg` or `journalctl -k`) shows the "Out of memory: Killed process" line with the memory figures.

**How the reclaim story from Q4 fits:** before it reached the OOM killer, the kernel had been doing everything it could. `kswapd` was scanning the inactive lists, evicting the least recently used pages, clean file pages first, writing anonymous pages to swap. The OOM killer only fires when reclaim is out of options.

**Narration:**

> "That's the OOM killer. By default Linux overcommits, so each allocation was allowed, but when RAM and swap were both full, the kernel couldn't reclaim any more pages and had to kill a process to survive. It chose the biggest memory user, which was the analytics job."

</details>

---

## Question 4. "What would you recommend?"

<details>
<summary>Answer</summary>

Start from the root cause: the job needs more hot memory than the machine has. Swap is a safety net and cannot fix that. In order of preference:

1. **Reduce the working set.** If the team owns the code, process the data in chunks (out-of-core) or use a more compact structure. The update that raised memory from under 256 GB to 300 GB probably deserves a look.
2. **Memory-map the dataset.** If the 300 GB is mostly a read-only dataset, `mmap` lets the file itself be the backing store. Clean pages are dropped for free, with no swap writes.
3. **Put in more RAM, or use a bigger instance.** If the working set really is about 300 GB, the honest answer is a machine with more than 300 GB, with headroom.
4. **Spread the work across machines.** Shard the data.
5. **Reduce thrashing as a stopgap.** Put swap on NVMe instead of a spinning disk. Consider compressed swap (zram or zswap) so cold pages stay in RAM.
6. **Protect the job.** Do not run a second memory-hungry job on the same machine. Use cgroup limits or `oom_score_adj` so the right process is chosen if memory runs out, and consider `vm.overcommit_memory = 2` if predictable failures at allocation time are preferable to surprise kills later.

**Narration:**

> "I'd treat swap as a safety net, not the plan. First reduce what the job needs to keep hot, by chunking or memory-mapping. If it genuinely needs 300 GB hot, the answer is more RAM or splitting across machines. And I'd isolate it from other jobs, so the OOM killer doesn't have to pick."

</details>

---

## The 60-second summary of the whole case

| Day       | Symptom                    | Mechanism                                                     | Lesson                         |
| --------- | -------------------------- | ------------------------------------------------------------- | ------------------------------ |
| Tuesday   | Fails at startup           | Overcommit refuses a single request larger than RAM plus swap | 2.1, section 8                 |
| Wednesday | Runs, but crawls, CPU idle | Thrashing: working set larger than RAM, constant major faults | 2.1, section 7                 |
| Thursday  | Process killed             | OOM killer, after reclaim (Q4) ran out of options             | 2.1, section 8; 2.2, section 2 |

## What this case teaches about answering

- **Name the mechanism, not just the symptom.** "Thrashing" and "overcommit" beat "it ran out of memory".
- **Use the arithmetic.** One line of "1% of accesses faulting means 11x to 1000x slower" is more convincing than "disk is slow".
- **Separate "it runs" from "it runs well."** This is the core idea of the whole topic.
