# Interview Prep: The Real-Time Kernel (Q18)

## The question, word for word

> "With a real-time kernel, a standard workload may have lower throughput. Why isn't real-time faster?"

**Type:** "why" question with a loaded premise (it assumes real-time ought to be faster). First correct the premise, then explain the mechanism and the cost.

**What the interviewer is listening for:** "predictable, not fast"; worst case vs average; at least two concrete mechanisms (preemption, priority inheritance, threaded interrupts); that those cost throughput.

---

## The 30-second answer

> "Real-time doesn't mean fast, it means predictable. A real-time kernel guarantees a bounded worst-case response time, where a standard kernel optimises average throughput. To get that bound, it makes almost all kernel code preemptible, turns spinlocks into sleeping locks with priority inheritance, and runs interrupt handlers as threads. All of that adds context switches and overhead, so a normal workload usually gets a bit less throughput."

---

## The narrated answer (about 90 seconds)

| Beat                 | Say                                                                                                                                                                                                                                                                                                                                               | Delivery                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| **1. Reframe**       | "That's because real-time doesn't mean fast. It means **predictable**. A real-time kernel guarantees a bounded worst-case response time. A standard kernel is tuned for throughput and average speed."                                                                                                                                            | Say "predictable" slowly. Pause.                                    |
| **2. The picture**   | "Think of two couriers. One averages twenty minutes but sometimes takes three hours. The other averages twenty-five but is guaranteed within thirty. Real-time is the second one."                                                                                                                                                                | Optional. Drop it for a very technical interviewer.                 |
| **3. The mechanism** | "A standard kernel has long non-preemptible sections, interrupt handlers that run first, and batched deferred work, so an urgent task can occasionally wait a long time. PREEMPT_RT makes nearly all kernel code preemptible, turns spinlocks into sleeping locks with priority inheritance, and runs interrupt handlers as schedulable threads." | Three items, steady pace. Count them with your fingers if it helps. |
| **4. The cost**      | "Those changes cost throughput: more context switches, more locking overhead, more scheduling work for each interrupt, and less batching. So for a standard workload, such as a database, throughput is typically a bit lower."                                                                                                                   | This is the direct answer. Land it clearly.                         |
| **5. When**          | "So you use it where a missed deadline is a failure, like industrial control, telco or robotics, and you avoid it where average throughput is what matters."                                                                                                                                                                                      | Close. Stop talking.                                                |

---

## Follow-up questions and answers

**Q. What is the difference between hard and soft real-time?**
In hard real-time, missing a deadline is a failure, perhaps a dangerous one, as with an airbag controller or an industrial PLC. In soft real-time, missing an occasional deadline lowers quality but is tolerable, as with video playback. They differ in the consequence of a miss, not in speed.

**Q. What is the difference between low latency and real-time?**
Low latency is about the average response time. Real-time is about a guaranteed maximum. A system can have low average latency and still occasionally stall for milliseconds.

**Q. What is PREEMPT_RT?**
The set of changes that make the Linux kernel capable of real-time behaviour: a fully preemptible kernel, sleeping locks with priority inheritance, threaded interrupts and high-resolution timers. It was developed out of tree for years and merged into mainline in Linux 6.12.

**Q. What is priority inversion?**
A high-priority task waits for a lock held by a low-priority task, and a medium-priority task keeps preempting the low-priority one. The high-priority task is effectively stuck behind a lower one. Priority inheritance fixes it by boosting the lock holder to the waiter's priority. The Mars Pathfinder lander hit this in 1997.

**Q. What are `SCHED_FIFO`, `SCHED_RR` and `SCHED_DEADLINE`?**
Real-time scheduling classes. `SCHED_FIFO` runs a task until it blocks or a higher-priority task arrives. `SCHED_RR` is the same with time slices among tasks of equal priority. `SCHED_DEADLINE` schedules by declared runtime, deadline and period. All outrank normal tasks.

**Q. How do page faults affect real-time tasks?**
A page fault that needs disk I/O can cost milliseconds, which breaks the deadline. Real-time applications call `mlockall` to keep their memory resident.

**Q. Can a real-time task hog the machine?**
Yes, so Linux limits real-time tasks by default to 95% of CPU time per second, so the system stays recoverable.

**Q. How do you measure real-time performance?**
With `cyclictest` from the rt-tests package, which measures timer wake-up latency. Judge by the maximum over a long run, not the average.

**Q. Does a real-time kernel make a database faster?**
No. It usually makes it slightly slower. Databases need throughput, not bounded latency.

**Q. Where is real-time used?**
Industrial control, robotics, telecom and 5G infrastructure, medical devices, automotive systems and professional audio.

**Q. How do you get a real-time kernel on Ubuntu?**
Through Ubuntu Pro with `pro enable realtime-kernel` on earlier releases. Canonical states that since PREEMPT_RT is upstream, the real-time kernel is freely available from Ubuntu 26.04 with `apt install ubuntu-realtime`.

**Q. Is PREEMPT_RT a guaranteed hard real-time system?**
It bounds the kernel's contribution to latency, and that works well in practice. A strict guarantee also depends on hardware, firmware and configuration, so safety-critical systems need careful validation.

**Q. What is the difference between a real-time kernel and an RTOS?**
An RTOS (such as FreeRTOS or VxWorks) is designed for real-time from the start and is small. A real-time Linux kernel brings that determinism to a full general-purpose OS with a large ecosystem.

---

## Traps to avoid

| Trap                                                   | Say this instead                                              |
| ------------------------------------------------------ | ------------------------------------------------------------- |
| "Real-time is faster for time-sensitive things."       | "Real-time is more _predictable_, not faster."                |
| Listing PREEMPT_RT features with no link to throughput | Always connect each change to its cost                        |
| "Real-time is for embedded only."                      | "Also telco, finance, audio and industrial servers."          |
| Claiming a firm hard guarantee in all cases            | "Bounded in practice, subject to hardware and configuration." |

## If you blank out

> "Real-time is about guaranteeing a maximum response time, not about speed. To guarantee it, the kernel does extra work, like preempting more often, so average throughput is a bit lower."

## Delivery notes

- The sentence "real-time means predictable, not fast" must come out in the first ten seconds.
- Name at most three PREEMPT_RT changes unless asked for more.
