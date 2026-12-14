# How to Answer in a Theory Interview

A correct answer that is badly shaped sounds weaker than a slightly less complete answer that is well shaped. These templates give you a shape to pour your knowledge into.

## The four question types in your list

| Type                         | Examples from your list                                               | Shape to use                                                 |
| ---------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------ |
| "What is X?"                 | systemd, SSH, environment variables, shared libraries                 | Define, Mechanism, Example, Limit                            |
| "Difference between A and B" | kernel vs shell, hard link vs symlink, container vs VM, Apache vs GPL | Common ground, Axes, Example, When to choose                 |
| "Suppose..." (scenario)      | 300 GB program, `fo.sh` permission denied                             | Restate, Name the concept, Explain mechanism, State the cost |
| "Have you worked with X?"    | WSL, OpenStack, FIPS, Ubuntu                                          | Honest tier, Evidence, Understanding                         |

## 1. "What is X?"

1. **Define** in one sentence. Say what it is and what problem it solves.
2. **Mechanism**: how it works, in two or three sentences.
3. **Example**: one concrete case.
4. **Limit or contrast**: what it does not do, or how it differs from its nearest neighbour.

Example for "What are environment variables?"

> Environment variables are named string values that a process inherits from its parent, so configuration can reach a program without being hard-coded into it. When a shell starts a program, it copies its exported variables into the new process. For instance, `PATH` tells the shell where to look for commands, and `LANG` tells programs which language and encoding to use. They are only copies: changing a variable in a child process does not change the parent's value.

## 2. "Difference between A and B"

1. **Common ground** in one sentence, so the listener knows you understand why they are compared.
2. **Two or three axes of difference.** Pick the axes that matter, for example "who owns the data", "what it costs", "what breaks when it fails".
3. **One example** that makes the difference visible.
4. **When to choose each.**

Never list ten differences. Interviewers remember the two best ones.

## 3. Scenario questions ("Suppose you...")

Example: "You need to run a program that uses 300 GB of memory, but the system has 256 GB. What OS feature helps?"

1. **Restate** the situation to show you understood it: "So the program's memory demand is bigger than physical RAM."
2. **Name the feature**: "Virtual memory, backed by swap on disk."
3. **Explain the mechanism**: pages, paging in and out, the page table.
4. **State the cost**: swapping is thousands of times slower than RAM, so performance can collapse (thrashing) if the active working set does not fit in RAM.
5. **Offer a practical closing thought**: "If this is routine, I would add RAM or redesign the program, since swap is a safety net and not a plan."

The cost step is what separates a good answer from an average one. Always say what it costs.

## 4. "Have you worked with X?"

The worst answer is a bluff. Interviewers probe a claimed experience with follow-ups, and a bluff collapses on the second question. Use the honest tier that applies to you:

| Tier           | What you say                                                                                                                           |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| **Hands-on**   | "Yes. I used it for [what], and the interesting part was [one specific detail]."                                                       |
| **Adjacent**   | "Not that exact tool, but I have used [related thing], and I understand X as [definition]."                                            |
| **Conceptual** | "I have not used it hands-on. I have studied how it works: [two to three sentences of real understanding]. I would be keen to try it." |

A conceptual answer with real understanding is respected. A bluff is not.

## 5. Planting follow-up hooks

Your list shows that interviewers chain questions: Q3 led to Q4 ("You mentioned moving the least recently used pages..."), Q8 leads to Q9, and Q14 leads to Q15. An interviewer can only follow up on words you said.

- **Plant one hook on purpose.** End a section of your answer with a precise term you have prepared well, for example "pages that haven't been used recently" in Q3, or "system calls" in Q2.
- **Only plant hooks you can answer.** A hook you cannot explain is a trap you set for yourself.
- Each lesson's narration marks its hook, and `00-real-interview-questions.md` shows the chains that actually occurred.

## 6. Delivery rules

- **Answer in layers.** Give the 30-second version first. If the interviewer wants more, they will ask. Every `interview-prep.md` has both a 30-second and a 2-minute version.
- **Pause before answering.** Two seconds of silence reads as thinking. Starting immediately and then backtracking reads as guessing.
- **Think aloud on hard questions.** "I think this is related to virtual memory, so let me reason from there." Interviewers often grade reasoning more than the final answer.
- **Admit gaps cleanly.** "I'm not certain about the exact mechanism, but my understanding is..." is far better than guessing confidently and being wrong.
- **Ask a clarifying question when the question is ambiguous.** For example: "Do you mean a hard link at the filesystem level, or the idea of a link in general?"
- **Avoid buzzwords you cannot explain.** If you say "cgroups", expect "what do cgroups do?" next.
- **Use one example per answer.** One good example beats three vague ones.
