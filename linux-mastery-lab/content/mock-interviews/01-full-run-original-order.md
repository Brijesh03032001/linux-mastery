# Mock Interview 1: The Full Run, in the Original Order

**What this is:** the 20 real questions in the order they were asked (see `00-roadmap/00-real-interview-questions.md`), with a time budget and a checklist of what a strong answer contains.

**How to use it**

1. Read the question aloud. **Do not look at the checklist.** Answer aloud, ideally recorded.
2. Open the checklist and tick what you actually said.
3. Score yourself 0 to 2 (0 = missed the core idea, 1 = partly, 2 = clear and complete). Note gaps, then revisit the linked lesson.

**Time budget:** 60 to 100 seconds per answer. The whole run takes about 30 minutes.

**Rules for a realistic run:** no notes, no pausing the recording, answer in full sentences, say "I haven't used it, but I understand it" where that is the truth.

---

## The run

| #   | Question (verbatim)                                                                                                                                                       | Target time | Lesson |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ------ |
| 1   | Can you tell me how your journey with Linux started and what experience you have with Ubuntu itself?                                                                      | 75 s        | 1.4    |
| 2   | What is the difference between the Linux kernel and the Linux shell?                                                                                                      | 80 s        | 1.1    |
| 3   | Suppose you need to execute a program that uses 300 GB of memory, but your system only has 256 GB. What operating-system feature could help you overcome this limitation? | 90 s        | 2.1    |
| 4   | You mentioned moving the least recently used pages from memory to disk. How does that work? How does the system track which pages were least recently used?               | 100 s       | 2.2    |
| 5   | What are environment variables? Can you list common use cases and explain how they get set?                                                                               | 90 s        | 3.2    |
| 6   | What are shared libraries, and why would you prefer using static libraries over shared libraries?                                                                         | 100 s       | 5.1    |
| 7   | Suppose you create a file called fo.sh containing a shell script. When you try to execute it, you get "Permission denied." What is wrong, and how would you fix it?       | 70 s        | 3.4    |
| 8   | What is systemd, and how do you interact with it?                                                                                                                         | 80 s        | 6.1    |
| 9   | What is the difference between systemctl stop, systemctl disable, and systemctl mask?                                                                                     | 80 s        | 6.2    |
| 10  | What is SSH, and roughly how does it work?                                                                                                                                | 85 s        | 7.2    |
| 11  | What is the difference between a hard link and a symlink?                                                                                                                 | 80 s        | 4.2    |
| 12  | Open-source licenses such as Apache and GPL differ in an important way. What is that difference?                                                                          | 75 s        | 9.1    |
| 13  | Why do many open-source projects have a code of conduct?                                                                                                                  | 80 s        | 9.2    |
| 14  | What is the difference between a container and a virtual machine?                                                                                                         | 100 s       | 8.1    |
| 15  | When you launch an instance in a cloud, are you launching a virtual machine or a container?                                                                               | 60 s        | 8.2    |
| 16  | What is the difference between traditional Debian or RPM packaging and more modern approaches such as Snap or Flatpak?                                                    | 100 s       | 5.3    |
| 17  | Have you ever worked with WSL in Windows?                                                                                                                                 | 40 s        | 8.5    |
| 18  | With a real-time kernel, a standard workload may have lower throughput. Why isn't real-time faster?                                                                       | 90 s        | 2.4    |
| 19  | Have you ever worked with OpenStack?                                                                                                                                      | 40 s        | 8.4    |
| 20  | Have you ever worked with FIPS-compliant software?                                                                                                                        | 40 s        | 10.1   |

---

## Checklist: what a strong answer contains

Tick each item you said.

**Q1** (your journey): [ ] when and why you started [ ] one specific example [ ] Ubuntu releases and form [ ] where you are heading [ ] under 90 seconds [ ] only true claims

**Q2** (kernel vs shell): [ ] kernel is the privileged core managing hardware [ ] shell is an ordinary user-space program [ ] system calls link them [ ] fork and exec [ ] example such as `cat` [ ] failure contrast or root in user space

**Q3** (300 GB): [ ] virtual memory named first [ ] pages, page table, demand paging [ ] page fault [ ] swap [ ] the hook: pages not used recently [ ] cost: working set and thrashing [ ] overcommit or alternatives

**Q4** (LRU): [ ] exact LRU is too expensive, so approximated [ ] hardware accessed bit [ ] kernel clears and samples [ ] active and inactive lists, kswapd, second chance [ ] clean dropped, dirty written back, anonymous to swap

**Q5** (env vars): [ ] named strings inherited as a copy [ ] examples (PATH, HOME, LANG) [ ] export, prefix, startup files, /etc/environment [ ] systemd or cron do not read your profile [ ] source vs child

**Q6** (libraries): [ ] shared = loaded at run time by the dynamic loader [ ] static = copied in at build time [ ] real reasons for static (portable, no dependency problems, containers) [ ] cost: patching and size [ ] judgement on when each fits

**Q7** (fo.sh): [ ] missing execute bit, and why (666 minus umask) [ ] `ls -l` to confirm [ ] `chmod +x` and `./fo.sh` [ ] shebang or `bash fo.sh` [ ] deeper checks (read, directories, noexec, AppArmor)

**Q8** (systemd): [ ] init system and service manager, PID 1 [ ] units and targets [ ] systemctl and journalctl [ ] daemon-reload [ ] hook toward enable, disable, mask

**Q9** (stop, disable, mask): [ ] frame: now, boot, never [ ] stop changes no files [ ] disable removes boot symlinks, does not stop [ ] mask links to /dev/null, blocks manual starts [ ] practical close: `disable --now`

**Q10** (SSH): [ ] encrypted remote login, replaced telnet, port 22 [ ] key exchange and shared secret never sent [ ] host key and known_hosts [ ] public-key authentication, private key stays local

**Q11** (links): [ ] hard link = another name, same inode [ ] symlink = file containing a path [ ] delete original: hard survives, symlink dangles [ ] filesystem and directory limits [ ] example

**Q12** (licenses): [ ] permissive vs copyleft in the first sentence [ ] GPL obligation triggered by distribution [ ] Apache patent grant or compatibility [ ] why each is chosen

**Q13** (code of conduct): [ ] public, global, voluntary, no HR [ ] expectations, inclusion, fair process, maintainer protection [ ] Ubuntu code link, accurate [ ] balance: must be enforced

**Q14** (container vs VM): [ ] own kernel vs shared kernel [ ] hypervisor vs namespaces and cgroups [ ] speed, size, density vs isolation [ ] containers inside VMs hook

**Q15** (cloud instance): [ ] a VM, in the first sentence [ ] reason: tenant isolation [ ] bare metal, container services, Firecracker [ ] LXD nuance (optional)

**Q16** (packaging): [ ] shared system libraries vs bundled [ ] release-bound vs cross-distribution [ ] sandboxing [ ] who patches the libraries [ ] fair view of Snap

**Q17** (WSL): [ ] honest tier [ ] WSL 1 vs WSL 2, real kernel in a lightweight VM [ ] one real detail

**Q18** (real-time): [ ] real-time means predictable, not fast [ ] worst case vs average [ ] two or three PREEMPT_RT mechanisms [ ] each costs throughput [ ] when to use it

**Q19** (OpenStack): [ ] honest tier [ ] open-source IaaS [ ] Nova, Neutron, Cinder, Glance, Keystone [ ] Canonical link accurate

**Q20** (FIPS): [ ] honest tier [ ] validated module in approved mode [ ] who needs it [ ] Ubuntu Pro [ ] pitfalls (static or bundled crypto)

---

## Scoring sheet

Copy this table, fill in a score from 0 to 2, and a note.

| #   | Score | Gaps | Revisit |
| --- | ----- | ---- | ------- |
| 1   |       |      |         |
| 2   |       |      |         |
| 3   |       |      |         |
| 4   |       |      |         |
| 5   |       |      |         |
| 6   |       |      |         |
| 7   |       |      |         |
| 8   |       |      |         |
| 9   |       |      |         |
| 10  |       |      |         |
| 11  |       |      |         |
| 12  |       |      |         |
| 13  |       |      |         |
| 14  |       |      |         |
| 15  |       |      |         |
| 16  |       |      |         |
| 17  |       |      |         |
| 18  |       |      |         |
| 19  |       |      |         |
| 20  |       |      |         |

**Reading your total (out of 40)**

- **34 to 40:** interview-ready on content. Work on delivery and timing.
- **26 to 33:** solid. Redo the questions scoring 0 or 1 within a day.
- **Below 26:** go back through the lessons in order, then repeat the run.

## After the run

1. Re-do every answer that scored 0 or 1.
2. Time yourself: any answer over 2 minutes needs trimming.
3. Note your filler words and rushed sections.
4. Do the follow-up drill (`03-follow-up-drill.md`) on your weakest three topics.
