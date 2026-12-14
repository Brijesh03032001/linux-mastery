# The Real Interview Questions

These are the 20 questions that were actually asked, copied word for word from what you sent. Nothing is paraphrased. Each one links to the lesson that answers it.

Use this file for three things:

1. A master list to check progress against.
2. A mock-interview script: read a question aloud, answer, then check the lesson.
3. A reminder of how the interviewer moved from one topic to the next.

---

## The questions

| #   | Question (verbatim)                                                                                                                                                       | Lesson                                                                                         | Type               |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------ |
| 1   | Can you tell me how your journey with Linux started and what experience you have with Ubuntu itself?                                                                      | [1.4 Your Linux journey](../01-linux-foundations/02-your-linux-journey/)                       | Personal           |
| 2   | What is the difference between the Linux kernel and the Linux shell?                                                                                                      | [1.1 Kernel vs shell](../01-linux-foundations/01-kernel-vs-shell/lesson.md)                    | A vs B             |
| 3   | Suppose you need to execute a program that uses 300 GB of memory, but your system only has 256 GB. What operating-system feature could help you overcome this limitation? | [2.1 Virtual memory and swap](../02-memory-and-cpu/01-virtual-memory-and-swap/lesson.md)       | Scenario           |
| 4   | You mentioned moving the least recently used pages from memory to disk. How does that work? How does the system track which pages were least recently used?               | [2.2 Page replacement and LRU](../02-memory-and-cpu/02-page-replacement-and-lru/lesson.md)     | Follow-up to Q3    |
| 5   | What are environment variables? Can you list common use cases and explain how they get set?                                                                               | [3.2 Environment variables](../03-processes-and-environment/02-environment-variables/)         | What is X          |
| 6   | What are shared libraries, and why would you prefer using static libraries over shared libraries?                                                                         | [5.1 Shared vs static libraries](../05-libraries-and-packaging/01-shared-vs-static-libraries/) | What is X + A vs B |
| 7   | Suppose you create a file called fo.sh containing a shell script. When you try to execute it, you get "Permission denied." What is wrong, and how would you fix it?       | [3.4 Script permission denied](../03-processes-and-environment/04-script-permission-denied/)   | Scenario           |
| 8   | What is systemd, and how do you interact with it?                                                                                                                         | [6.1 systemd basics](../06-systemd-and-services/01-systemd-basics/)                            | What is X          |
| 9   | What is the difference between systemctl stop, systemctl disable, and systemctl mask?                                                                                     | [6.2 stop vs disable vs mask](../06-systemd-and-services/02-stop-disable-mask/)                | A vs B vs C        |
| 10  | What is SSH, and roughly how does it work?                                                                                                                                | [7.2 SSH](../07-networking-and-ssh/02-ssh/)                                                    | What is X          |
| 11  | What is the difference between a hard link and a symlink?                                                                                                                 | [4.2 Hard links vs symlinks](../04-files-permissions-storage/02-hard-links-vs-symlinks/)       | A vs B             |
| 12  | Open-source licenses such as Apache and GPL differ in an important way. What is that difference?                                                                          | [9.1 Licenses](../09-open-source-and-community/01-licenses-apache-vs-gpl/)                     | A vs B             |
| 13  | Why do many open-source projects have a code of conduct?                                                                                                                  | [9.2 Code of conduct](../09-open-source-and-community/02-code-of-conduct/)                     | Why                |
| 14  | What is the difference between a container and a virtual machine?                                                                                                         | [8.1 Containers vs VMs](../08-virtualization-containers-cloud/01-containers-vs-vms/)           | A vs B             |
| 15  | When you launch an instance in a cloud, are you launching a virtual machine or a container?                                                                               | [8.2 Cloud instances](../08-virtualization-containers-cloud/02-cloud-instances/)               | Follow-up to Q14   |
| 16  | What is the difference between traditional Debian or RPM packaging and more modern approaches such as Snap or Flatpak?                                                    | [5.3 deb/rpm vs Snap/Flatpak](../05-libraries-and-packaging/03-deb-rpm-vs-snap-flatpak/)       | A vs B             |
| 17  | Have you ever worked with WSL in Windows?                                                                                                                                 | [8.5 WSL](../08-virtualization-containers-cloud/05-wsl/)                                       | Experience         |
| 18  | With a real-time kernel, a standard workload may have lower throughput. Why isn't real-time faster?                                                                       | [2.4 Real-time kernel](../02-memory-and-cpu/04-real-time-kernel/)                              | Why                |
| 19  | Have you ever worked with OpenStack?                                                                                                                                      | [8.4 OpenStack](../08-virtualization-containers-cloud/04-openstack/)                           | Experience         |
| 20  | Have you ever worked with FIPS-compliant software?                                                                                                                        | [10.1 FIPS](../10-security-and-compliance/01-fips/)                                            | Experience         |

Lessons that are not written yet are linked to their folder. The link becomes a file as each lesson is completed.

---

## How the interview flowed

Reading the list in order shows the interviewer's pattern. Preparing for the pattern is as useful as preparing for the individual questions.

1. **Warm-up (Q1).** An open personal question. Your answer sets the tone, and the interviewer may pull follow-ups from whatever you mention.
2. **Operating-system core (Q2 to Q4).** Kernel, then memory, then deeper into the memory answer. Q4 begins "You mentioned moving the least recently used pages". That tells us the candidate's Q3 answer included LRU and swapping, and the interviewer picked the thread. **Lesson learned: your answer to Q3 should plant that thread on purpose.** The Q3 lesson's script does this.
3. **Daily-use Linux (Q5 to Q7).** Environment variables, libraries, file permissions. These are the "do you actually work with Linux" checks.
4. **Services (Q8, Q9).** systemd, then the trap question about `stop`, `disable` and `mask`. Q9 is a classic depth test after a basic question.
5. **Connectivity and files (Q10, Q11).** SSH and links.
6. **Open-source culture (Q12, Q13).** Licenses and code of conduct. These are not technical, but they matter at a company built on open source. Expect them to be marked on understanding, not memorised definitions.
7. **Virtualization and packaging (Q14 to Q16).** Containers vs VMs, then the cloud follow-up (Q15 builds on Q14), then packaging.
8. **Experience probes (Q17, Q19, Q20) and one deep "why" (Q18).** Three "have you ever worked with..." questions about WSL, OpenStack and FIPS, wrapped around a real-time kernel question. These test honesty and how you handle the edge of your knowledge. See `02-how-to-answer.md`, section 4.

## Two patterns to prepare for

- **The chain.** One answer opens the next question (Q3 to Q4, Q8 to Q9, Q14 to Q15). In each lesson's narration, there is a line that deliberately sets up the likely follow-up.
- **The presupposition.** Some questions assume something. Q6 asks "why would you _prefer_ static libraries", which assumes you would. A good answer gives the real reasons to prefer static and also says when shared is the better choice. Do not just accept the premise.

## Your own notes

After each mock session, write below what you stumbled on.

| Date | Question # | Where I stumbled | Fix |
| ---- | ---------- | ---------------- | --- |
|      |            |                  |     |
