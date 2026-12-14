# Cheat Sheet: The Real-Time Kernel (Q18)

## The answer in one line

**Real-time means predictable, not fast. It bounds the worst-case delay, and the extra preemption and locking needed to do that cost some throughput.**

![Latency: standard vs real-time (illustrative)](diagrams/latency-strip.png)

## Vocabulary

| Term               | Meaning                                                      |
| ------------------ | ------------------------------------------------------------ |
| Throughput         | Work per second                                              |
| Latency            | Delay between event and response                             |
| Jitter             | Variation in latency                                         |
| Deadline           | Latest acceptable response time                              |
| Worst-case latency | Longest delay ever seen: the real-time number                |
| Hard RT            | Missed deadline = failure (airbag, PLC)                      |
| Soft RT            | Missed deadline = lower quality (video)                      |
| Preempt            | Pause a running task so another can run                      |
| Context switch     | CPU moves from one task to another                           |
| Spinlock           | Lock whose waiter loops on the CPU, no task switch meanwhile |

## Standard kernel: why the worst case is long

- Non-preemptible sections (spinlocks)
- Interrupt handlers run first, uninterrupted
- Deferred work done in batches
- Scheduler favours fairness over urgency

## PREEMPT_RT: what changes (merged in **Linux 6.12**)

| Change                           | Effect                           |
| -------------------------------- | -------------------------------- |
| Fully preemptible kernel         | Urgent task does not wait        |
| Spinlocks to sleeping `rt_mutex` | No long non-preemptible sections |
| Priority inheritance             | Prevents priority inversion      |
| Threaded interrupts              | Handlers can be outranked        |

In every kernel, made dependable by RT: high-resolution timers; `SCHED_FIFO`, `SCHED_RR`, `SCHED_DEADLINE` (RT tasks beat normal tasks).

## Why throughput drops

| RT choice                    | Cost                                 |
| ---------------------------- | ------------------------------------ |
| Preempt almost anywhere      | More context switches, colder caches |
| Sleeping locks + inheritance | Bookkeeping overhead                 |
| Threaded interrupts          | Scheduling per interrupt             |
| RT tasks first               | Normal tasks delayed or starved      |
| No long batches              | Lost batching efficiency             |
| Stable timing                | Power saving often off               |

## Priority inversion

![Priority inversion](diagrams/priority-inversion.png)

Low holds lock, High waits, Medium preempts Low. Fix: **priority inheritance** (Low runs at High's priority until it releases the lock). Mars Pathfinder, 1997.

## Writing a real-time app

| Step                | How                                                                                                   |
| ------------------- | ----------------------------------------------------------------------------------------------------- |
| RT scheduling class | `SCHED_FIFO` priority 1–99: `chrt -f 50 cmd`                                                          |
| No page faults      | `mlockall`                                                                                            |
| Bounded code path   | No `malloc` surprises, blocking I/O, unbounded loops                                                  |
| Quiet CPUs          | `isolcpus`, `nohz_full`, IRQ affinity                                                                 |
| Measure             | `cyclictest` (rt-tests): judge the **maximum**                                                        |
| Safety cap          | RT tasks get at most 95% CPU per second (`sched_rt_runtime_us` 950000 / `sched_rt_period_us` 1000000) |

`nice`/`renice` only adjust the normal class: they never make a task real-time.

## Checking a system

| Command                             | Shows                                                    |
| ----------------------------------- | -------------------------------------------------------- |
| `uname -v`                          | `PREEMPT_RT` on a real-time kernel                       |
| `ps -eo pid,cls,rtprio,ni,comm`     | Class per task: `TS` normal, `FF` FIFO, `RR` round-robin |
| `chrt -p PID`                       | One task's policy and priority                           |
| `sysctl kernel.sched_rt_runtime_us` | The RT CPU cap                                           |

## Ubuntu

Ubuntu Pro: `pro enable realtime-kernel`. From 26.04: `apt install ubuntu-realtime` (per Canonical). `lowlatency` flavour = lower latency, not real-time. Used in industrial, telco, healthcare robotics, automotive.

## Use / avoid

| Use                               | Avoid                              |
| --------------------------------- | ---------------------------------- |
| Deadlines are part of correctness | Databases, batch jobs, web servers |
| Need measured worst-case bound    | Average speed is all that matters  |

## Five-beat narration

1. Real-time is **predictable**, not fast
2. Two couriers (optional)
3. PREEMPT_RT mechanisms (three)
4. Each costs throughput
5. Use where a miss is a failure

## Do not say

- "Real-time is faster."
- "Low latency equals real-time."
- "`nice -n -20` makes it real-time."
