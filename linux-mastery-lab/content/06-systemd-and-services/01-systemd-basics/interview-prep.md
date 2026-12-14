# Interview Prep: systemd (Q8)

## The question, word for word

> "What is systemd, and how do you interact with it?"

**Type:** "What is X?" with a second ask ("how do you interact"). Answer both: define it, then name your tools with real commands.

**What the interviewer is listening for:** PID 1, init system and service manager, units, targets, `systemctl` and `journalctl`. This question is usually the doorway to Q9, so your answer should leave `enable`, `disable` and `mask` visible.

---

## The 30-second answer

> "systemd is the init system and service manager on modern Linux, including Ubuntu. It's PID 1, the first user-space process, and it starts the system in parallel according to dependencies, then supervises services. Everything is a unit, such as a service, timer or target, described by a small file. I interact with it mainly through `systemctl`, to start, stop, restart, enable and disable services and check status, and `journalctl` to read logs."

---

## The narrated answer (about 80 seconds)

| Beat                    | Say                                                                                                                                                                                                                                                                                                              | Delivery                                                           |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| **1. Define and place** | "systemd is the init system and service manager on modern Linux, including Ubuntu. It's PID 1, the first user-space process the kernel starts. It brings the system up in the right order, in parallel where possible, and then starts, stops and supervises services while the machine runs."                   | Plain, confident. "PID 1" is the anchor phrase.                    |
| **2. Concepts**         | "Everything it manages is a **unit**, described by a small text file. Services are `.service` units, and there are also timers, sockets, mounts and **targets**, which group units into system states, replacing the old runlevels. A unit file says what to run, what it depends on, and what should start it." | Count: unit, targets, unit file.                                   |
| **3. Interaction**      | "Mainly through `systemctl`: `status`, `start`, `stop`, `restart`, `enable` and `disable` to control services and boot behaviour. For logs I use `journalctl`, for example `journalctl -u nginx -f`. After editing a unit file I run `systemctl daemon-reload`. For boot problems there's `systemd-analyze`."    | Name the commands the way you would say them aloud.                |
| **4. The hook**         | "One thing worth knowing is that _active_ and _enabled_ are separate things. A service can be running but not enabled at boot, or the other way round. And there's also `mask`, which is stronger than `disable`."                                                                                               | Lighter tone. You are offering the next topic. Q9 usually follows. |

---

## Follow-up questions and answers

**Q. What did systemd replace and why?**
SysV init, which ran shell scripts serially by runlevel. It was slower, and each script had to handle daemonising and restarts itself. systemd starts units in parallel, handles dependencies and supervises services. Ubuntu moved to it from 15.04.

**Q. What is PID 1 and why does it matter?**
The first user-space process, started by the kernel. All other processes descend from it. It also adopts orphaned processes and reaps zombies. If it dies, the kernel panics.

**Q. What is a unit?**
A configuration file describing something systemd manages: a service, socket, timer, target, mount, path and so on.

**Q. What is a target?**
A group of units representing a system state, replacing runlevels. `multi-user.target` is a text-mode multi-user system, `graphical.target` adds a GUI, `rescue.target` is single-user. `systemctl get-default` shows the default.

**Q. Walk me through a unit file.**
`[Unit]` has the description and relationships (`After=`, `Wants=`, `Requires=`). `[Service]` has how to run it (`ExecStart=`, `User=`, `Environment=`, `Restart=`). `[Install]` has what `enable` does (`WantedBy=multi-user.target`).

**Q. What is the difference between `Requires=` and `Wants=`?**
Both are dependencies. `Requires` is strong: if the dependency is stopped, this unit is stopped too, and if it fails to start (with `After=` ordering), this unit is not started. `Wants` is weak: the unit starts anyway. Neither sets order. `After=` and `Before=` set order.

**Q. What is the difference between `restart` and `reload`?**
`restart` stops and starts the service, interrupting it. `reload` asks the service to reread its configuration while it keeps running, if it supports that.

**Q. What does `daemon-reload` do?**
Makes systemd reread unit files from disk. It does not restart running services. Run it after you create or edit a unit.

**Q. What is the difference between active and enabled?**
Active means running now. Enabled means set up to start at boot (symlinks exist). They are independent.

**Q. A service fails to start. How do you troubleshoot?**
`systemctl status service` for the state and last log lines, `journalctl -u service -b` for the full log, `systemctl cat service` to see the unit in effect, check the `ExecStart` path, user and permissions and environment, and fix the unit, `daemon-reload` and restart.

**Q. Where do unit files live and which wins?**
`/etc/systemd/system` (admin, highest priority), `/run/systemd/system` (runtime), `/usr/lib/systemd/system` (packages, lowest). Never edit package files. Use `systemctl edit` for drop-ins.

**Q. What is a systemd timer?**
A unit that triggers another unit on a schedule or after an event. A modern alternative to cron, with logging, dependency integration, and `Persistent=true` to catch up on missed runs.

**Q. What is socket activation?**
systemd listens on a socket on behalf of a service and starts the service only when a connection arrives. It saves resources and lets services start in any order.

**Q. How does systemd stop a service?**
It runs the unit's `ExecStop=` command if there is one, then sends `SIGTERM` to every process in the service's cgroup, waits for the timeout (default 90 seconds), and sends `SIGKILL` to anything still running.

**Q. Why does systemd use cgroups?**
So it can track every process a service starts, even those that double-fork, stop them all together, and apply CPU or memory limits.

**Q. Does a container run systemd?**
Usually not. A container normally runs a single application as PID 1.

**Q. How do you see how long boot took and what was slow?**
`systemd-analyze` for the total, `systemd-analyze blame` for the slowest units, `systemd-analyze critical-chain` for the chain that gated boot.

**Q. Criticisms of systemd?**
It is large, covers a lot of ground against the "one tool one job" tradition, and logs are binary. The benefits are consistent service management, dependency handling and supervision, which is why most major distributions adopted it.

---

## Traps to avoid

| Trap                                | Say this instead                                          |
| ----------------------------------- | --------------------------------------------------------- |
| "systemd starts services." and stop | Add PID 1, units, dependencies, supervision               |
| "Enabled means running."            | "Enabled means starts at boot. Active means running now." |
| "`daemon-reload` restarts it."      | "It rereads unit files. A restart is separate."           |
| Only knowing `start` and `stop`     | Mention `enable`, `status`, `journalctl`                  |
| Editing `/usr/lib/systemd/system`   | "`systemctl edit` or a unit in `/etc/systemd/system`."    |

## If you blank out

> "It's the first process on the system, PID 1, that starts and manages services. I use `systemctl` to control them and `journalctl` to read their logs."

## Delivery notes

- Keep your tool list to `systemctl`, `journalctl`, `systemd-analyze`. Do not recite every command.
- The Q9 hook in beat 4 is deliberate. Be ready for the question.
