# Lesson 2.4: The Real-Time Kernel

> **Interview question (Q18):** "With a real-time kernel, a standard workload may have lower throughput. Why isn't real-time faster?"
> **Priority:** High. **Reading time:** about 30 minutes.
> **Builds on:** Lesson 1.1 (kernel), Lesson 2.1 (page faults). You will see both again.

## What you will be able to do after this lesson

- Say clearly that **real-time means predictable, not fast**.
- Define hard and soft real-time, deadline, latency, jitter, throughput.
- Explain why a normal kernel has a long worst case, and what PREEMPT_RT changes.
- Explain why those changes cost throughput.
- Explain priority inversion and priority inheritance.
- Say when to choose a real-time kernel, and when not to.

---

## 1. Start with two couriers

Courier A is fast. On average, a parcel arrives in 20 minutes. But on a bad day, with traffic, a break, or a lost van, it takes 3 hours. You cannot predict which day you will get.

Courier B is slightly slower on average: 25 minutes. But the company *guarantees* every parcel arrives within 30 minutes, always, and has built its operation around that promise.

If you are sending birthday cards, you pick A. If you are sending a heart for transplant, you pick B.

- **Courier A** is a standard kernel. Excellent average, long worst case.
- **Courier B** is a real-time kernel. Slightly worse average, **bounded worst case**.

The question you were asked is the courier question. Real-time is about the promise, not the speed. A system can be real-time and slow. A system can be fast and not real-time.

---

## 2. The vocabulary

| Term | Meaning |
|---|---|
| **Throughput** | How much work is done per unit of time (jobs per second, MB per second). What most servers want. |
| **Latency** | The delay between an event (a timer fires, a packet arrives) and the system's response. |
| **Jitter** | Variation in latency from one event to the next. |
| **Deadline** | The latest moment by which a response must happen. |
| **Determinism** | The response time is predictable and bounded. |
| **Worst-case latency** | The longest delay ever seen. The number a real-time system cares about. |
| **Hard real-time** | Missing a deadline is a failure, possibly catastrophic: airbag controllers, industrial PLCs, flight controls. |
| **Soft real-time** | Missing a deadline degrades quality but is survivable: video playback, audio mixing, games. |

**The key sentence.** A standard kernel optimises the **average**. A real-time kernel optimises the **worst case**. Optimising the worst case usually costs some of the average.

---

## 3. Why the standard kernel has a long worst case

The standard Linux kernel is built to get the most work done, so it makes choices that help throughput and hurt predictability:

1. **Non-preemptible stretches.** While the kernel holds certain locks (spinlocks), it will not switch to another task, even a more important one, until it releases them. A high-priority task that wakes up must wait.
2. **Interrupt handlers run first and uninterrupted.** When hardware raises an interrupt, its handler runs at once, ahead of every task, however urgent. A burst of interrupts can delay an important task for a long time.
3. **Deferred work and batching.** The kernel groups small jobs into batches (softirqs, writeback, network processing) because it is efficient. A batch can take a while and the urgent task waits behind it.
4. **Fairness over urgency.** The normal scheduler tries to give every task a fair share. It is not designed to promise that one particular task runs within N microseconds.

On most days none of this matters. Once in a long while a stall of several milliseconds happens. For a web server that is invisible. For a robot arm it is a crash.

---

## 4. What PREEMPT_RT changes

PREEMPT_RT is the set of changes that turn Linux into a real-time kernel. It was developed out of tree for about 20 years and was **fully merged into mainline in Linux 6.12** (2024). Its main ideas:

| Change | What it does | Why it helps the worst case |
|---|---|---|
| **Fully preemptible kernel** | Almost all kernel code can be interrupted by a higher-priority task | A urgent task does not wait for the kernel to finish what it was doing |
| **Spinlocks become sleeping locks** (`rt_mutex`) | A task that cannot get a lock sleeps instead of spinning with preemption off | Removes long non-preemptible sections |
| **Priority inheritance** | A task holding a lock temporarily takes the priority of the highest task waiting for it | Prevents priority inversion (section 6) |
| **Threaded interrupts** | Interrupt handlers run as ordinary schedulable kernel threads with priorities | An urgent task can outrank an interrupt handler |
| **High-resolution timers** | Timers fire at fine, accurate times | Precise wake-ups |
| **Real-time scheduling classes** | `SCHED_FIFO`, `SCHED_RR` and `SCHED_DEADLINE` tasks always beat normal tasks | Urgent work is chosen first |

Here is the picture. Each dot is one timer wake-up. The dashed line is a 100 µs deadline. This is an illustration with synthetic numbers to show the shape.

![Latency of a standard kernel and a real-time kernel](diagrams/latency-strip.png)

On the left, the average is excellent and a handful of rare spikes cross the deadline. On the right, the average is a bit higher, but nothing ever crosses the line. **That is a real-time kernel in one picture.**

---

## 5. Why real-time is not faster: the costs

Every item in the table above buys predictability by giving up an efficiency trick:

| What real-time does | What it costs |
|---|---|
| Preempts kernel code at almost any point | More **context switches**. Each switch costs time and disturbs CPU caches |
| Sleeping locks plus priority inheritance | More **bookkeeping** and scheduling work than a quick spinlock |
| Interrupt handlers as threads | Each interrupt now needs **thread scheduling**, not just a function call |
| Gives RT tasks absolute priority | Normal tasks can be **delayed or starved**, so a normal workload gets less CPU in a busy system |
| Avoids long batches | Loses the efficiency of **batching** |
| Wants stable timing | Often means turning off CPU power saving and frequency scaling features, which hurts efficiency |

The result: a general-purpose workload, such as a database or a web server, typically does **somewhat less work per second** on a real-time kernel. How much depends heavily on the workload. Lock-heavy and I/O-heavy workloads tend to lose the most. It is a trade, not a defect.

**The honest summary for an interviewer:** "Real-time bounds the worst-case delay. It does that by making the kernel preempt more often and sleep instead of spin, and that adds overhead. So average throughput usually drops a little."

---

## 6. Priority inversion: the classic real-time bug

Three tasks: High (H), Medium (M), Low (L).

![Priority inversion and priority inheritance](diagrams/priority-inversion.png)

1. L takes a lock.
2. H wakes up and needs that lock. H must wait for L.
3. M wakes up. M outranks L, so M runs. L cannot finish and cannot release the lock.
4. H, the most important task, is now stuck behind M, a less important one.

That is **priority inversion**. The fix is **priority inheritance**: while L holds the lock H wants, L temporarily runs at H's priority, finishes fast, and releases the lock.

This is not only theory. In 1997 the Mars Pathfinder rover kept resetting because of exactly this problem, and engineers fixed it from Earth by enabling priority inheritance on the lock.

---

## 7. How a real-time application is written

Choosing a real-time kernel is only half the work. The application must cooperate:

- **Use a real-time scheduling class**, for example `SCHED_FIFO` with a priority from 1 to 99 (`chrt` sets it from the command line). Normal tasks use the default class.
- **Lock its memory** with `mlockall`, so the task never takes a page fault. A page fault that goes to disk (Lesson 2.1) is a latency spike of milliseconds.
- **Avoid unbounded operations** in the critical path: no `malloc` surprises, no blocking I/O, no unbounded loops.
- **Isolate CPUs** (`isolcpus`, `nohz_full`, IRQ affinity) so ordinary work and interrupts stay away from the cores that run the real-time tasks.
- **Measure.** `cyclictest` from the `rt-tests` package measures wake-up latency. You judge by the maximum, not the average.

By default Linux also limits real-time tasks to 95% of CPU time per second (`sched_rt_runtime_us`), so a runaway real-time task cannot lock up the whole machine.

---

## 8. When to use it, and when not to

| Use a real-time kernel when | Do not use it when |
|---|---|
| Deadlines are part of correctness: industrial control, robotics, telecom, medical devices, automotive | You want maximum throughput: databases, batch jobs, web servers |
| Worst-case latency must be bounded and measurable | Average speed is all you care about |
| The workload can be arranged around real-time scheduling and isolated CPUs | The workload is a mix of ordinary programs |

**A caution.** PREEMPT_RT bounds the *kernel's* contribution to latency. The actual bound also depends on hardware and firmware (for example, system management interrupts, power states and cache behaviour) and on how the machine is configured. Safety-critical systems need careful testing, and sometimes a certified real-time OS.

### Ubuntu specifics

Real-time Ubuntu is aimed at industrial, telco, healthcare robotics and automotive uses. Per Canonical, the real-time kernel is available through **Ubuntu Pro** (`pro enable realtime-kernel`) for earlier releases, and since the upstream merge it is freely available from Ubuntu 26.04 with `apt install ubuntu-realtime`. There is also a lighter, lower-latency (but not fully real-time) kernel flavour.

---

## 9. Common misconceptions

| What people say | What is true |
|---|---|
| "Real-time means fast." | Real-time means **predictable**: a bounded worst case. |
| "A real-time kernel makes everything quicker." | It usually lowers average throughput a little. |
| "Real-time is only for embedded devices." | Also used in telco, finance, audio and industrial servers. |
| "Hard real-time and soft real-time differ in speed." | They differ in the **consequence of missing a deadline**. |
| "Just install the RT kernel and your app is real-time." | The application must use RT scheduling, lock memory, and avoid unbounded work. |
| "Low latency and real-time are the same." | Low latency is about the average. Real-time is about the guaranteed maximum. |

---

## 10. Tell it like this

**Step 1. Reframe the word (15 seconds).**
> "That's because real-time doesn't mean fast. It means **predictable**. A real-time kernel guarantees a bounded worst-case response time. A standard kernel is tuned for throughput and average speed."

*Why it works:* you answer the "why" in the first sentence by correcting the premise.

**Step 2. The courier picture (15 seconds).**
> "Think of two couriers. One averages twenty minutes but sometimes takes three hours. The other averages twenty-five but is guaranteed within thirty. Real-time is the second one."

*Why it works:* a single memorable image. Skip it if the interviewer is deeply technical.

**Step 3. The mechanism (30 seconds).**
> "A standard kernel has long non-preemptible sections, interrupt handlers that run first, and batched deferred work, so an urgent task can occasionally wait a long time. PREEMPT_RT makes nearly all kernel code preemptible, turns spinlocks into sleeping locks with priority inheritance, and runs interrupt handlers as schedulable threads."

**Step 4. The cost (20 seconds).**
> "Those changes cost throughput: more context switches, more locking overhead, more scheduling work for each interrupt, and less batching. So for a standard workload, such as a database, throughput is typically a bit lower."

*Why it works:* it answers the exact question asked.

**Step 5. When to use it (10 seconds).**
> "So you use it where a missed deadline is a failure, like industrial control, telco or robotics, and you avoid it where average throughput is what matters."

Total: about 90 seconds.

---

## 11. Self-test

<details>
<summary>1. What does real-time mean?</summary>

Predictable, bounded worst-case response to events. It does not mean fast.
</details>

<details>
<summary>2. Hard versus soft real-time?</summary>

Hard: missing a deadline is a failure with serious consequences. Soft: missing occasionally degrades quality but is tolerable.
</details>

<details>
<summary>3. Name three things PREEMPT_RT changes.</summary>

Any three of: a fully preemptible kernel, spinlocks replaced by sleeping rt-mutexes, priority inheritance, threaded interrupt handlers, high-resolution timers, real-time scheduling classes.
</details>

<details>
<summary>4. Why is throughput lower?</summary>

More preemption means more context switches, sleeping locks and priority inheritance add overhead, interrupts need thread scheduling, and batching efficiency is lost. Real-time tasks also take priority over normal ones.
</details>

<details>
<summary>5. What is priority inversion and how is it fixed?</summary>

A high-priority task waits for a lock held by a low-priority task that a medium-priority task keeps pre-empting. Priority inheritance boosts the lock holder to the waiter's priority.
</details>

<details>
<summary>6. Why should a real-time application call <code>mlockall</code>?</summary>

To keep its pages in RAM so it never takes a page fault that needs disk I/O, which would cause a large latency spike.
</details>

<details>
<summary>7. Which version merged PREEMPT_RT into mainline?</summary>

Linux 6.12.
</details>

<details>
<summary>8. How would you measure a real-time system?</summary>

With `cyclictest`, looking at the maximum latency, not the average.
</details>

---

## 12. One-paragraph summary

A real-time kernel guarantees a bounded worst-case response time. It does not make anything faster. The standard kernel maximises throughput and has rare long stalls. PREEMPT_RT, merged in Linux 6.12, makes nearly all kernel code preemptible, replaces spinlocks with sleeping locks that use priority inheritance, and runs interrupts as threads. These changes add context switches and overhead, so ordinary workloads usually get a little less throughput. Use it where a missed deadline is a failure, and use a standard kernel where average throughput matters.

**Next:** `interview-prep.md` and `cheatsheet.md`, then Lesson 3.2 (environment variables).
