# Lesson 2.1: Virtual Memory and Swap

> **Interview question (Q3):** "Suppose you need to execute a program that uses 300 GB of memory, but your system only has 256 GB. What operating-system feature could help you overcome this limitation?"
> **Priority:** High. **Reading time:** about 35 minutes.
> **Leads into:** Q4 (how the system picks which pages to move to disk). Your answer to this question should plant that thread on purpose. Section 12 shows how.

## What you will be able to do after this lesson

- Name the feature (virtual memory, with swap as its backing store) and explain how it works in plain words.
- Explain pages, page tables, page faults and demand paging with a worked example.
- Say honestly what it costs, and describe thrashing.
- Explain the Linux details that make this scenario interesting: overcommit, the OOM killer, and why a 300 GB request can be refused outright.
- Offer alternatives, so your answer sounds like an engineer's and not a textbook's.

---

## 1. Start with a desk and a warehouse

Imagine you are writing a huge report. The source material is 300 stacks of documents, but your desk holds only 256 stacks.

You do not give up. You notice that at any moment you are only working with a handful of those stacks. So you keep the ones you are using on the desk, and you put the rest in a warehouse down the corridor. When you need a stack that is in the warehouse, you walk over, bring it back, and, if the desk is full, you send one you are not using back to the warehouse to make room.

The trick that makes this work smoothly is an index. You keep a card file that says, for every stack, "on the desk, at position 7" or "in the warehouse, shelf 41". You never have to remember where anything is. You just ask for stack 3 and the index tells you.

That is virtual memory:

| Desk and warehouse | The computer |
|---|---|
| Desk | RAM |
| Warehouse | Swap space on disk |
| A stack of documents | A page of memory (usually 4 KB) |
| The card file | The page table |
| Walking to the warehouse | A page fault, and a slow disk read |
| You, who never have to think about where things are | The running program |

Where the analogy breaks: the walk to the warehouse is not a little slower than reaching across your desk. In a real machine it is thousands to millions of times slower. That one fact drives most of the rest of this lesson.

---

## 2. The problem virtual memory solves

There are three problems at once:

1. **Memory is finite.** A machine has, say, 256 GB of RAM, and programs can ask for more.
2. **Many programs share one machine.** Each must believe it has memory of its own, and none may read or damage another's.
3. **Programs should not need to know the hardware.** A program should not have to be rewritten because it runs on a machine with a different amount of RAM.

Virtual memory solves all three with one idea: **programs never use physical addresses. They use virtual addresses, and the kernel and the CPU translate them.**

---

## 3. Virtual memory in three ideas

### Idea 1: every process gets its own virtual address space

When a program starts, the kernel gives it a private range of addresses. On a typical 64-bit Linux system on x86-64, a process can use up to 128 TiB of virtual addresses. Two different programs can both use "address 5000", and these refer to different physical memory, so they cannot interfere.

300 GB is a tiny fraction of that range. **Address space is not the limit. Physical RAM is.**

### Idea 2: memory is cut into pages

The address space and RAM are both divided into fixed-size blocks. A block of virtual memory is a **page**. A block of physical RAM is a **frame**. On x86-64 the normal page size is 4 KiB. A 300 GB program therefore has about 79 million pages.

### Idea 3: a page table maps pages to frames, or to "not present"

For each process, the kernel keeps a **page table**: a map from each virtual page to where it currently lives. An entry says either:
- **present:** "this page is in RAM, in frame number N", or
- **not present:** "this page is in swap at slot N", or "this page has never been touched", or "this page belongs to a file".

The hardware that performs translation is the **MMU** (memory management unit), built into the CPU. A small cache of recent translations, the **TLB**, makes it fast, so the kernel is not consulted on every access.

![Virtual pages, the page table, and where the data really lives](diagrams/address-translation.png)

**Worked example. Translating an address.** Page size is 4096 bytes. The program touches virtual address 6000.

1. 6000 ÷ 4096 = 1, remainder 1904. So it is **page 1, offset 1904**.
2. The page table says page 1 is present in **frame 2**.
3. Physical address = 2 × 4096 + 1904 = **10096**.

The program used address 6000. The memory chip sees 10096. The program never knows.

Now the program touches address 13000. That is 13000 ÷ 4096 = 3, remainder 712, so **page 3, offset 712**. The page table says page 3 is **not present** and sits in swap slot 41. The CPU cannot complete the access. It raises a **page fault**. Section 5 follows that.

**Fun fact for the interview.** If all 79 million pages of a 300 GB program were mapped, the page tables alone would cost around 600 MB (about 8 bytes per entry). Virtual memory has overhead, and the kernel pays it willingly.

---

## 4. The headline: demand paging

Here is the answer to "how can a program use more memory than I have?"

**A program does not need all its memory at once.** Nearly every program has a *working set*: the pages it is actively using during the current period. The rest are idle most of the time.

**Demand paging** means pages are brought into RAM only when they are touched, not when they are allocated. Two consequences:

1. **Allocating is cheap.** When a program calls `malloc(300 GB)`, Linux usually just records "this address range is valid". No RAM is used yet. A page gets a physical frame the first time it is touched.
2. **RAM acts like a cache for a much bigger store.** Hot pages sit in RAM. Cold pages wait in swap or in their files. As long as the working set fits in RAM, the program runs at nearly full speed even though the total is bigger than RAM.

---

## 5. What a page fault really is

A page fault is not an error. It is how the CPU asks the kernel for help with a page that is not currently mapped to RAM. To understand it, start with a hotel.

### 5.1 Booking a room versus sleeping in it

You phone a hotel and book a room for a year. The hotel only writes your name in its booking book. **No room is prepared yet.** The first night you walk in, staff find a free room, **clean it until it is empty**, give you the key and note the room number. Every later night, you just walk in.

| In the hotel | In the computer |
|---|---|
| Booking a room | The program **asks for memory** (`malloc`). The kernel only records "these addresses are valid" and uses **no RAM** |
| The first night you walk in | The **first touch**: the first time the program reads or writes that page |
| Staff preparing the room | The **page fault**, handled by the kernel |
| Cleaning the room until it is empty | **Zero-filling** a frame (setting all of its 4 KB to 0) |
| The key and the room number | The **page-table entry** |
| Every later night | Normal fast access, **no fault** |

Why zero-fill? The frame may have held **another program's data** a moment ago, such as a password. Wiping it to zeros before handing it over means nothing leaks between programs. It also means brand-new memory always reads as 0.

### 5.2 The same story as a timeline

| Moment | What happens | RAM used |
|---|---|---|
| The program asks for 300 GB | The kernel records "valid". The page table has no entries yet | 0 |
| The program touches a byte in page 1 for the **first time** | No page-table entry, so the CPU stops and calls the kernel: a **page fault** | 0 |
| The kernel handles it | It takes a free frame, **fills it with zeros**, and records "page 1 lives in frame 237" | 4 KB |
| The CPU retries | The access works. The program never noticed | 4 KB |
| The program touches page 1 again | An entry exists, so **no fault** | 4 KB |

**Demand paging** is exactly this: a page gets a real frame **only when it is touched**, not when it is requested. Asking for 300 GB is therefore cheap, and only the pages actually used consume RAM.

![The path of a memory access, including the page fault](diagrams/page-fault-flow.png)

### 5.3 Measured on a real machine

On a Mac with 16 KB pages, a program asked for 1 GB, then did three things:

```
1. READ a byte never written:  value 0 (zero-filled), 1 fault
2. FIRST touch, 8,192 pages:    8,191 faults, 0 major, ~4.0 us/page
3. SECOND touch, same pages:        0 faults, 0 major, ~1.0 us/page
```

One fault per page on the first touch, none on the second, and about four times faster. (`us` means microseconds.) That is demand paging, measured. (The numbers differ per machine. The pattern does not.)

### 5.4 Minor, major and invalid faults: one question tells them apart

When a fault happens, the kernel asks: **"Do I have to read from the disk to fix this?"**

| | **Minor fault** | **Major fault** | **Invalid fault** |
|---|---|---|---|
| The question | No disk read needed | Yes, read from disk | Is this address allowed at all? No |
| Picture | A fresh blank sheet from the drawer on your desk | Walking to the warehouse | Asking for something that does not exist |
| Examples | **First touch of new memory** (a zero-filled frame). Or the data is **already in RAM** and only needs linking to this program, such as library code another program already loaded | **Swap-in** of a page moved out earlier. Or a **file page not in memory yet** | An address in no valid mapping |
| Cost | About a microsecond or a few | About 100 microseconds (NVMe SSD) to 10 milliseconds (spinning disk) | The process is killed |
| Result | The program barely notices | The program sleeps while the disk works | `SIGSEGV`: a "segmentation fault" |

So a segmentation fault is simply a page fault the kernel **refused** to fix.

If there is no free frame when the kernel needs one, it must first **reclaim** one: pick a page that has not been used recently, write it out if necessary, and reuse its frame. How it picks is the whole of Lesson 2.2.

---

## 6. Swap: the warehouse

**Swap** is disk space the kernel can use as overflow for memory pages. It is a dedicated partition or an ordinary file (Ubuntu installers commonly create a swap file such as `/swap.img`; many cloud images have none configured). The kernel manages it directly.

What goes to swap? Not everything:

| Type of page | Example | When evicted |
|---|---|---|
| **Anonymous** | Heap, stack: memory with no file behind it | **Must be written to swap**, because there is nowhere else to store it |
| **File-backed, clean** | Program code, a cached file that has not changed | **Just dropped.** It can be re-read from its file. No swap needed |
| **File-backed, dirty** | A cached file that was modified | Written back to its file, then dropped |

This table is a favourite deep question. The takeaway: **swap only ever holds anonymous memory.** File-backed pages use their own file as their backing store. That is why a 300 GB *memory-mapped file* that is read-only, or shared and written back to the file, can be handled without any swap at all. One exception to remember: if a program maps a file as private and writable, the pages it modifies become anonymous copies, and those do need swap.

Useful vocabulary:
- **Swapping out** (or paging out): writing a page to swap and freeing its frame.
- **Swapping in** (or paging in): reading it back after a major page fault.
- **VSZ** (virtual size): everything the process has asked for. **RSS** (resident set size): the part currently in RAM.

![How a 300 GB program might sit on a 256 GB machine](diagrams/where-the-300gb-lives.png)

---

## 7. The honest cost: swap is a safety net, not extra RAM

Disk is not just a little slower than RAM. The average time of a memory access depends on how often an access misses RAM:

> average access time = (1 − p) × RAM time + p × fault time

Using rounded figures: RAM about 100 ns, a fault served from an NVMe SSD about 100 µs, from a spinning disk about 10 ms.

![Slowdown versus the share of accesses that go to disk](diagrams/access-time.png)

| Share of accesses that fault | NVMe swap | Spinning-disk swap |
|---|---|---|
| 0.1% | 2x slower | 101x slower |
| 1% | 11x slower | 1001x slower |

Even one access in a hundred going to a spinning disk makes the program a thousand times slower. This is why "the 300 GB program works" and "the 300 GB program works well" are different statements.

### Thrashing

If the working set is larger than RAM, then every page the program brings in forces out a page it will need again very soon. The system spends nearly all its time moving pages and almost none computing. The signs:
- The disk is busy, the CPU is mostly idle (waiting for I/O).
- `vmstat` shows high `si` and `so` (swap in, swap out).
- The system feels frozen, and load average is high while CPU use is low.

This is called **thrashing**, and it is the main way the virtual memory trick fails.

**Rule to remember:** the feature lets the program run. Whether it runs *well* depends on whether the **working set** fits in RAM.

---

## 8. The Linux details that make this scenario real

Many candidates stop at "use swap". The next level is knowing what Linux does when the program asks for 300 GB.

### 8.1 Overcommit

Linux lets programs ask for more memory than exists, because most programs do not touch everything they allocate. The policy is `vm.overcommit_memory`:

| Mode | Name | Behaviour |
|---|---|---|
| **0** (default) | Heuristic | "Obvious overcommits of address space are refused." In the kernel source, a single request larger than total RAM plus total swap is rejected. Anything else is allowed. |
| **1** | Always | Never refuse. Suited to some scientific programs with sparse arrays. |
| **2** | Never | The total committed memory may not exceed swap plus a percentage (default 50%) of RAM. Programs get errors at allocation time instead of being killed later. |

Apply this to the scenario with the default mode 0:
- **256 GB RAM, no swap:** a single 300 GB request is bigger than RAM plus swap (256 GB), so it is **refused**. `malloc` returns NULL, and the program fails immediately.
- **256 GB RAM, 64 GB swap:** the request is smaller than 320 GB, so it is **accepted**. No memory is used yet. Pages arrive as the program touches them.
- You would need roughly 44 GB of swap or more for the single 300 GB request to pass the check.

Note the subtlety that interviewers like: in mode 0 the check applies to *one request at a time*. A program that asks for thirty 10 GB blocks, one after another, passes every individual check. If it then touches more than RAM plus swap can hold, the kernel runs out of options and invokes the OOM killer.

![The decision path for the 300 GB scenario](diagrams/scenario-300gb.png)

### 8.2 The OOM killer

When RAM and swap are both exhausted and the kernel cannot reclaim enough pages, it uses the **OOM (out-of-memory) killer** to sacrifice a process and free its memory. It picks a victim by a "badness" score (visible in `/proc/<pid>/oom_score`, adjustable with `oom_score_adj`). The kernel log records "Out of memory: Killed process ...".

### 8.3 swappiness

`vm.swappiness` (default 60, range 0 to 200) tells the kernel how willingly to evict anonymous pages to swap versus dropping file cache. Lower values favour keeping anonymous memory in RAM. It is a balance, not an on/off switch, and setting it to 0 does not disable swap.

### 8.4 Containers and limits

Inside a container, a cgroup memory limit can trigger the OOM killer even when the host has plenty of free RAM. A 300 GB program in a container limited to 100 GB is killed at its limit. (More in Lesson 8.1.)

---

## 9. Other ways to handle 300 GB on a 256 GB machine

Mentioning one or two of these shows judgement. Swap is the default answer; it is not always the best.

| Approach | Idea | When it fits |
|---|---|---|
| **Add swap** | Give the kernel a bigger warehouse | The program touches 300 GB but only a part at a time |
| **Memory-map the data file (`mmap`)** | The file itself is the backing store. Clean pages are dropped for free, no swap writes (for read-only or shared mappings) | Large read-mostly datasets |
| **Process in chunks (out-of-core)** | Redesign the program to load and finish one slice at a time | When you control the code |
| **Compressed swap (zram or zswap)** | Compress cold pages and keep them in RAM, much faster than disk | When cold data compresses well |
| **More RAM, or spread across machines** | Remove the limit instead of working around it | If the program really needs all 300 GB hot |

---

## 10. Other benefits of virtual memory (common follow-up)

Virtual memory is not only about running big programs. It also gives:
- **Isolation.** One process cannot see or corrupt another's memory.
- **Sharing.** Many processes can map the same physical frames, for example the C library's code.
- **Copy-on-write.** After `fork`, parent and child share pages until one writes. This is why forking a big process is fast.
- **Memory-mapped files.** `mmap` makes a file look like memory.
- **Simpler programming.** Programs see one big flat address space.

---

## 11. Common misconceptions

| What people say | What is true |
|---|---|
| "Swap is extra RAM." | Swap is a slow overflow area. Using it heavily makes the system slow. |
| "Virtual memory means swap." | Virtual memory is the whole mechanism (address translation, paging). Swap is one of its backing stores. A system with no swap still uses virtual memory. |
| "Any swap use means a problem." | Idle pages sitting in swap are harmless. The problem is constant swapping in and out. |
| "300 GB program needs 300 GB of RAM." | Only its working set needs to fit in RAM to run well. |
| "A big VSZ means the program uses a lot of memory." | VSZ is what it has *asked for*. RSS is what it is *using*. |
| "malloc(300 GB) on a 256 GB machine always fails." | In default mode it fails only if the single request exceeds RAM plus swap. With enough swap it succeeds. |

---

## 12. Tell it like this

This is the narration. Say it in your own voice, but keep the order. Each step has a job.

**Step 1. Restate and name the feature (10 seconds).**
> "So the program wants more memory than the machine physically has. The feature that makes that possible is **virtual memory**, with **swap space** on disk as the overflow."

*Why it works:* you show you understood the problem, and you name the feature immediately. The interviewer relaxes.

**Step 2. Explain the mechanism (30 seconds).**
> "Each process gets its own virtual address space, split into fixed-size pages, normally 4 KB. The kernel keeps a page table that maps each virtual page either to a frame in RAM or to a spot on disk. The program doesn't need all 300 GB in RAM at once. Pages are loaded on demand: when the program touches a page that isn't in RAM, the CPU raises a page fault, the kernel brings the page in, and the program carries on without noticing."

**Step 3. Plant the hook (15 seconds). This is deliberate.**
> "When RAM fills up, the kernel moves the pages that **haven't been used recently** out to swap, to make room for the pages the program needs now."

*Why it works:* this is the sentence that leads the interviewer to ask Q4, "how does it know which pages were least recently used?" You are steering toward ground you have prepared.

**Step 4. State the cost (20 seconds).**
> "The catch is speed. Disk is thousands of times slower than RAM. If the program's *working set*, meaning the pages it actively uses, fits in RAM, it runs fine and swap just holds the cold data. If the working set is bigger than RAM, the system thrashes, spending its time moving pages instead of doing useful work."

*Why it works:* naming the cost is what separates a good answer from a textbook answer.

**Step 5. Close with practical judgement (20 seconds).**
> "On Linux I'd also check the overcommit setting and the swap size, because by default the kernel refuses a single allocation larger than RAM plus swap. And depending on the program I'd consider memory-mapping the data file, processing it in chunks, or just adding RAM, since swap is a safety net rather than a plan."

*Why it works:* it shows you have run into real systems. Stop talking after this. Silence is fine.

Total: about 95 seconds. Practise it until the order is automatic.

---

## 13. Self-test

<details>
<summary>1. What OS feature lets a 300 GB program run on a 256 GB machine?</summary>

Virtual memory, using demand paging and swap space on disk as the overflow for pages that do not fit in RAM.
</details>

<details>
<summary>2. What is the difference between virtual memory and swap?</summary>

Virtual memory is the whole mechanism: per-process address spaces, pages, page tables and translation. Swap is disk space the kernel can use to hold pages evicted from RAM. A system with no swap still uses virtual memory.
</details>

<details>
<summary>3. A program touches a page that is swapped out. What happens, step by step?</summary>

The page table entry says "not present". The CPU raises a page fault and the kernel takes over. It finds the page in swap, finds or frees a RAM frame (evicting another page if needed), reads the page in from disk, updates the page table, and the instruction is retried. The program does not notice, except that it was slow.
</details>

<details>
<summary>4. Which pages can be swapped, and which can't?</summary>

Anonymous pages (heap, stack) can be written to swap. File-backed pages do not need swap: clean ones are dropped and re-read from their file, dirty ones are written back to their file first.
</details>

<details>
<summary>5. What is thrashing?</summary>

The working set is larger than RAM, so pages are constantly evicted and re-fetched. The system spends almost all its time on disk I/O, the CPU sits mostly idle, and performance collapses.
</details>

<details>
<summary>6. With default overcommit, can a single 300 GB allocation succeed on a 256 GB machine with no swap?</summary>

No. In heuristic mode the kernel refuses a single request larger than total RAM plus total swap. It would succeed with enough swap (roughly 44 GB or more).
</details>

<details>
<summary>7. Give two alternatives to swap for this scenario.</summary>

Any two of: memory-map the data file, process the data in chunks, use compressed swap such as zram, add RAM or distribute across machines.
</details>

<details>
<summary>8. The program shows VSZ 300 GB and RSS 240 GB. What does that mean?</summary>

It has asked for 300 GB of address space and about 240 GB of that is currently in RAM. The rest is in swap or has never been touched.
</details>

---

## 14. One-paragraph summary

Virtual memory gives every process its own address space made of pages. A page table maps each page to a RAM frame or to a place on disk, and pages are loaded only when touched (demand paging). When RAM is full, the kernel moves pages that were not used recently to swap, which lets a program use more memory than the machine has. Swap is slow, so this only works well if the working set fits in RAM. Otherwise the system thrashes. On Linux, the default overcommit policy refuses a single request larger than RAM plus swap, and the OOM killer is the last resort when memory truly runs out.

**Next:** `interview-prep.md` and `cheatsheet.md` in this folder, then Lesson 2.2 (how the kernel decides which pages are "least recently used").
