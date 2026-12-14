# Linux Interview Prep (Theory Track)

This directory prepares you for a purely theoretical Linux interview. Every topic is explained in words, analogies, diagrams and worked examples, with a narration script showing how to say it aloud. There are no lab exercises.

## Where are the real interview questions?

**[`00-roadmap/00-real-interview-questions.md`](00-roadmap/00-real-interview-questions.md)** holds all 20 questions exactly as they were asked, each linked to its lesson. It also shows how the interviewer chained one topic into the next. Every `interview-prep.md` also repeats its own question word for word at the top.

## Start here (suggested order)

1. Read [`00-roadmap/02-how-to-answer.md`](00-roadmap/02-how-to-answer.md) (15 minutes). It gives the answer shapes used everywhere.
2. Work through the lessons in the order in [`00-roadmap/01-study-plan.md`](00-roadmap/01-study-plan.md).
3. After each lesson, say the answer aloud, then check `interview-prep.md`.
4. Revise from [`cheat-sheets/00-master-cheatsheet.md`](cheat-sheets/00-master-cheatsheet.md). For the commands, use [`cheat-sheets/01-commands-cheatsheet.md`](cheat-sheets/01-commands-cheatsheet.md).
5. Practise with the case studies and mock interviews.
6. For Q17 (WSL), Q19 (OpenStack) and Q20 (FIPS), use [`00-roadmap/04-experience-questions-q17-q19-q20.md`](00-roadmap/04-experience-questions-q17-q19-q20.md): best sample answers and a 2-day plan.
7. Send me your details for **Question 1** (your own Linux story), so I can write your final answer.

## The 5-step loop for every topic

1. **Read** `lesson.md` once, slowly.
2. **Close it** and explain the topic aloud.
3. **Practise the narration** ("Tell it like this" in the lesson, and the beat-by-beat table in `interview-prep.md`).
4. **Drill the follow-ups** in `interview-prep.md`, then review `cheatsheet.md`.
5. **Tick** it in [`00-roadmap/03-progress-tracker.md`](00-roadmap/03-progress-tracker.md).

## What is in each topic folder

| File                | Purpose                                                                                                                                |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `lesson.md`         | The full explanation: story, mechanism, worked examples, diagrams, misconceptions, narration script, self-test                         |
| `interview-prep.md` | Real question word for word, 30-second answer, narrated answer with delivery notes, follow-ups with answers, traps, blank-out fallback |
| `cheatsheet.md`     | One-page revision sheet                                                                                                                |
| `diagrams/`         | PNG images used in the lesson, with editable sources (`.mmd` Mermaid files and `.py` scripts)                                          |

The supporting-topic folders have the same three files, in a slightly more compact form.

## Directory map

```
linux-interview-prep/
├── README.md                          <- you are here
├── 00-roadmap/
│   ├── 00-real-interview-questions.md the 20 real questions, verbatim, with the interview flow
│   ├── 01-study-plan.md               study order and priorities
│   ├── 02-how-to-answer.md            answer shapes and honest-experience rules
│   └── 03-progress-tracker.md         checklist
├── 01-linux-foundations/              kernel vs shell, journey, boot, filesystem layout
├── 02-memory-and-cpu/                 virtual memory, LRU, monitoring, real-time kernel
├── 03-processes-and-environment/      processes, env vars, PATH, script permissions, scripting
├── 04-files-permissions-storage/      files, links, users/permissions/ACLs, storage, vim
├── 05-libraries-and-packaging/        shared vs static, apt/dpkg, deb/rpm vs snap/flatpak
├── 06-systemd-and-services/           systemd, stop/disable/mask, timers/cron/journald
├── 07-networking-and-ssh/             networking basics, SSH
├── 08-virtualization-containers-cloud/  containers vs VMs, cloud, cloud-init, OpenStack, WSL
├── 09-open-source-and-community/      licenses, code of conduct
├── 10-security-and-compliance/        FIPS
├── cheat-sheets/                      master cheat sheet (all 20 questions) and commands cheat sheet
├── case-studies/                      6 scenario walk-throughs
├── mock-interviews/                   3 practice runs
└── tools/                             diagram renderer (render-diagrams.sh) and its config
```

## Your 20 interview questions and their lessons

All lessons are written. For Question 1, your finished answer is kept in a private, local-only file (`my-answer.private.md`) that Git and the website never publish.

| #   | Question (short)                | Lesson                                                                    | Status                               |
| --- | ------------------------------- | ------------------------------------------------------------------------- | ------------------------------------ |
| 1   | Your Linux / Ubuntu journey     | [1.4](01-linux-foundations/02-your-linux-journey/lesson.md)               | Written (personal answer is private) |
| 2   | Kernel vs shell                 | [1.1](01-linux-foundations/01-kernel-vs-shell/lesson.md)                  | Written                              |
| 3   | 300 GB on a 256 GB machine      | [2.1](02-memory-and-cpu/01-virtual-memory-and-swap/lesson.md)             | Written                              |
| 4   | LRU page tracking               | [2.2](02-memory-and-cpu/02-page-replacement-and-lru/lesson.md)            | Written                              |
| 5   | Environment variables           | [3.2](03-processes-and-environment/02-environment-variables/lesson.md)    | Written                              |
| 6   | Shared vs static libraries      | [5.1](05-libraries-and-packaging/01-shared-vs-static-libraries/lesson.md) | Written                              |
| 7   | `fo.sh` Permission denied       | [3.4](03-processes-and-environment/04-script-permission-denied/lesson.md) | Written                              |
| 8   | systemd                         | [6.1](06-systemd-and-services/01-systemd-basics/lesson.md)                | Written                              |
| 9   | stop vs disable vs mask         | [6.2](06-systemd-and-services/02-stop-disable-mask/lesson.md)             | Written                              |
| 10  | SSH                             | [7.2](07-networking-and-ssh/02-ssh/lesson.md)                             | Written                              |
| 11  | Hard link vs symlink            | [4.2](04-files-permissions-storage/02-hard-links-vs-symlinks/lesson.md)   | Written                              |
| 12  | Apache vs GPL                   | [9.1](09-open-source-and-community/01-licenses-apache-vs-gpl/lesson.md)   | Written                              |
| 13  | Code of conduct                 | [9.2](09-open-source-and-community/02-code-of-conduct/lesson.md)          | Written                              |
| 14  | Container vs VM                 | [8.1](08-virtualization-containers-cloud/01-containers-vs-vms/lesson.md)  | Written                              |
| 15  | Cloud instance: VM or container | [8.2](08-virtualization-containers-cloud/02-cloud-instances/lesson.md)    | Written                              |
| 16  | deb/rpm vs Snap/Flatpak         | [5.3](05-libraries-and-packaging/03-deb-rpm-vs-snap-flatpak/lesson.md)    | Written                              |
| 17  | WSL                             | [8.5](08-virtualization-containers-cloud/05-wsl/lesson.md)                | Written                              |
| 18  | Real-time kernel                | [2.4](02-memory-and-cpu/04-real-time-kernel/lesson.md)                    | Written                              |
| 19  | OpenStack                       | [8.4](08-virtualization-containers-cloud/04-openstack/lesson.md)          | Written                              |
| 20  | FIPS                            | [10.1](10-security-and-compliance/01-fips/lesson.md)                      | Written                              |

## Supporting topics (from your Canonical syllabus screenshots)

| Topic                                           | Lesson                                                                         |
| ----------------------------------------------- | ------------------------------------------------------------------------------ |
| Boot process and init                           | [1.2](01-linux-foundations/03-boot-process-and-init/lesson.md)                 |
| Filesystem hierarchy                            | [1.3](01-linux-foundations/04-filesystem-hierarchy/lesson.md)                  |
| Monitoring CPU and memory, hardware inspection  | [2.3](02-memory-and-cpu/03-monitoring-cpu-and-memory/lesson.md)                |
| Processes and signals                           | [3.1](03-processes-and-environment/01-processes-and-signals/lesson.md)         |
| PATH and command lookup                         | [3.3](03-processes-and-environment/03-path-and-command-lookup/lesson.md)       |
| Shell scripting basics                          | [3.5](03-processes-and-environment/05-shell-scripting-basics/lesson.md)        |
| Files, searching and text tools                 | [4.1](04-files-permissions-storage/01-files-and-text-tools/lesson.md)          |
| Users, groups, permissions, ACLs                | [4.3](04-files-permissions-storage/03-users-groups-permissions-acls/lesson.md) |
| Storage and filesystems (incl. fstab, LVM, EBS) | [4.4](04-files-permissions-storage/04-storage-and-filesystems/lesson.md)       |
| Vi/Vim essentials                               | [4.5](04-files-permissions-storage/05-vim-essentials/lesson.md)                |
| apt and dpkg                                    | [5.2](05-libraries-and-packaging/02-apt-and-dpkg-basics/lesson.md)             |
| Timers, cron, journald                          | [6.3](06-systemd-and-services/03-timers-cron-and-journald/lesson.md)           |
| Networking basics                               | [7.1](07-networking-and-ssh/01-networking-basics/lesson.md)                    |
| cloud-init and images                           | [8.3](08-virtualization-containers-cloud/03-cloud-init-and-images/lesson.md)   |

## Case studies

| #   | Case                                                                                      | Covers                                                  |
| --- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| 1   | [The 300 GB job](case-studies/01-the-300gb-job.md)                                        | Q3, Q4: overcommit, thrashing, OOM                      |
| 2   | [The script that would not run](case-studies/02-script-permission-denied.md)              | Q7: four causes of "Permission denied"                  |
| 3   | [The service that would not stay off](case-studies/03-service-enabled-but-not-running.md) | Q8, Q9: enabled vs active, sockets, mask, daemon-reload |
| 4   | [SSH will not let me in](case-studies/04-ssh-wont-connect.md)                             | Q10: timeout, refused, publickey, host key changed      |
| 5   | [Should we run a real-time kernel?](case-studies/05-realtime-kernel-decision.md)          | Q18: decide for three teams                             |
| 6   | [The regulated customer](case-studies/06-regulated-customer.md)                           | Q20, Q14, Q12, Q6, Q16 together                         |

## Mock interviews

| #   | Mock                                                                      | Use                                                  |
| --- | ------------------------------------------------------------------------- | ---------------------------------------------------- |
| 1   | [Full run, original order](mock-interviews/01-full-run-original-order.md) | All 20 questions with checklists and a scoring sheet |
| 2   | [Rapid-fire](mock-interviews/02-rapid-fire.md)                            | 64 one-sentence questions                            |
| 3   | [Follow-up drill](mock-interviews/03-follow-up-drill.md)                  | 8 chains of escalating "why" questions               |

## Teaching skill for other chats

[`SKILL-linux-teacher.md`](SKILL-linux-teacher.md) is a single file you can paste into any new chat (or save as a Kiro skill). It makes the assistant teach in the same narrative, teacher style, one module and one idea at a time, learning together with you. It includes the curriculum, the verbatim questions, the teaching loop, quiz and mock modes, honesty rules, and a progress note so a new chat can continue where the last one stopped.

## About accuracy

- Technical content was written from established documentation and checked where it could be: kernel documentation (overcommit, swap, reclaim, multi-gen LRU), the systemd manual (`mask`, `disable`), Microsoft's WSL documentation, Canonical's FIPS and real-time pages, and Ubuntu's Code of Conduct. Page-replacement figures and CIDR arithmetic were calculated by script. Links, permissions and shell behaviour were tested in a shell before being described.
- **Not run on a live Ubuntu machine.** The Linux-specific commands and outputs come from documentation and knowledge, so confirm exact syntax in current Ubuntu documentation before relying on it, especially for Ubuntu Pro, Snap, OpenStack and Netplan.
- For the three "have you worked with..." questions (WSL, OpenStack, FIPS) and your own journey, the lessons give you knowledge. **They do not claim experience for you.** Choose the honest answer tier that is true for you.
