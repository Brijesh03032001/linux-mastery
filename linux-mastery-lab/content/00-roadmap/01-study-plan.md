# Study Plan

## What every lesson contains

| File                | Contents                                                                                                                                           |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lesson.md`         | Teacher-style explanation, analogies, worked examples, diagrams, misconceptions, a "Tell it like this" narration, self-test                        |
| `interview-prep.md` | The real question verbatim, 30-second answer, beat-by-beat narrated answer with delivery notes, follow-ups with answers, traps, blank-out fallback |
| `cheatsheet.md`     | One-page revision sheet for that lesson                                                                                                            |
| `diagrams/`         | PNG images used in the lesson, with editable sources                                                                                               |

The real questions, word for word, live in [`00-real-interview-questions.md`](00-real-interview-questions.md).

## Principles

- **Theory only.** The interview is verbal, so every lesson trains explanation, not typing commands. Commands appear only as small illustrations of a concept.
- **Narration is part of the content.** Knowing the answer is half the job. Saying it in a clear order, with the right emphasis, is the other half.
- **Dependency order.** Later topics reuse earlier ones. For example, you cannot explain swapping well without virtual memory, and you cannot explain `mask` without understanding systemd units. The order below respects that.
- **Priority.** Each topic is marked High (asked directly in your interview), Medium (a prerequisite for an asked question, and likely follow-up territory) or Low (syllabus only, unlikely in a theory interview).

## Learning order

### Phase 1: Foundations

| Order | Lesson                | Covers                                    | Priority |
| ----- | --------------------- | ----------------------------------------- | -------- |
| 1.1   | Kernel vs shell       | Q2                                        | High     |
| 1.2   | Boot process and init | Supports Q8, Q14                          | Medium   |
| 1.3   | Filesystem hierarchy  | Supports Q11, Q16                         | Medium   |
| 1.4   | Your Linux journey    | Q1 (your story, plus the ideas behind it) | High     |

### Phase 2: Memory and CPU

| Order | Lesson                                                   | Covers           | Priority |
| ----- | -------------------------------------------------------- | ---------------- | -------- |
| 2.1   | Virtual memory and swap                                  | Q3               | High     |
| 2.2   | Page replacement and LRU                                 | Q4               | High     |
| 2.3   | Monitoring CPU and memory (includes hardware inspection) | Supports Q3, Q18 | Medium   |
| 2.4   | Real-time kernel                                         | Q18              | High     |

### Phase 3: Processes and environment

| Order | Lesson                     | Covers              | Priority |
| ----- | -------------------------- | ------------------- | -------- |
| 3.1   | Processes and signals      | Supports Q5, Q7, Q9 | Medium   |
| 3.2   | Environment variables      | Q5                  | High     |
| 3.3   | PATH and command lookup    | Supports Q5, Q6     | Medium   |
| 3.4   | Script "Permission denied" | Q7                  | High     |
| 3.5   | Shell scripting basics     | Supports Q7         | Low      |

### Phase 4: Files, permissions, storage

| Order | Lesson                           | Covers           | Priority |
| ----- | -------------------------------- | ---------------- | -------- |
| 4.1   | Files and text tools             | Supports Q11     | Low      |
| 4.2   | Hard links vs symlinks           | Q11              | High     |
| 4.3   | Users, groups, permissions, ACLs | Supports Q7, Q10 | Medium   |
| 4.4   | Storage and filesystems          | Supports Q3, Q11 | Medium   |
| 4.5   | Vim essentials                   | Syllabus only    | Low      |

### Phase 5: Libraries and packaging

| Order | Lesson                     | Covers       | Priority |
| ----- | -------------------------- | ------------ | -------- |
| 5.1   | Shared vs static libraries | Q6           | High     |
| 5.2   | apt and dpkg basics        | Supports Q16 | Medium   |
| 5.3   | deb/rpm vs Snap/Flatpak    | Q16          | High     |

### Phase 6: systemd and services

| Order | Lesson                  | Covers      | Priority |
| ----- | ----------------------- | ----------- | -------- |
| 6.1   | systemd basics          | Q8          | High     |
| 6.2   | stop vs disable vs mask | Q9          | High     |
| 6.3   | Timers, cron, journald  | Supports Q8 | Medium   |

### Phase 7: Networking and SSH

| Order | Lesson            | Covers                 | Priority |
| ----- | ----------------- | ---------------------- | -------- |
| 7.1   | Networking basics | Supports Q10, Q14, Q15 | Medium   |
| 7.2   | SSH               | Q10                    | High     |

### Phase 8: Virtualization, containers, cloud

| Order | Lesson                | Covers       | Priority |
| ----- | --------------------- | ------------ | -------- |
| 8.1   | Containers vs VMs     | Q14          | High     |
| 8.2   | Cloud instances       | Q15          | High     |
| 8.3   | cloud-init and images | Supports Q15 | Medium   |
| 8.4   | OpenStack             | Q19          | High     |
| 8.5   | WSL                   | Q17          | High     |

### Phase 9: Open source

| Order | Lesson                  | Covers | Priority |
| ----- | ----------------------- | ------ | -------- |
| 9.1   | Licenses: Apache vs GPL | Q12    | High     |
| 9.2   | Code of conduct         | Q13    | High     |

### Phase 10: Security and compliance

| Order | Lesson | Covers | Priority |
| ----- | ------ | ------ | -------- |
| 10.1  | FIPS   | Q20    | High     |

### Phase 11: Consolidation

- Case studies (scenario practice).
- Cheat sheets.
- Mock interviews.

## Deliverables beyond lessons

### Case studies (6 planned, 2 to 3 required)

1. The 300 GB job on a 256 GB machine (Q3, Q4)
2. A script that says "Permission denied" for four different reasons (Q7)
3. A service that is enabled but never runs, and a masked unit (Q8, Q9)
4. SSH login fails: `Permission denied (publickey)` and "host key changed" (Q10)
5. Choosing a real-time kernel for a latency-sensitive workload (Q18)
6. A regulated customer asks for FIPS, container or VM, and open-source licence checks (Q20, Q14, Q12)

### Cheat sheets

- `00-master-cheatsheet.md`: one-page summary of all 20 questions. Grows with every lesson.
- Per-theme sheets: memory and processes, files and permissions, systemd, networking and SSH, containers vs VMs, licences and compliance.

### Mock interviews

- Full run in your original question order.
- Rapid-fire by module.
- Follow-up drills: the interviewer keeps asking "why?" until you reach the bottom.

## Status

All 20 interview-question lessons, all 14 supporting lessons, 6 case studies, 3 mock interviews and the master cheat sheet are written. Question 1 is written too, and only a few personal blanks remain.

## Open items that need you

1. **Interview date.** Needed to set pace. Without it, treat each phase as one study session of 1 to 2 hours.
2. **Question 1 (your journey).** Written from your own documents, in a private file. A few details only you know (for example which Ubuntu releases you tested on) are left as blanks, because I will not invent experience.
3. **Questions 17, 19, 20 (WSL, OpenStack, FIPS).** These are "have you worked with" questions. The lessons will give you the knowledge. You decide honestly what to say about hands-on use. See `02-how-to-answer.md`.
