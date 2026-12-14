# Case Study 5: Should We Run a Real-Time Kernel?

**Covers:** Q18 (real-time kernel), plus Q3/Q4 (page faults), processes and scheduling. Read lessons 2.1 and 2.4 first.
**Format:** a decision. Three teams ask for a real-time kernel. You must say yes to one, no to one, and "not yet" to one, with reasons.

---

## The scenario

Three teams ask your platform group for the real-time Ubuntu kernel.

**Team A (industrial control).** A program reads sensors and drives a robotic arm every 1 ms. If a cycle is more than 200 µs late, the arm can jerk and damage parts. The program has run on the standard kernel for months. Average latency is excellent, about 20 µs, but once or twice a day there is a stall of several milliseconds.

**Team B (database).** A large database that wants the highest transactions per second. Someone read "real-time means faster" and wants to try it for performance.

**Team C (video encoding).** A media company wants smoother video encoding. Dropped frames sometimes occur, but occasional glitches are only a cosmetic annoyance.

---

## Question 1. Team B: do you recommend it?

<details>
<summary>Answer</summary>

**No.** Real-time means **predictable**, not fast. A real-time kernel bounds the **worst-case** delay. It does that with more preemption, sleeping locks with priority inheritance, threaded interrupts and less batching, all of which add overhead, so a throughput-oriented database typically gets **somewhat lower** throughput, not higher. The database's problem is average throughput, which the standard kernel is tuned for.

Better options for Team B: tune the database and storage, use faster storage, use NUMA and huge pages appropriately, and measure first.

**Narration:** "Real-time isn't faster. It trades some throughput for a bounded worst case, so a database that wants maximum transactions per second is better off on the standard kernel."
</details>

---

## Question 2. Team A: why is the standard kernel failing them, and does a real-time kernel fix it by itself?

<details>
<summary>Answer</summary>

Team A's **average is fine** but the **worst case** is not. A standard kernel has long non-preemptible sections, interrupt handlers that run ahead of any task, and batched deferred work, so an urgent task occasionally waits milliseconds. For a deadline of 200 µs, one stall is a failure. That is exactly the real-time problem, so **a real-time kernel (PREEMPT_RT) is appropriate**.

But the kernel alone does not fix it. The application and the system must be arranged for real-time:

- Run the control loop with a **real-time scheduling policy** (`SCHED_FIFO` or `SCHED_DEADLINE`) at a suitable priority.
- **Lock memory** with `mlockall`, so a page fault to disk (Lesson 2.1) cannot cause a millisecond stall.
- Avoid unbounded operations in the loop: no blocking I/O, `malloc` surprises or unbounded locks.
- **Isolate CPUs** (`isolcpus`, `nohz_full`, IRQ affinity) so ordinary work and interrupts stay off the real-time cores.
- Check firmware and power settings (deep CPU sleep states and system management interrupts can add latency).
- **Measure** with `cyclictest` and judge by the **maximum** latency over a long run, under load, not the average.

**Narration:** "Their average is fine but their worst case isn't, which is the real-time problem, so PREEMPT_RT is the right tool. But I'd also set the application up for it: real-time priority, locked memory, isolated CPUs, and verify the maximum with cyclictest under load."
</details>

---

## Question 3. Team C: what is your advice?

<details>
<summary>Answer</summary>

**Probably not, or "not yet".** Dropped frames that are a cosmetic annoyance are a **soft real-time** problem. A hard bound is not needed. Often the cause is not kernel latency at all: CPU saturation, memory pressure, slow I/O, or the encoder's own buffering. A real-time kernel could reduce the encoding throughput the company also wants.

Try cheaper steps first:

1. **Diagnose:** is the CPU saturated, is there swapping (`vmstat`), is I/O slow?
2. Use the **low-latency kernel flavour** (Ubuntu offers one), a lighter option that improves responsiveness without full real-time.
3. Raise the encoder's priority modestly (`nice`, or real-time priority for a capture thread only), and tune buffer sizes.
4. Only if measurements show kernel scheduling delays are the cause, consider the real-time kernel.

**Narration:** "Occasional dropped frames are a soft real-time problem. I'd first measure where the delay comes from, try the low-latency kernel or priorities, and only move to full real-time if the data shows it's needed, since it can cost throughput."
</details>

---

## Question 4. What can go wrong with real-time priority itself?

<details>
<summary>Answer</summary>

- **Starvation:** a real-time task that never blocks can **starve** normal tasks, including system services and even your shell. Linux limits real-time tasks to 95% of CPU time per second by default for this reason.
- **Priority inversion:** a high-priority task waits on a lock held by a low-priority task that a medium-priority task keeps preempting. PREEMPT_RT's **priority inheritance** addresses it for kernel locks, but application locks should use priority-inheriting mutexes too (Lesson 2.4).
- **A busy loop** at high priority can lock up a machine.
- **Page faults and allocation** inside the loop break determinism.

**Narration:** "Real-time priorities can starve everything else and cause priority inversion, so I'd keep the real-time part small, use priority-inheriting locks, and leave headroom."
</details>

---

## Question 5. Give the one-minute recommendation to management.

<details>
<summary>Answer</summary>

> "Real-time isn't about being faster, it's about guaranteeing a worst case. Team A has a hard deadline and an occasional stall, so a real-time kernel fits, together with real-time scheduling, locked memory and isolated CPUs, validated with cyclictest. Team B wants throughput, so the standard kernel is the right choice and a real-time kernel would probably hurt. Team C has a soft requirement, so we measure first and try the low-latency kernel before committing to real-time."

</details>

---

## What this case teaches about answering

- **Start by naming the real requirement:** worst-case bound vs average throughput.
- **Use the mechanism to justify the decision**, not slogans.
- **A kernel is not a solution on its own.** The application and the configuration matter.
