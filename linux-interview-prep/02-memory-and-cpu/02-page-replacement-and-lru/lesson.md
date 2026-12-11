# Lesson 2.2: Page Replacement and LRU

> **Interview question (Q4):** "You mentioned moving the least recently used pages from memory to disk. How does that work? How does the system track which pages were least recently used?"
> **Priority:** High. **Reading time:** about 40 minutes.
> **Builds on:** Lesson 2.1 (virtual memory, page faults, swap). Read that first.

## What you will be able to do after this lesson

- Explain why the kernel must choose a page to evict, and what makes a good choice.
- Explain LRU, and the key fact most candidates miss: **Linux does not track exact LRU order. It approximates it.**
- Explain the hardware "accessed bit" and how the kernel uses it.
- Describe the Linux active and inactive lists, `kswapd`, and what happens to the evicted page.
- Compare FIFO, LRU and the ideal OPT algorithm using a worked example, and explain Belady's anomaly.
- Mention modern refinements (multi-gen LRU) without overclaiming.

---

## 1. Start with a tiny bookshelf

You have a bookshelf with room for 3 books and a big library across town. You are studying, and you keep needing different books. Whenever the shelf is full and you need a new book, you must send one back. Which one?

- **The one that has been there longest?** Maybe you have used it all day.
- **A random one?** You might send back the one you are reading.
- **The one you have not touched for the longest time?** That sounds sensible. If you have ignored it for hours, you probably do not need it right now.
- **The one you will not need for the longest time in the future?** That is perfect, but you cannot know the future.

You have just invented the main page replacement algorithms:

| Idea | Name |
|---|---|
| Send back the one that arrived first | **FIFO** |
| Send back the one unused for the longest time | **LRU** (least recently used) |
| Send back the one needed furthest in the future | **OPT** (optimal, impossible in practice) |

LRU is the practical favourite because of one assumption, **locality of reference**: *a page used recently is likely to be used again soon, and a page ignored for a long time is likely to stay ignored.* Real programs behave this way, so LRU works well.

---

## 2. The setting: when does the kernel need to choose?

From Lesson 2.1: a page fault needs a free RAM frame. If none is free, the kernel must **reclaim** one, which means choosing a **victim** page, saving it if necessary, and reusing its frame.

Linux does not wait until RAM is totally full. It uses **watermarks** (thresholds on free memory):

| Free memory falls to | What happens |
|---|---|
| **Low watermark** | The background kernel thread **`kswapd`** wakes up and reclaims pages asynchronously, in the background |
| **Min watermark** | **Direct reclaim**: the program that asked for memory is paused until enough pages are freed. This is when you feel the slowdown |
| Reclaim cannot free enough | The **OOM killer** is invoked |

So the answer to "when do pages move to disk?" is **before RAM is full**, in the background, so applications rarely have to wait.

---

## 3. The ideal and the real: why not track exact LRU?

To follow exact LRU, the kernel would need to know, for every page, *when it was last touched*. The first idea is natural: move a page to the front of a list every time it is accessed.

**The problem: a memory access happens in nanoseconds, and the kernel is not involved in it.** Reading or writing a mapped page is done entirely by the CPU and MMU, with no kernel code running. To maintain an exact LRU list the kernel would have to run on every single memory access. That would slow the machine down by a factor of many.

So real systems do something smarter. **They ask the hardware to leave a small hint, and sample it occasionally.**

---

## 4. The accessed bit: the hardware's hint

Every entry in a page table carries some status bits. Two matter here:

| Bit | Set by | Meaning |
|---|---|---|
| **Accessed (referenced) bit** | The MMU hardware, automatically, on any read or write to the page | "This page was touched since the bit was last cleared" |
| **Dirty bit** | The MMU hardware, on a write | "This page has been modified" |

The cost to the program is zero. The hardware sets the bit as a side effect of the access it was already doing.

The kernel's side of the deal:
1. The kernel **clears** the accessed bit at some moment.
2. It lets time pass.
3. It **looks** at the bit later. If it is 1, the page was used in the meantime. If it is 0, the page sat idle for the whole interval.

That one bit is enough to say "used recently" or "not used recently". You lose the exact order, and you keep the part that matters.

**How does the kernel find the accessed bit of a page?** A single physical page can be mapped by several processes, so the kernel uses a reverse mapping (**rmap**) to find every page table entry that points to the frame, and checks them all.

**What about pages read through `read()` and `write()`?** File data read that way sits in the page cache with no process page table entry pointing at it, so there is no hardware bit to check. For those, the kernel marks the page as accessed itself, in software, when the system call touches it.

---

## 5. Making the hint into an algorithm: second chance and the clock

Now we have a bit. How do we use it? Start with the simplest scheme.

### Second chance (the clock algorithm)

Arrange the frames in a circle with a "hand" that points at the next candidate. To find a victim:

1. Look at the page under the hand.
2. If its accessed bit is **1**: it was used recently. **Clear the bit to 0 and move on.** It earned a second chance.
3. If its accessed bit is **0**: it has not been used since the hand last passed. **Evict it.**

![The clock algorithm in three steps](diagrams/clock-algorithm.png)

In the diagram, memory is full with pages 1, 2 and 3, all recently used (ref bit 1). Page 4 arrives. The hand sweeps and clears all three bits to 0, comes back round to frame 0, finds page 1 at bit 0, and evicts it. Page 4 takes its place with bit 1.

Why this is clever: a page that is **actually in use** keeps getting its bit set again by the hardware between sweeps, so the hand keeps sparing it. A page that is **idle** has its bit cleared on one pass and still 0 on the next, so it is evicted. The hardware does the observing and the kernel does only a little work.

Clock is an approximation of LRU: it separates "used since my last visit" from "not used", but not exactly how long ago.

### Aging: keeping a little history

Second chance only remembers one interval. A refinement, called **aging** (an approximation known as NFU with aging), gives each page a small counter that remembers several intervals. At every tick, for each page:

> counter = (counter shifted right by one) with the accessed bit placed in the leftmost position

so the newest information carries the most weight. Below, counters are 4 bits wide. Each of the three pages is used **exactly twice**, but at different times:

| Tick | A accessed | B accessed | C accessed | A counter | B counter | C counter |
|---|---|---|---|---|---|---|
| 1 | yes | no | yes | 1000 | 0000 | 1000 |
| 2 | yes | yes | no | 1100 | 1000 | 0100 |
| 3 | no | yes | no | 0110 | 1100 | 0010 |
| 4 | no | no | yes | 0011 | 0110 | 1001 |

After tick 4: A = 0011 (3), B = 0110 (6), C = 1001 (9). **A is the least recently used and is evicted.** A plain count of uses would say all three are tied at two. Aging breaks the tie by recency: A was last used at tick 2, B at tick 3, and C at tick 4. This is how an approximation recovers most of what exact LRU would know.

---

## 6. How Linux does it: active and inactive lists

Linux does not run a literal clock or aging counters. It uses **lists** that combine the ideas above. Each memory zone (per NUMA node, and per memory cgroup) keeps separate lists for the two kinds of reclaimable memory:

- **Anonymous pages** (heap, stack): active and inactive lists.
- **File-backed pages** (the page cache): active and inactive lists.

![How a page moves between the lists and out of memory](diagrams/reclaim-lists.png)

The behaviour:

1. A page enters memory and generally starts on the **inactive** side (the exact rules vary by page type and kernel version).
2. If it is **referenced again**, it is promoted to the **active** list: it has proved useful.
3. The active list is kept to a size relative to the inactive list. When it grows too long, its oldest pages are **demoted** to the inactive list.
4. When memory is low, `kswapd` scans the **tail of the inactive list**, the oldest pages. For each one it checks the accessed bit:
   - **Set:** the page was used since the last look. It gets a **second chance** and goes back to the active side.
   - **Clear:** it is idle. It becomes a victim.

This is a "two-handed" idea in disguise: promotion on reference, demotion over time, and eviction from the cold end.

**Why two lists and not one?** Scan resistance. Imagine a program streaming through a huge file once. If every page entered the "hot" end of a single LRU list, the stream would push out genuinely useful pages. With the inactive list as the entry point, a page read once and never again is evicted from the inactive tail without ever being promoted. Pages that are used a second time get promoted and are protected. This is the practical weakness of pure LRU being repaired.

![A page's life: hot, cold, swapped](diagrams/page-life.png)

---

## 7. What actually happens to the chosen page

"Moving pages to disk" is one of three outcomes, depending on the page:

| Victim | Action | Cost of getting it back |
|---|---|---|
| **Clean file page** (e.g. program code, an unmodified cached file) | **Dropped.** Nothing is written. | Re-read from its file |
| **Dirty file page** (a modified cached file) | **Written back to its file**, then freed | Re-read from its file |
| **Anonymous page** (heap, stack) | **Written to swap**, then freed | Read back from swap (major fault) |

The steps for an anonymous page:

1. Pick the victim (previous sections).
2. Find a free slot in swap.
3. Write the page's contents to that slot (asynchronously).
4. Rewrite the page table entry: **present = 0**, and record "swap slot N" in it.
5. Release the RAM frame for reuse.

Later, if the program touches that page, the CPU finds present = 0 and raises a page fault. The kernel reads the slot back in, picks a frame, fixes the page table entry, and the program resumes. This closes the loop with Lesson 2.1.

The kernel prefers evicting **clean file pages first** where it can, since they cost nothing to drop. `vm.swappiness` (default 60, range 0 to 200) sets the balance between reclaiming file pages and anonymous pages.

---

## 8. Comparing algorithms with a worked example

Take this sequence of 20 page references and a machine with **3 frames**:

`7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1`

Counting page faults:

![Page faults for FIFO, LRU and OPT on the same reference string](diagrams/fifo-lru-opt.png)

| Algorithm | Page faults | Idea |
|---|---|---|
| FIFO | 15 | Evict the page that arrived first |
| LRU | 12 | Evict the page unused for longest |
| OPT | 9 | Evict the page needed furthest in the future (impossible in practice, used as the yardstick) |

LRU does the first few steps like this (the list is ordered oldest to newest; **F** marks a fault):

| Ref | Fault | Frames, oldest to newest |
|---|---|---|
| 7 | F | 7 |
| 0 | F | 7, 0 |
| 1 | F | 7, 0, 1 |
| 2 | F, evicts 7 | 0, 1, 2 |
| 0 | hit | 1, 2, 0 |
| 3 | F, evicts 1 | 2, 0, 3 |
| 0 | hit | 2, 3, 0 |
| 4 | F, evicts 2 | 3, 0, 4 |

On the fourth reference (to page 2), LRU had to evict 7, which really was the oldest. On the reference to 3, it evicted 1, which had not been touched since step 3. Notice that page 0 stayed in memory throughout: each time it is hit, it moves to the "newest" end. That is LRU doing its job.

### Belady's anomaly

You would expect that more memory never makes things worse. FIFO breaks that rule. With the reference string `1 2 3 4 1 2 5 1 2 3 4 5`:

| Frames | FIFO faults | LRU faults |
|---|---|---|
| 3 | 9 | 10 |
| 4 | **10** | 8 |

With FIFO, **more memory produced more faults** (9 to 10). This is **Belady's anomaly**. LRU never does this, because it is a *stack algorithm*: the set of pages kept with N frames is always contained in the set kept with N+1 frames.

### Where LRU is weak

If a program loops over 4 pages in a cycle with only 3 frames, LRU always evicts exactly the page it needs next. Result on 20 references: **20 faults, every reference misses**, where OPT would manage 9. Sequential scans larger than memory cause this. It is one reason Linux uses the two-list design (Section 6) instead of a pure LRU.

---

## 9. Modern refinements (mention these, do not oversell)

### 9.1 Working-set detection (refault tracking)

When Linux evicts a file page, it keeps a small "shadow entry" in the page cache recording roughly when it left. If the page is read again soon (a **refault**), the kernel can tell it was evicted too early, so it puts the page straight onto the active list and treats it as part of the working set. This lets the kernel notice thrashing patterns the plain lists cannot.

### 9.2 Multi-generational LRU (MGLRU)

An alternative reclaim implementation added in **Linux 6.1**. Instead of two lists, pages are grouped into **generations** by age. In the kernel's own words, the oldest generation holds the coldest pages and the newest the hottest. It clears the accessed bit in large batches and uses it to move pages between generations. The kernel documentation says it aims to improve reclaim "under memory pressure" and lower CPU use by `kswapd`. It also has a setting, `min_ttl_ms`, to protect the working set of the last N milliseconds from eviction. Whether it is active depends on the kernel configuration. The switch is `/sys/kernel/mm/lru_gen/enabled`.

**Interview framing:** "Classic Linux uses active and inactive lists. Newer kernels, from 6.1, offer multi-generational LRU, which keeps pages in age generations. Both approximate LRU using the hardware accessed bit."

### 9.3 Other things that complicate "least recently used"

- **Dirty pages** need writing back, so they cost more to evict.
- **Locked and pinned pages** (`mlock`, kernel data, DMA buffers) are not reclaimable.
- **Memory cgroups** reclaim within their own limit, so a container can be reclaimed hard while the host has free RAM.
- **Huge pages** are evicted as a unit unless split.

---

## 10. Common misconceptions

| What people say | What is true |
|---|---|
| "The kernel keeps an exact list of pages in LRU order." | It would be far too expensive. It uses hardware accessed bits sampled periodically, and lists, to **approximate** LRU. |
| "The kernel sees every memory access." | No. The CPU and MMU handle accesses without involving the kernel. The hardware just sets a bit. |
| "Least recently used pages always go to swap." | Clean file pages are simply dropped. Only anonymous pages go to swap. |
| "Swap only happens when RAM is full." | `kswapd` starts at the low watermark, before RAM is full. |
| "More frames always mean fewer faults." | True for LRU, false for FIFO (Belady's anomaly). |
| "LRU is optimal." | OPT is optimal and unrealisable. LRU is a good, practical approximation, with known weak spots such as large sequential scans. |

---

## 11. Tell it like this

This is the narration for Q4. It assumes you planted the hook in Q3: "pages that haven't been used recently". The interviewer has just picked it up.

**Step 1. Start with the honest, insightful point (15 seconds).**
> "That's a good question, because exact LRU is actually too expensive to do. The kernel would have to update a list on every single memory access, and memory accesses are handled by the CPU without the kernel being involved. So Linux **approximates** LRU, using help from the hardware."

*Why it works:* it shows you know the real answer is an approximation. Most candidates describe textbook LRU and never mention this.

**Step 2. The hardware hint (25 seconds).**
> "Each page table entry has an **accessed bit**. The MMU sets it automatically whenever the page is read or written. It costs the program nothing. The kernel periodically **clears** that bit and **looks at it later**. If it's set, the page was used in between. If not, it sat idle. That's enough to tell recently used from not recently used."

**Step 3. How Linux organises it (30 seconds).**
> "Linux keeps pages on **active** and **inactive** lists, separately for anonymous memory and file-backed memory. A page that gets referenced again is promoted to the active list. Over time old active pages are demoted. When free memory drops below a threshold, a kernel thread called **kswapd** wakes up and scans the **tail of the inactive list**, the oldest pages. If a page's accessed bit is set, it gets a second chance. If not, it's evicted."

*Say "second chance" clearly. It signals you know the clock-style idea.*

**Step 4. What eviction means (20 seconds).**
> "What happens next depends on the page. A clean file-backed page is just **dropped**, because it can be re-read from its file. A dirty one is **written back** first. Only **anonymous** pages, like heap and stack, are **written to swap**. The page table entry is then marked not present, and if the program touches the page again, it page-faults and the kernel reads it back."

**Step 5. Optional depth if the interviewer's face says "go on" (15 seconds).**
> "Newer kernels, from 6.1, also offer multi-generational LRU, which groups pages into age generations, but it's the same idea: approximating recency using the accessed bit."

Total: about 105 seconds. Stop at Step 4 if the interviewer looks satisfied. Steps 1 and 2 are the heart.

---

## 12. Self-test

<details>
<summary>1. Why doesn't the kernel keep an exact LRU list?</summary>

Memory accesses are performed by the CPU and MMU without the kernel running. Maintaining an exact order would require the kernel to intervene on every access, which would make the system far too slow.
</details>

<details>
<summary>2. What is the accessed bit and who sets it?</summary>

A bit in the page table entry. The MMU hardware sets it automatically whenever the page is read or written. The kernel clears it and checks it later to see whether the page was used in between.
</details>

<details>
<summary>3. Describe the second-chance (clock) algorithm.</summary>

Frames sit in a circle with a hand. At each candidate: if the accessed bit is 1, clear it and move on (a second chance). If it is 0, evict the page.
</details>

<details>
<summary>4. How does Linux organise pages for reclaim?</summary>

In active and inactive lists, separately for anonymous and file-backed pages. Referenced pages are promoted, old active pages are demoted, and `kswapd` reclaims from the tail of the inactive list, giving referenced pages a second chance.
</details>

<details>
<summary>5. When does <code>kswapd</code> run, and what is direct reclaim?</summary>

`kswapd` runs in the background when free memory falls to the low watermark. If free memory falls to the min watermark, the allocating process does direct reclaim itself and is paused until pages are freed.
</details>

<details>
<summary>6. What happens to the page when it is evicted?</summary>

Clean file page: dropped. Dirty file page: written back to its file and freed. Anonymous page: written to swap and freed. The page table entry is marked not present, and a later access causes a page fault that brings it back.
</details>

<details>
<summary>7. What is Belady's anomaly, and does LRU suffer from it?</summary>

With FIFO, giving a process more frames can increase page faults (for example 9 faults with 3 frames and 10 with 4 on a classic string). LRU does not, because it is a stack algorithm.
</details>

<details>
<summary>8. Why does Linux use two lists instead of one pure LRU list?</summary>

Scan resistance. Pages read once, such as a large file streamed through, enter the inactive list and leave without displacing pages that have proved useful by being referenced more than once.
</details>

<details>
<summary>9. What is multi-generational LRU?</summary>

An alternative reclaim implementation added in Linux 6.1. It groups pages into generations by age and uses accessed-bit scanning to move them, aiming at better behaviour under memory pressure and lower reclaim CPU cost.
</details>

---

## 13. One-paragraph summary

When RAM runs low, the kernel has to evict pages, and the best candidates are the least recently used ones, based on the assumption that recent use predicts future use. Exact LRU would require the kernel to track every memory access, which is impossible, so Linux approximates it. The hardware sets an accessed bit in the page table whenever a page is touched. The kernel clears and samples that bit, promotes referenced pages to an active list, demotes old ones, and lets `kswapd` evict from the cold end of the inactive list, giving referenced pages a second chance. Clean file pages are dropped, dirty ones written back, and anonymous pages written to swap. Newer kernels refine this with generations, but the principle is the same.

**Next:** `interview-prep.md` and `cheatsheet.md` in this folder, then Lesson 2.3 (monitoring CPU and memory) and Lesson 2.4 (the real-time kernel).
