# Cheat Sheet: The Real-Time Kernel (Q18)

## The answer in one line
**Real-time means predictable, not fast. It bounds the worst-case delay, and the extra preemption and locking needed to do that cost some throughput.**

![Latency: standard vs real-time (illustrative)](diagrams/latency-strip.png)

## Vocabulary

| Term | Meaning |
|---|---|
| Throughput | Work per second |
| Latency | Delay between event and response |
| Jitter | Variation in latency |
| Deadline | Latest acceptable response time |
| Hard RT | Missed deadline = failure (airbag, PLC) |
| Soft RT | Missed deadline = lower quality (video) |

## Standard kernel: why the worst case is long
- Non-preemptible sections (spinlocks)
- Interrupt handlers run first, uninterrupted
- Deferred work done in batches
- Scheduler favours fairness over urgency

## PREEMPT_RT: what changes (merged in **Linux 6.12**)

| Change | Effect |
|---|---|
| Fully preemptible kernel | Urgent task does not wait |
| Spinlocks to sleeping `rt_mutex` | No long non-preemptible sections |
| Priority inheritance | Prevents priority inversion |
| Threaded interrupts | Handlers can be outranked |
| High-resolution timers | Precise wake-ups |
| `SCHED_FIFO`, `SCHED_RR`, `SCHED_DEADLINE` | RT tasks beat normal tasks |

## Why throughput drops
More context switches, locking and priority-inheritance overhead, interrupts need thread scheduling, less batching, RT tasks starve normal ones, power saving often off.

## Priority inversion

![Priority inversion](diagrams/priority-inversion.png)

Low holds lock, High waits, Medium preempts Low. Fix: **priority inheritance**. Mars Pathfinder, 1997.

## Writing a real-time app
`SCHED_FIFO` (priority 1-99, `chrt`), `mlockall` (no page faults), no unbounded work, isolate CPUs (`isolcpus`, `nohz_full`, IRQ affinity). Measure with `cyclictest` (look at the **maximum**). Default RT CPU cap is 95% per second.

## Ubuntu
Ubuntu Pro: `pro enable realtime-kernel`. From 26.04: `apt install ubuntu-realtime` (per Canonical). Used in industrial, telco, healthcare robotics, automotive.

## Use / avoid

| Use | Avoid |
|---|---|
| Deadlines are part of correctness | Databases, batch jobs, web servers |
| Need measured worst-case bound | Average speed is all that matters |

## Five-beat narration
1. Real-time is **predictable**, not fast
2. Two couriers (optional)
3. PREEMPT_RT mechanisms (three)
4. Each costs throughput
5. Use where a miss is a failure

## Do not say
- "Real-time is faster."
- "Low latency equals real-time."
