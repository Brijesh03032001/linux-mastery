# Lesson 6.2: `stop` vs `disable` vs `mask`

> **Interview question (Q9):** "What is the difference between systemctl stop, systemctl disable, and systemctl mask?"
> **Priority:** High. **Reading time:** about 30 minutes.
> **Builds on:** Lesson 6.1 (systemd, units, active vs enabled). Read that first. This question is the usual follow-up to Q8.

## What you will be able to do after this lesson

- Give the one-line difference between the three, using a clear picture.
- Say exactly what each changes on disk (symlinks) and what it leaves alone.
- Fill in the comparison table from memory.
- Say what happens if something tries to start a stopped, a disabled and a masked service.
- Choose the right command for a given situation, and name the combined `--now` forms.

---

## 1. The problem: "turn it off" means three different things

Your manager says, "Turn off the printing service on that server." Do they mean:

- stop it **right now**, but let it come back after the next reboot?
- stop it starting **at boot**, but keep it available?
- make sure it can **never** run, whatever anyone or anything does?

systemd has one command for each meaning. Mixing them up is how services "mysteriously come back".

### A table lamp

You have a lamp that comes on automatically every evening at six, from a timer plug.

- **`stop`** is switching the lamp off _right now_. Tomorrow at six the timer turns it on again. Anybody can still switch it on by hand.
- **`disable`** is taking the lamp off the timer. It will not come on by itself tomorrow. But if it is on right now it stays on, and anyone can still switch it on by hand.
- **`mask`** is removing the bulb socket and locking the cupboard. Nobody can switch it on: not the timer, not a person, not another appliance that wants light.

Where the picture breaks: in a house, "anyone" means people. In systemd, the "anyone" who can switch a service on also includes **other units**: a service that depends on it, a **socket** unit that listens for connections on its behalf, a **timer**, or a **path** unit watching a file. Section 7 shows why that matters.

Three different questions are hiding in this:

| Question                                                   | Answered by          |
| ---------------------------------------------------------- | -------------------- |
| Is it running **now**?                                     | `stop` (and `start`) |
| Will it start **at boot** (or when its target is reached)? | `enable` / `disable` |
| Can **anything at all** start it?                          | `mask` / `unmask`    |

> **Key idea** `stop` is about **now**. `disable` is about **boot**. `mask` is about **whether it can start at all**.

### Every way a service can be started

```mermaid title="Every route into a service, and the one gate mask closes"
flowchart LR
  B["Boot: link in a target's .wants"] --> G{"Masked?"}
  M["You: systemctl start"] --> G
  D["Another unit: Wants or Requires"] --> G
  S["Socket, timer or path unit"] --> G
  G -->|no| R["Service runs"]
  G -->|yes| X["Refused: unit is masked"]
```

- `disable` removes only the **first** arrow (the boot link).
- `mask` closes the **gate**, so every arrow is refused.
- `stop` ends the running service, but leaves every arrow and the gate exactly as they were.

---

## 2. What each command really does

### `systemctl stop X`

Stops the running service **now**. systemd runs the unit's `ExecStop=` command if it has one, then sends `SIGTERM` to the processes in the unit's cgroup, waits (90 seconds by default), and sends `SIGKILL` to anything left.

- It changes **no files**. It does nothing to boot behaviour.
- If the service is enabled, it will start again at the next boot.
- It can also be started again **later** by: a manual `start`, a dependency (another unit that `Wants=` or `Requires=` it), a **socket** unit that listens on its behalf, a **timer**, or a **path** unit.

> **Common mistake** Stopping only the service when it is **socket-activated**. In socket activation, systemd itself holds the listening socket (through a `.socket` unit) and starts the service when the first connection arrives. Stop the service and the `.socket` unit keeps listening, so the next connection starts it again. Recent Ubuntu releases (22.10 and later) start SSH this way, through `ssh.socket`. To keep it stopped, stop the socket as well.

### `systemctl disable X`

Removes the symlinks that `enable` created, so the unit is no longer pulled in at boot by its target.

From the systemd manual: it "removes all symlinks to the unit files backing the specified units from the unit configuration directory, and hence undoes any changes made by enable." And: "this command does not implicitly stop the units that are being disabled."

- It does **not** stop a running service. (Add `--now` to stop it too.)
- The unit can still be started **manually**, and by **dependencies**, **sockets** and **timers**.
- It also disables any units listed in the unit's `Also=` setting.

### `systemctl mask X`

Makes the unit impossible to start. From the manual: "This will link these unit files to /dev/null, making it impossible to start them. This is a stronger version of disable, since it prohibits all kinds of activation of the unit, including enablement and manual activation. Use this option with care."

- It creates a symlink named `/etc/systemd/system/X.service` pointing to `/dev/null`. Because `/etc/systemd/system` has the highest priority (Lesson 6.1), this link **shadows** the real unit file, and systemd treats the unit as masked.
- It does **not** stop a running service. (Add `--now` to stop it too.)
- A manual start fails: `Failed to start X.service: Unit X.service is masked.`
- `systemctl enable` on a masked unit also fails.
- `systemctl unmask X` removes the symlink and undoes it.
- With `--runtime`, the mask lasts only until the next reboot (the link goes in `/run/systemd/system`).
- Limitation, per the manual: it is "primarily useful to mask units shipped by the vendor". It fails if a unit file with that name already exists in `/etc/systemd/system`, because the link would need the same file name.

---

## 3. What changes on disk

![The symlinks behind enable, disable and mask](diagrams/symlinks.png)

The picture shows why these commands behave as they do. They are mostly **symlink operations** (a symlink is a small file that points to another path, Lesson 4.2):

| Command         | File effect                                                                     |
| --------------- | ------------------------------------------------------------------------------- |
| `enable`        | Creates `/etc/systemd/system/<target>.wants/X.service`, a link to the unit file |
| `disable`       | Removes that link                                                               |
| `mask`          | Creates `/etc/systemd/system/X.service`, a link to `/dev/null`                  |
| `unmask`        | Removes that link                                                               |
| `stop`, `start` | Change **no files**. They act on the running processes only                     |

So _enabled_ is stored as a symlink in a `.wants` directory, and _masked_ is stored as a symlink to `/dev/null`. This is a good detail to mention in an interview, since it shows you understand the mechanism rather than only the commands.

### Worked example: watch the symlinks move

These are the real messages on Ubuntu 22.04, using `cron` (the scheduler service). `cron` also has an old-style script in `/etc/init.d`, which is why `enable` and `disable` print two extra "SysV" lines: systemd keeps that script's settings in step.

```bash
$ systemctl is-enabled cron
enabled
$ sudo systemctl disable cron
Synchronizing state of cron.service with SysV service script with /lib/systemd/systemd-sysv-install.
Executing: /lib/systemd/systemd-sysv-install disable cron
Removed /etc/systemd/system/multi-user.target.wants/cron.service.
$ systemctl is-active cron
active
```

1. `is-enabled` confirms the boot link exists.
2. `disable` removes exactly one symlink, and says so.
3. `is-active` still says `active`: disabling stopped nothing.

Now mask it, stopping it at the same time:

```bash
$ sudo systemctl mask --now cron
Created symlink /etc/systemd/system/cron.service → /dev/null.
$ sudo systemctl start cron
Failed to start cron.service: Unit cron.service is masked.
```

4. `mask --now` creates the `/dev/null` link and stops the service.
5. Even a manual `start` by root is refused.

Put everything back:

```bash
$ sudo systemctl unmask cron
Removed /etc/systemd/system/cron.service.
$ sudo systemctl enable --now cron
Synchronizing state of cron.service with SysV service script with /lib/systemd/systemd-sysv-install.
Executing: /lib/systemd/systemd-sysv-install enable cron
Created symlink /etc/systemd/system/multi-user.target.wants/cron.service → /lib/systemd/system/cron.service.
```

(Ubuntu 24.04 prints the same steps, with small differences in quoting and in the `systemd-sysv-install` path.)

> **Try it** In the [playground](/playground), run the commands above yourself. Between steps, run [`ls`](/commands/ls) `-l /etc/systemd/system/multi-user.target.wants/` and `ls -l /etc/systemd/system/cron.service` to see the links appear and disappear.

---

## 4. The comparison table

|           | Stops it **now**? | Prevents start **at boot**? | Prevents **manual** `start`? | Prevents start **by a dependency, socket or timer**? | Undo     |
| --------- | ----------------- | --------------------------- | ---------------------------- | ---------------------------------------------------- | -------- |
| `stop`    | **Yes**           | No                          | No                           | No                                                   | `start`  |
| `disable` | No                | **Yes** (via that target)   | No                           | No                                                   | `enable` |
| `mask`    | No                | **Yes**                     | **Yes**                      | **Yes**                                              | `unmask` |

Notes on the dependency column: when a unit is masked and something else pulls it in, the start job fails with "unit is masked". A unit that merely `Wants=` it carries on without it. A unit that `Requires=` it fails to start.

**Reading the table:** `mask` is the only one that blocks _every_ route. `disable` removes one route (the boot route). `stop` removes none. It only acts on the present moment.

### Combining them

| Command                                   | Equivalent to           |
| ----------------------------------------- | ----------------------- |
| `systemctl enable --now X`                | `enable` then `start`   |
| `systemctl disable --now X`               | `disable` then `stop`   |
| `systemctl mask --now X`                  | `mask` then `stop`      |
| `systemctl stop X && systemctl disable X` | Same as `disable --now` |

A common task, "turn this service off for good", is `sudo systemctl disable --now X`. Use `mask --now X` only when it must be impossible to start.

---

## 5. Choosing the right one

![Which command do I need?](diagrams/which-one.png)

**Examples from real life:**

| Situation                                                                                                           | Command                       | Why                                                      |
| ------------------------------------------------------------------------------------------------------------------- | ----------------------------- | -------------------------------------------------------- |
| Free up the port while I fix something                                                                              | `stop`                        | Temporary, and I will start it again                     |
| This server should not run the Bluetooth daemon at boot, but I may use it                                           | `disable`                     | Not at boot, still available by hand                     |
| Two services fight over the same port, and a package keeps starting the wrong one                                   | `mask` the one you never want | `disable` would not stop another unit from pulling it in |
| Prevent a laptop from suspending: `systemctl mask sleep.target suspend.target hibernate.target hybrid-sleep.target` | `mask`                        | Blocks every request to reach those targets              |
| Stop the service now and never start at boot                                                                        | `disable --now`               | Both effects, still startable manually                   |

---

## 6. Related states you will see

`systemctl is-enabled X` prints one of these words:

| Output     | Meaning                                                                                                                            |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `enabled`  | Boot symlinks exist: starts at boot                                                                                                |
| `disabled` | Installed, has an `[Install]` section, but no boot symlinks                                                                        |
| `masked`   | Linked to `/dev/null`: cannot start                                                                                                |
| `static`   | Has no `[Install]` section, so it cannot be enabled. It runs only if another unit pulls it in or you start it                      |
| `indirect` | Not enabled itself, but its `Also=` setting names other units (often its own `.socket`), and enabling those is how it gets started |

And `systemctl status X` shows `enabled`, `disabled` or `masked` on its `Loaded:` line, next to the `Active:` line with `active (running)` or `inactive (dead)`. The `Loaded` line is about configuration, and the `Active` line is about the present. For a service that a socket, timer or path unit can start, `status` also prints a `TriggeredBy:` line naming those units.

---

## 7. A worked scenario

An engineer runs:

```bash
$ sudo systemctl stop cups
$ sudo systemctl disable cups
```

Afterwards, the printing service `cups` is not running, and it does not start at boot. But the engineer notices `cups` came back after someone printed. Why?

Step by step:

1. `cups` is also started by **socket** and **path** units: `cups.socket` listens for print requests, and `cups.path` starts the service when a particular file appears in the print system's working area.
2. `stop` and `disable` acted on `cups.service` only. They did not touch those two units.
3. A print request arrived on the socket, and `cups.socket` started `cups.service` again.

`systemctl status cups` would have warned them: its `TriggeredBy:` line lists `cups.socket` and `cups.path`.

Fixes: also stop and disable `cups.socket` and `cups.path`, or `mask` the service if it must never run.

This is the clearest practical example of why `disable` is not "off forever".

---

## 8. Common misconceptions

| What people say                               | What is true                                                                       |
| --------------------------------------------- | ---------------------------------------------------------------------------------- |
| "`disable` stops the service."                | No. It only removes boot symlinks. Use `disable --now`.                            |
| "`stop` keeps it off after reboot."           | No. If it is enabled, it starts again at boot.                                     |
| "`mask` stops a running service."             | No. It blocks future starts. Use `mask --now` to stop it too.                      |
| "A disabled service cannot run."              | It can still be started manually or by a dependency.                               |
| "`mask` deletes the unit file."               | It creates a symlink to `/dev/null` that shadows it. The vendor file is untouched. |
| "`mask` and `disable` are similar strengths." | `mask` blocks all activation. `disable` removes only the boot route.               |
| "I can mask any unit."                        | It fails if a unit file already exists in `/etc/systemd/system`.                   |

---

## 9. Tell it like this

**Step 1. The one-sentence frame (15 seconds).**

> "They answer three different questions. `stop` is about _now_: it stops the running service. `disable` is about _boot_: it stops it starting automatically. And `mask` is about _whether it can start at all_."

_Why it works:_ a simple frame that organises everything. Interviewers like a candidate who starts with the structure.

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

Creates a symlink at `/etc/systemd/system/X.service` pointing to `/dev/null`, so systemd treats the unit as masked and refuses to start it.
</details>

<details>
<summary>4. Can a disabled service be started?</summary>

Yes: manually, by a dependency, or by a socket, timer or path unit. A masked one cannot.
</details>

<details>
<summary>5. What happens if you try <code>systemctl start</code> on a masked unit?</summary>

It fails with `Failed to start X.service: Unit X.service is masked.`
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

A socket, timer, path unit or dependency started it again. `systemctl status X` shows the triggers on its `TriggeredBy:` line. Stop or disable those units too, or mask the service.
</details>

<details>
<summary>9. Why does a symlink to <code>/dev/null</code> make a unit impossible to start?</summary>

`/etc/systemd/system` has the highest priority, so the link hides the real unit file in `/usr/lib/systemd/system`. systemd sees that the unit's file is `/dev/null`, marks the unit masked, and refuses every start, whatever asked for it.
</details>

<details>
<summary>10. You wrote <code>/etc/systemd/system/myapp.service</code> yourself, and <code>sudo systemctl mask myapp</code> fails. Why, and what do you do instead?</summary>

The mask link would need the same path, and a real file is already there. For a unit you own, `disable --now` it, or move the unit file away and run `daemon-reload`.
</details>

<details>
<summary>11. On Ubuntu 24.04 a colleague runs <code>sudo systemctl disable --now ssh</code>, yet new SSH connections still succeed. Why?</summary>

SSH there is socket-activated. `ssh.socket` still listens on port 22 and starts `ssh.service` for each new connection. They would also have to stop and disable `ssh.socket` (and, on a remote machine, should think twice before cutting off their own access).
</details>

---

## 11. One-paragraph summary

`stop` stops the running service now and changes no files, so an enabled service returns at boot. `disable` removes the boot symlinks, so it will not start automatically, but it does not stop a running instance, and it can still be started manually or by a dependency, socket or timer. `mask` links the unit to `/dev/null`, blocking every kind of start including manual ones, and it is the strongest of the three. Add `--now` to `disable` or `mask` to stop the running service too, and use `unmask` to undo a mask.

**Next:** `interview-prep.md` and `cheatsheet.md`, then Lesson 6.3 (timers, cron and journald).
