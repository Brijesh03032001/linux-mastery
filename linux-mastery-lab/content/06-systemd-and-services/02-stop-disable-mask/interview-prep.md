# Interview Prep: `stop` vs `disable` vs `mask` (Q9)

## The question, word for word

> "What is the difference between systemctl stop, systemctl disable, and systemctl mask?"

**Type:** "A vs B vs C", a follow-up to Q8. Use a frame first (three questions: now, boot, at all), then one line each, then the mechanism.

**What the interviewer is listening for:** that `disable` does not stop anything, that `stop` does not survive a reboot, and that `mask` links to `/dev/null` and blocks even manual starts.

---

## The 30-second answer

> "`stop` stops the running service now but changes nothing else, so if it's enabled it comes back at boot. `disable` removes the boot symlinks so it won't start automatically, but it doesn't stop a running service and it can still be started by hand or by a dependency. `mask` links the unit file to `/dev/null`, so nothing can start it at all, including a manual start. So: now, boot, and never."

---

## The narrated answer (about 80 seconds)

| Beat                   | Say                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Delivery                                                            |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| **1. The frame**       | "They answer three different questions. `stop` is about _now_: it stops the running service. `disable` is about _boot_: it stops it starting automatically. And `mask` is about _whether it can start at all_."                                                                                                                                                                                                                                               | Hold up three fingers if you are in person. Pause.                  |
| **2. One line each**   | "`stop` just stops the running process now. It doesn't change boot behaviour, so if the service is enabled it comes back at the next boot. `disable` removes the symlinks that `enable` created, so it won't start at boot, but it doesn't stop a running service, and you can still start it by hand or have another unit pull it in. `mask` links the unit file to `/dev/null`, so nothing can start it: not boot, not a manual `start`, not a dependency." | Pace evenly. Stress "doesn't stop a running service" for `disable`. |
| **3. Mechanism**       | "Mechanically, `enable` and `disable` create and remove a symlink in a `.wants` directory, and `mask` creates a symlink to `/dev/null` in `/etc/systemd/system`. `stop` touches no files."                                                                                                                                                                                                                                                                    | Short. It shows you know how it works.                              |
| **4. Practical close** | "So to turn something off permanently I'd usually use `disable --now`, and I'd only use `mask` when it must be impossible to start, for example when another unit keeps pulling in a service I don't want."                                                                                                                                                                                                                                                   | Then stop.                                                          |

---

## The table to draw if asked (or to see in your head)

|           | Stops now | Prevents boot start | Prevents manual start | Prevents dependency start |
| --------- | --------- | ------------------- | --------------------- | ------------------------- |
| `stop`    | Yes       | No                  | No                    | No                        |
| `disable` | No        | Yes                 | No                    | No                        |
| `mask`    | No        | Yes                 | Yes                   | Yes                       |

---

## Follow-up questions and answers

**Q. Does `disable` stop the service?**
No. It only removes the boot symlinks. Use `systemctl disable --now` to stop it as well.

**Q. If I stop an enabled service, what happens at the next boot?**
It starts again, because `stop` does not change the enablement.

**Q. Can you start a disabled service?**
Yes. `systemctl start X` works. A dependency, socket, timer or path unit can also start it.

**Q. Can you start a masked service?**
No. It fails with "Unit X.service is masked". Even `enable` fails until you `unmask`.

**Q. What does `mask` do on disk?**
Creates a symlink `/etc/systemd/system/X.service` to `/dev/null` (or in `/run/systemd/system` with `--runtime`). It shadows the vendor unit file, which is untouched.

**Q. What does `enable` do on disk?**
Creates symlinks according to the unit's `[Install]` section, typically in `/etc/systemd/system/multi-user.target.wants/`.

**Q. How do you stop a service and keep it from starting at boot, in one command?**
`systemctl disable --now X`.

**Q. How do you check whether a unit is enabled, disabled or masked?**
`systemctl is-enabled X`, which prints `enabled`, `disabled`, `masked`, `static` or `indirect`. `systemctl status X` also shows it on the `Loaded:` line.

**Q. What is a static unit?**
A unit with no `[Install]` section, so it cannot be enabled or disabled. It runs only when another unit pulls it in or you start it manually.

**Q. I stopped and disabled a service and it keeps coming back. Why?**
Something else starts it: a socket unit, timer, path unit, or another unit that `Wants=` or `Requires=` it. Find it with `systemctl list-dependencies --reverse X` and stop or disable the trigger, or mask the service.

**Q. When would you mask a service?**
When it must never run: a conflicting service that packages or other units keep pulling in, or targets like `sleep.target` to prevent suspend, or a service you must keep from starting even by accident.

**Q. How do you undo a mask?**
`systemctl unmask X`.

**Q. Does `mask` stop a running service?**
No. Use `mask --now`, or `stop` it separately.

**Q. Can you mask a unit you created in `/etc/systemd/system`?**
No, it fails, because the mask link would need the same filename. Masking is mainly for vendor units in `/usr/lib/systemd/system`. For your own, delete or disable it.

**Q. What is the difference between `stop` and `kill`?**
`stop` asks the service to shut down cleanly (`SIGTERM`, then `SIGKILL` after a timeout) and tracks its cgroup. `systemctl kill` sends a signal you choose to the unit's processes.

---

## Traps to avoid

| Trap                           | Say this instead                                                      |
| ------------------------------ | --------------------------------------------------------------------- |
| "`disable` turns it off."      | "`disable` stops it starting at boot. It doesn't stop a running one." |
| "`stop` stops it permanently." | "`stop` is for now. It comes back at boot if it's enabled."           |
| "`mask` deletes the service."  | "`mask` links it to `/dev/null`, so it cannot be started."            |
| Not mentioning manual starts   | The key distinction between `disable` and `mask`                      |

## If you blank out

> "`stop` is now, `disable` is at boot, and `mask` is never: it links the unit to `/dev/null`, so even a manual start fails."

## Delivery notes

- Open with the three-question frame. It makes you sound organised.
- If asked "have you used mask?", answer honestly. A real example you know of (for example masking the sleep targets) is fine if true for you. If not, say: "I know it from the documentation, and I'd use it for a conflicting service."
