# Lesson 6.2: `stop` vs `disable` vs `mask`

> **Interview question (Q9):** "What is the difference between systemctl stop, systemctl disable, and systemctl mask?"
> **Priority:** High. **Reading time:** about 25 minutes.
> **Builds on:** Lesson 6.1 (systemd, units, active vs enabled). Read that first. This question is the usual follow-up to Q8.

## What you will be able to do after this lesson

- Give the one-line difference between the three, using a clear picture.
- Say exactly what each changes on disk (symlinks) and what it leaves alone.
- Fill in the comparison table from memory.
- Say what happens if something tries to start a stopped, a disabled and a masked service.
- Choose the right command for a given situation, and name the combined `--now` forms.

---

## 1. Start with a table lamp

You have a lamp that comes on automatically every evening at six, from a timer plug.

- **`stop`** is switching the lamp off *right now*. Tomorrow at six the timer turns it on again. Anybody can still switch it on by hand.
- **`disable`** is taking the lamp off the timer. It will not come on by itself tomorrow. But if it is on right now it stays on, and anyone can still switch it on by hand.
- **`mask`** is removing the bulb socket and locking the cupboard. Nobody can switch it on, not the timer, not by hand, not another appliance that wants light.

Three different questions are hiding in this:

| Question | Answered by |
|---|---|
| Is it running **now**? | `stop` (and `start`) |
| Will it start **at boot** (or when its target is reached)? | `enable` / `disable` |
| Can **anything at all** start it? | `mask` / `unmask` |

Keep this table in your head. It is the answer.

---

## 2. What each command really does

### `systemctl stop X`

Stops the running service **now**. systemd sends `SIGTERM`, waits (default 90 seconds), then `SIGKILL`, and cleans up everything in the unit's cgroup.

- It changes **no files**. It does nothing to boot behaviour.
- If the service is enabled, it will start again at the next boot.
- It can also be started again **later** by: a manual `start`, a dependency (another unit that `Wants=` or `Requires=` it), a **socket** unit that listens on its behalf, a **timer**, or a **path** unit.

> **Gotcha worth knowing:** if a service is socket-activated, stopping the service alone is not enough. The `.socket` unit keeps listening, and the next connection starts the service again. (For example, recent Ubuntu releases activate SSH through `ssh.socket`.) To stay stopped you must stop the socket as well.

### `systemctl disable X`

Removes the symlinks that `enable` created, so the unit is no longer pulled in at boot by its target.

From the systemd manual: it "removes all symlinks to the unit files backing the specified units from the unit configuration directory, and hence undoes any changes made by enable." And: "this command does not implicitly stop the units that are being disabled."

- It does **not** stop a running service. (Add `--now` to stop it too.)
- The unit can still be started **manually**, and can still be started by **dependencies**, **sockets** and **timers**.
- It also disables any units listed in the unit's `Also=` setting.

### `systemctl mask X`

Makes the unit impossible to start. From the manual: "This will link these unit files to /dev/null, making it impossible to start them. This is a stronger version of disable, since it prohibits all kinds of activation of the unit, including enablement and manual activation. Use this option with care."

- It creates a symlink named `/etc/systemd/system/X.service` pointing to `/dev/null`. That shadows the real unit file, so systemd sees an empty, unusable unit.
- It does **not** stop a running service. (Add `--now` to stop it too.)
- A manual start fails: `Failed to start X.service: Unit X.service is masked.`
- `systemctl enable` on a masked unit also fails.
- `systemctl unmask X` removes the symlink and undoes it.
- With `--runtime`, the mask lasts only until the next reboot (the link goes in `/run/systemd/system`).
- Limitation, per the manual: it is "primarily useful to mask units shipped by the vendor", since it fails if a unit file already exists under `/etc/systemd/system`.

---

## 3. What changes on disk

![The symlinks behind enable, disable and mask](diagrams/symlinks.png)

The picture shows why these commands behave as they do. They are mostly **symlink operations**:

| Command | File effect |
|---|---|
| `enable` | Creates `/etc/systemd/system/<target>.wants/X.service`, a link to the unit file |
| `disable` | Removes that link |
| `mask` | Creates `/etc/systemd/system/X.service`, a link to `/dev/null` |
| `unmask` | Removes that link |
| `stop`, `start` | Change **no files**. They act on the running process only |

So *enabled* is stored as a symlink in a `.wants` directory, and *masked* is stored as a symlink to `/dev/null`. This is a good detail to mention in an interview, since it shows you understand the mechanism rather than only the commands.

---

## 4. The comparison table

| | Stops it **now**? | Prevents start **at boot**? | Prevents **manual** `start`? | Prevents start **by a dependency, socket or timer**? | Undo |
|---|---|---|---|---|---|
| `stop` | **Yes** | No | No | No | `start` |
| `disable` | No | **Yes** (via that target) | No | No | `enable` |
| `mask` | No | **Yes** | **Yes** | **Yes** | `unmask` |

Notes on the dependency column: when a unit is masked and something else pulls it in, the start job fails with "unit is masked". A unit that merely `Wants=` it carries on without it. A unit that `Requires=` it fails to start.

**Reading the table:** `mask` is the only one that blocks *every* route. `disable` removes one route (the boot route). `stop` removes none. It only acts on the present moment.

### Combining them

| Command | Equivalent to |
|---|---|
| `systemctl enable --now X` | `enable` then `start` |
| `systemctl disable --now X` | `disable` then `stop` |
| `systemctl mask --now X` | `mask` then `stop` |
| `systemctl stop X && systemctl disable X` | Same as `disable --now` |

A common task, "turn this service off for good", is `systemctl disable --now X`. Use `mask --now X` only when it must be impossible to start.

---

## 5. Choosing the right one

![Which command do I need?](diagrams/which-one.png)

**Examples from real life:**

| Situation | Command | Why |
|---|---|---|
| Free up the port while I fix something | `stop` | Temporary, and I will start it again |
| This server should not run the Bluetooth daemon at boot, but I may use it | `disable` | Not at boot, still available by hand |
| Two services fight over the same port, and a package keeps starting the wrong one | `mask` the one you never want | `disable` would not stop another unit from pulling it in |
| Prevent a laptop from suspending: `systemctl mask sleep.target suspend.target hibernate.target hybrid-sleep.target` | `mask` | Blocks every request to reach those targets |
| Stop the service now and never start at boot | `disable --now` | Both effects, still startable manually |

---

## 6. Related states you will see

`systemctl is-enabled X` prints one of these words:

| Output | Meaning |
|---|---|
| `enabled` | Symlinks exist: starts at boot |
| `disabled` | Installed, no boot symlinks |
| `masked` | Linked to `/dev/null`: cannot start |
| `static` | Has no `[Install]` section, so it cannot be enabled. It runs only if another unit pulls it in or you start it |
| `indirect` | Enabled through another unit (for example through `Also=`) |

And `systemctl status X` shows `Loaded: ... (enabled)` or `(disabled)` or `(masked)` next to `Active: active (running)` or `inactive (dead)`. The `Loaded` line is about configuration, and the `Active` line is about the present.

---

## 7. A worked scenario

An engineer runs:

```
systemctl stop cups
systemctl disable cups
```

Afterwards, the printing service `cups` is not running, and it does not start at boot. But the engineer notices `cups` came back after printing something. Why?

Because `cups` is also triggered by **socket** and **path** units (`cups.socket`, `cups.path`). `stop` and `disable` on the service did not touch those. A print request arrived on the socket and activated the service again.

Fixes: also disable and stop `cups.socket` and `cups.path`, or `mask` the service if it must never run.

This is the clearest practical example of why `disable` is not "off forever".

---

## 8. Common misconceptions

| What people say | What is true |
|---|---|
| "`disable` stops the service." | No. It only removes boot symlinks. Use `disable --now`. |
| "`stop` keeps it off after reboot." | No. If it is enabled, it starts again at boot. |
| "`mask` stops a running service." | No. It blocks future starts. Use `mask --now` to stop it too. |
| "A disabled service cannot run." | It can still be started manually or by a dependency. |
| "`mask` deletes the unit file." | It creates a symlink to `/dev/null` that shadows it. The vendor file is untouched. |
| "`mask` and `disable` are similar strengths." | `mask` blocks all activation. `disable` removes only the boot route. |
| "I can mask any unit." | It fails if a unit file already exists in `/etc/systemd/system`. |

---

## 9. Tell it like this

**Step 1. The one-sentence frame (15 seconds).**
> "They answer three different questions. `stop` is about *now*: it stops the running service. `disable` is about *boot*: it stops it starting automatically. And `mask` is about *whether it can start at all*."

*Why it works:* a simple frame that organises everything. Interviewers like a candidate who starts with the structure.

**Step 2. Each in one line (35 seconds).**
> "`stop` just stops the running process now. It doesn't change boot behaviour, so if the service is enabled it comes back at the next boot. `disable` removes the symlinks that `enable` created, so it won't start at boot, but it doesn't stop a running service, and you can still start it by hand or have another unit pull it in. `mask` links the unit file to `/dev/null`, so nothing can start it: not boot, not a manual `start`, not a dependency."

**Step 3. The mechanism (15 seconds).**
> "Mechanically, `enable` and `disable` create and remove a symlink in a `.wants` directory, and `mask` creates a symlink to `/dev/null` in `/etc/systemd/system`. `stop` touches no files."

**Step 4. The practical close (15 seconds).**
> "So to turn something off permanently I'd usually use `disable --now`, and I'd only use `mask` when it must be impossible to start, for example when another unit keeps pulling in a service I don't want."

Total: about 80 seconds.

---

## 10. Self-test

<details>
<summary>1. Which command stops a running service now?</summary>

`systemctl stop`. It changes no configuration files.
</details>

<details>
<summary>2. If I <code>disable</code> a running service, is it still running?</summary>

Yes. `disable` only removes boot symlinks. Use `disable --now` to stop it as well.
</details>

<details>
<summary>3. What does <code>mask</code> do physically?</summary>

Creates a symlink at `/etc/systemd/system/X.service` pointing to `/dev/null`, so systemd treats the unit as empty and unstartable.
</details>

<details>
<summary>4. Can a disabled service be started?</summary>

Yes: manually, by a dependency, by a socket, timer or path unit. A masked one cannot.
</details>

<details>
<summary>5. What happens if you try <code>systemctl start</code> on a masked unit?</summary>

It fails with "Unit X.service is masked".
</details>

<details>
<summary>6. How do you undo each?</summary>

`stop`: `start`. `disable`: `enable`. `mask`: `unmask`.
</details>

<details>
<summary>7. How do you stop a service and prevent boot start in one command?</summary>

`systemctl disable --now X`.
</details>

<details>
<summary>8. I stopped and disabled a service, and it came back. Why?</summary>

A socket, timer, path unit or dependency started it again. Stop or disable those units too, or mask the service.
</details>

---

## 11. One-paragraph summary

`stop` stops the running service now and changes no files, so an enabled service returns at boot. `disable` removes the boot symlinks, so it will not start automatically, but it does not stop a running instance, and it can still be started manually or by a dependency. `mask` links the unit to `/dev/null`, blocking every kind of start including manual ones, and it is the strongest of the three. Add `--now` to `disable` or `mask` to stop the running service too, and use `unmask` to undo a mask.

**Next:** `interview-prep.md` and `cheatsheet.md`, then Lesson 6.3 (timers, cron and journald).
