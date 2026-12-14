# Interview Prep: Virtual Memory and Swap (Q3)

## The question, word for word

> "Suppose you need to execute a program that uses 300 GB of memory, but your system only has 256 GB. What operating-system feature could help you overcome this limitation?"

**Type:** scenario. **Shape:** restate, name the feature, explain the mechanism, state the cost, close with judgement. (See `00-roadmap/02-how-to-answer.md`, section 3.)

**What the interviewer is listening for:** the words "virtual memory", "paging" or "swap"; whether you understand pages and demand loading; and whether you know it is slow. A strong answer also hints at what comes next.

---

## The 30-second answer

> "Virtual memory, backed by swap space on disk. Each process gets its own virtual address space divided into pages, and the kernel maps those pages to RAM or to disk. The program doesn't need all 300 GB in RAM at once. Pages are loaded on demand, and when RAM is full the kernel moves pages that haven't been used recently out to swap. The trade-off is speed: disk is far slower than RAM, so it only works well if the program's working set fits in memory. Otherwise the system thrashes."

---

## The narrated answer (about 95 seconds)

Read the **Say** column aloud. The **Delivery** column tells you how.

| Beat                    | Say                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Delivery                                                                                |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| **1. Restate and name** | "So the program wants more memory than the machine physically has. The feature that makes that possible is **virtual memory**, with **swap space** on disk as the overflow."                                                                                                                                                                                                                                                                                | Calm and direct. Name the feature in the first sentence. Short pause after.             |
| **2. Mechanism**        | "Each process gets its own virtual address space, split into fixed-size pages, normally 4 KB. The kernel keeps a page table that maps each virtual page either to a frame in RAM or to a spot on disk. The program doesn't need all 300 GB in RAM at once. Pages are loaded **on demand**: when the program touches a page that isn't in RAM, the CPU raises a **page fault**, the kernel brings the page in, and the program carries on without noticing." | Slow down on "on demand" and "page fault". These are the key terms.                     |
| **3. The hook**         | "When RAM fills up, the kernel moves the pages that **haven't been used recently** out to swap, to make room for the pages the program needs now."                                                                                                                                                                                                                                                                                                          | Lean on "haven't been used recently". This sentence invites Q4. Do not explain how yet. |
| **4. The cost**         | "The catch is speed. Disk is thousands of times slower than RAM. If the program's **working set**, the pages it actively uses, fits in RAM, it runs fine and swap just holds cold data. If it doesn't fit, the system **thrashes**: it spends its time moving pages instead of doing useful work."                                                                                                                                                          | Serious tone. This is the sentence that shows engineering sense.                        |
| **5. Practical close**  | "On Linux I'd also check the overcommit setting and the swap size, because by default the kernel refuses a single allocation larger than RAM plus swap. And depending on the program I'd consider memory-mapping the data file, processing it in chunks, or just adding RAM. Swap is a safety net, not a plan."                                                                                                                                             | Then stop. Do not fill the silence.                                                     |

### If the interviewer interrupts

- **After beat 1:** "Right, so the feature is virtual memory." Then answer their question, and return to your next beat.
- **After beat 3 with "how do you know which pages?":** that is the hook working. Go to Q4's narrated answer.
- **After beat 4 with "so is swap a good idea?":** "It depends on the working set. As a safety net yes. As a routine plan, no."

### The hook, explained

An interviewer cannot ask about something you never said. The sentence in beat 3, "pages that haven't been used recently", is the natural lead-in to "how does the system track that?" That is the real follow-up in your list (Q4 begins "You mentioned moving the least recently used pages"). Prepare for it before you plant it. Lesson 2.2 covers it.

---

## Follow-up questions and answers

**Q. What is a page, and how big is it?**
A fixed-size block of memory, the unit the kernel maps and moves. On x86-64 Linux the normal size is 4 KiB. Larger "huge pages" of 2 MiB or 1 GiB also exist.

**Q. What is a page table?**
The per-process map the kernel maintains from virtual pages to physical frames, or to a swap location. The CPU's MMU reads it to translate addresses, and caches recent translations in the TLB.

**Q. What is a page fault? Is it an error?**
It is what happens when a program touches a page that is not currently mapped to RAM. The CPU hands control to the kernel, which loads the page and resumes the program. It is normal and happens constantly. It becomes a program crash only when the address is invalid, which gives `SIGSEGV`, the "segmentation fault".

**Q. What is the difference between a minor and a major page fault?**
A minor fault needs no disk read, for example a first touch that needs a zero-filled frame, or a file page already in the page cache. A major fault needs disk I/O, such as reading a page back from swap. Major faults are the expensive ones.

**Q. What is demand paging?**
Loading a page into RAM only when it is first touched, instead of when it is allocated. It is why allocating memory is cheap and why a program can have a bigger address space than RAM.

**Q. What is swap, and what is the difference between virtual memory and swap?**
Swap is disk space used as overflow for memory pages, a partition or a file. Virtual memory is the whole translation and paging mechanism. Swap is one backing store for it. A system with no swap still uses virtual memory.

**Q. Which pages go to swap?**
Only anonymous pages, such as heap and stack, because nothing else holds their contents. File-backed pages use their own file as backing store: clean ones are just dropped and re-read later, dirty ones are written back to the file.

**Q. What is thrashing, and how do you recognise it?**
When the working set exceeds RAM, so the system constantly evicts pages it will need again soon. The disk is busy and the CPU is mostly idle. `vmstat` shows high `si` and `so`, load average is high while CPU use is low, and the machine feels frozen.

**Q. What is the working set?**
The set of pages a program is actively using during a time window. If it fits in RAM the program runs well, whatever its total size.

**Q. How would you check swap and memory on a Linux system?**
`free -h` for a summary, `swapon --show` or `/proc/swaps` for swap devices, `vmstat 1` to watch swap in and out (`si`, `so`), and `/proc/meminfo` for detail such as `SwapTotal`, `SwapFree` and `CommitLimit`.

**Q. What is overcommit?**
Linux lets programs allocate more memory than exists, since most never touch everything they allocate. `vm.overcommit_memory` controls it. Mode 0 (the default) refuses obvious overcommits, such as a single request larger than RAM plus swap. Mode 1 always allows. Mode 2 never allows more than swap plus a percentage of RAM.

**Q. Why might `malloc` for 300 GB fail even though virtual address space is huge?**
Address space is not the limit. The overcommit policy is. In default mode, a single request larger than RAM plus swap is refused, so with no swap the 300 GB request fails.

**Q. What is the OOM killer?**
The kernel's last resort when RAM and swap are exhausted and nothing more can be reclaimed. It picks a process by a badness score (`oom_score`, adjustable with `oom_score_adj`) and kills it to free memory. The kernel log shows "Out of memory: Killed process".

**Q. What is the difference between VSZ and RSS?**
VSZ is the total virtual memory the process has mapped, everything it asked for. RSS is the part currently resident in RAM.

**Q. Does swap help if the machine has lots of RAM?**
Rarely for speed. It still gives a safety margin and lets the kernel move truly idle anonymous pages out so RAM can be used for file cache. Many cloud images run without swap by design.

**Q. What is `swappiness`?**
A kernel setting (default 60, range 0 to 200) that balances evicting anonymous pages to swap versus dropping file cache. Lower values favour keeping anonymous memory in RAM. It is a preference, not an on/off switch.

**Q. What other benefits does virtual memory give?**
Isolation between processes, sharing of common pages such as library code, copy-on-write for fast `fork`, memory-mapped files, and a simple flat address space for programmers.

**Q. If the program must really use all 300 GB hot, what would you do?**
Swap would thrash. I'd add RAM or spread the work across machines. If the code is mine, I'd restructure it to work in chunks. Swap is for cold data, not for a hot working set.

---

## Traps to avoid

| Trap                                  | Why it hurts                                      | Say this instead                                                      |
| ------------------------------------- | ------------------------------------------------- | --------------------------------------------------------------------- |
| "Swap." and nothing else              | Sounds like a one-word recall, and no depth       | Name virtual memory first, then swap as its backing store             |
| "Swap is extra RAM."                  | A conceptual error interviewers listen for        | "Swap is slow overflow. It extends capacity, not speed."              |
| Forgetting the cost                   | Reads as textbook                                 | Always say the working set and thrashing sentence                     |
| "It just uses the hard drive as RAM." | Oversimplified, and wrong about file-backed pages | "Anonymous pages go to swap. File pages use their file."              |
| Claiming "it always works"            | Ignores overcommit refusals and OOM               | "It works if the working set fits, and subject to overcommit policy." |

## If you blank out

> "It's virtual memory. The system keeps only the pages in use in RAM and moves the rest to disk, and brings them back when needed. It lets the program run, but slowly if it needs more than RAM at once."

## Delivery notes

- The most valuable single sentence is beat 3 (the hook), then beat 4 (the cost). If you only have 30 seconds, keep those two.
- Do not say "swapping" and "paging" interchangeably without a hint. Say: "paging, which people also call swapping".
- Expect "how does the system choose which pages to move?" next. Move straight to Lesson 2.2.
