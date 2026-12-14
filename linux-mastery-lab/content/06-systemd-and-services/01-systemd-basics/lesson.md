# Lesson 6.1: systemd

> **Interview question (Q8):** "What is systemd, and how do you interact with it?"
> **Priority:** High. **Reading time:** about 40 minutes.
> **Builds on:** Lesson 1.1 (kernel, user space), Lesson 1.2 (boot), Lesson 3.1 (processes).
> **Leads into:** Q9 (`stop` vs `disable` vs `mask`), which is the likely next question.

## What you will be able to do after this lesson

- Define systemd and say where it sits in the boot sequence.
- Explain units, targets and dependencies, and read a simple unit file.
- Name the commands you use to talk to it, and what each does.
- Read the output of `systemctl status`.
- Explain what it replaced and why it exists.
- Set up the hook that leads into Q9.

---

## 1. The problem: a machine full of programs that must be looked after

A Linux server runs dozens of background programs: the SSH server, the logger, the scheduler, the web server, the database. Each must be started at boot, in a sensible order. Some will crash and need restarting. All of them produce messages someone may need to read. At shutdown, all must be stopped cleanly.

Some words first:

- A **process** is a running program. The kernel gives each one a number, its **PID** (process ID).
- A **daemon** is a process that runs in the background, with no terminal, waiting to do its job (the name often ends in `d`, as in `sshd`).
- A **service** is a daemon, or a job, that the system starts and looks after for you.

Somebody has to do the looking after. On Ubuntu, and nearly every modern distribution, that somebody is **systemd**.

### A restaurant manager

When a restaurant opens, many things must happen in the right order: lights on, ovens heated, fridge checked, cashiers at the till, doors unlocked. If the oven needs gas and the gas needs the main valve open, you cannot start in random order. Some things can happen **in parallel** (lights and fridge check). Others have a **dependency** (oven after gas).

During the day, the manager also **watches** everything. If the dishwasher breaks, the manager restarts it or calls for help. At closing time, the manager shuts everything down in the right order.

**systemd is the manager of a Linux machine.** It is the first program the kernel starts, and its job is to:

- bring up the system at boot in the right order, as much in parallel as possible,
- start, stop and supervise services while the system runs,
- and shut everything down cleanly.

Where the picture breaks: a manager can improvise, but systemd does only what it is told. Every order and every dependency comes from small text files that someone wrote (section 3).

> **Key idea** systemd is PID 1: the first process, which starts every service in dependency order, keeps them running, collects their logs, and stops them at shutdown.

---

## 2. What systemd is

> systemd is the **init system** (the first program started by the kernel, responsible for starting everything else) and **service manager** for most modern Linux distributions, including Ubuntu. It runs as **PID 1**. It starts and supervises services, tracks them with control groups, and provides a set of tools for logging, timers, login sessions and more.

Where it sits in the boot sequence:

![Boot chain from firmware to services](diagrams/boot-chain.png)

1. **Firmware** (UEFI or BIOS) starts the **bootloader** (GRUB).
2. The bootloader loads the **kernel** and an **initramfs**, a small temporary root filesystem used for early setup.
3. The kernel starts the first user-space program: **systemd, PID 1**.
4. systemd reads its configuration, works out the order, and starts everything needed to reach the **default target** (for example `multi-user.target` for a server, `graphical.target` for a desktop).

Every other process on the machine descends from PID 1. If PID 1 dies, the kernel panics, because nothing would be left to manage the system.

> **Try it** In the [playground](/playground), run [`ps`](/commands/ps) `-ef | head -3`. The line with PID `1` shows `/sbin/init`, which on Ubuntu is a link to systemd. Then run `systemctl get-default` to see which target this machine boots into.

### What it replaced

Before systemd, most Linux systems used **SysV init**: a sequence of shell scripts in `/etc/init.d`, run one after another by "runlevel" (a numbered system state). It was slow, because it was mostly serial, and every script had to implement its own backgrounding and restart logic. Ubuntu used its own replacement, Upstart, for a time, then adopted systemd in Ubuntu 15.04. Today systemd is the default on Debian, Ubuntu, Fedora, RHEL, SUSE and Arch.

### What it does beyond starting services

| Capability               | What it means                                                                                                                                                                                                                                  |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Parallel startup**     | Units that do not depend on each other start at the same time, so boot is faster                                                                                                                                                               |
| **Dependency handling**  | You state what a service needs and what must come before it                                                                                                                                                                                    |
| **Supervision**          | `Restart=on-failure` brings a crashed service back                                                                                                                                                                                             |
| **cgroup tracking**      | A **control group (cgroup)** is a kernel feature that groups processes so they can be tracked and limited together. Each service gets its own, so systemd knows every process it started, can stop them all, and can limit their CPU or memory |
| **On-demand activation** | Start a service only when something connects to its socket, at a set time (timers), or when a file path changes                                                                                                                                |
| **Logging**              | `systemd-journald` collects the output of every service                                                                                                                                                                                        |
| **Other jobs**           | Timers, mounts, login sessions, hostname, time zone, network name resolution                                                                                                                                                                   |

---

## 3. Units: the building blocks

Everything systemd manages is a **unit**, described by a small text file called a **unit file**. The part after the dot says what kind of unit it is.

| Unit type    | Suffix             | Manages                                                                |
| ------------ | ------------------ | ---------------------------------------------------------------------- |
| Service      | `.service`         | A daemon or one-off job (`ssh.service`)                                |
| Socket       | `.socket`          | A listening network or local socket that can start a service on demand |
| Timer        | `.timer`           | A schedule, a modern alternative to cron (Lesson 6.3)                  |
| Target       | `.target`          | A group of units, a named system state (replaces runlevels)            |
| Mount        | `.mount`           | A filesystem mount point                                               |
| Path         | `.path`            | Watches a file or directory and triggers a unit                        |
| Slice, Scope | `.slice`, `.scope` | Groups in the cgroup tree, for resource control                        |
| Device, Swap | `.device`, `.swap` | Kernel devices, swap areas                                             |

When you type a name without a suffix, such as `systemctl status cron`, systemctl assumes `.service`.

### A real unit file

```ini
[Unit]
Description=My web app
After=network-online.target
Wants=network-online.target

[Service]
ExecStart=/usr/local/bin/mywebapp --port 8080
User=webapp
WorkingDirectory=/srv/mywebapp
Environment=LOG_LEVEL=info
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

Read it line by line:

1. `Description=` is the human-readable name shown in `status` and in logs.
2. `Wants=network-online.target` asks systemd to also start the "network is up" milestone. `After=` says to start this app only once that milestone is reached.
3. `ExecStart=` is the command to run, with an **absolute path**.
4. `User=`, `WorkingDirectory=` and `Environment=` describe the conditions it runs under: as the `webapp` account, from `/srv/mywebapp`, with one environment variable set.
5. `Restart=on-failure` restarts it if it crashes or exits with an error.
6. `WantedBy=multi-user.target` is read only by `systemctl enable`: it means "when enabled, start me whenever the system reaches multi-user mode".

| Section     | Purpose                                                                                                         |
| ----------- | --------------------------------------------------------------------------------------------------------------- |
| `[Unit]`    | Description and relationships: what it depends on, and its ordering                                             |
| `[Service]` | How to run it: command, user, working directory, environment, restart policy                                    |
| `[Install]` | What `systemctl enable` does: `WantedBy=multi-user.target` means "start me when the system reaches that target" |

Common `Type=` values for services: `simple` (the default; the started process _is_ the service), `forking` (old-style daemons that fork into the background), `oneshot` (runs a task and exits), `notify` (the service tells systemd when it is ready).

> **Try it** In the [playground](/playground), run `systemctl cat ssh`. The first line is a comment naming the file the unit came from. Find `ExecStart=`, `Restart=` and `WantedBy=`.

### Dependencies versus ordering (a common confusion)

Two separate questions hide here: _does B get started too?_ and _in what order?_

| Directive    | Meaning                                                                                                                           |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| `Wants=B`    | Start B too. If B fails, I run anyway (weak dependency)                                                                           |
| `Requires=B` | I need B. If B is stopped, I am stopped too. If B fails to start and I am ordered `After=B`, I am not started (strong dependency) |
| `After=B`    | If both are being started, start me **after** B is up (ordering only)                                                             |
| `Before=B`   | If both are being started, start me **before** B                                                                                  |

`Wants` and `After` are **independent**. Writing only `Wants=B` starts B at the **same time** as you, not before. If order matters, you need both.

> **Common mistake** Writing `Wants=postgresql.service` without `After=postgresql.service`. At boot both start together, your app tries the database before it is ready, and fails with "connection refused". Started by hand later, it works, which makes the bug confusing. Add the `After=` line.

### Where unit files live

| Directory                                                                                     | Contents                          | Priority    |
| --------------------------------------------------------------------------------------------- | --------------------------------- | ----------- |
| `/etc/systemd/system`                                                                         | Admin-created units and overrides | **Highest** |
| `/run/systemd/system`                                                                         | Runtime units (lost at reboot)    | Middle      |
| `/usr/lib/systemd/system` (on Ubuntu 22.04 the same files appear under `/lib/systemd/system`) | Units installed by packages       | Lowest      |

If the same unit name exists in two places, the higher-priority directory wins.

Never edit files under `/usr/lib/systemd/system`. A package update would overwrite your change. Instead run `sudo systemctl edit myunit`. It opens an editor on a **drop-in file**, `/etc/systemd/system/myunit.service.d/override.conf`, whose settings are layered on top of the original. For example:

```ini
[Service]
Environment=LOG_LEVEL=debug
```

> **Common mistake** Overriding `ExecStart=` in a drop-in by writing only the new command. For a normal service, systemd then sees **two** commands and refuses to start the unit. First clear the old value with an empty `ExecStart=` line, then give the new one on the next line.

### Targets

A target is a milestone made of units, replacing the old runlevels.

| Target              | Roughly                                              |
| ------------------- | ---------------------------------------------------- |
| `multi-user.target` | Full multi-user text-mode system (typical server)    |
| `graphical.target`  | Multi-user plus a graphical login                    |
| `rescue.target`     | Single-user rescue shell                             |
| `emergency.target`  | Bare minimum shell                                   |
| `default.target`    | A link to whichever of the above is the boot default |

`systemctl get-default` shows the default. `sudo systemctl set-default multi-user.target` changes it.

---

## 4. How you interact with it

![Tools you use to talk to systemd](diagrams/tools-map.png)

You do not run systemd yourself. It is already running as PID 1. You talk to it through command-line tools, which send it requests.

```mermaid title="What happens when you type sudo systemctl start nginx"
sequenceDiagram
  participant Y as You
  participant C as systemctl
  participant S as systemd (PID 1)
  participant N as nginx
  participant J as journald
  Y->>C: sudo systemctl start nginx
  C->>S: request: start nginx.service
  S->>S: start dependencies first, create a cgroup
  S->>N: run ExecStart in that cgroup
  N->>J: output and log messages
  S-->>C: job done, or failed
  C-->>Y: back to the prompt (silent on success)
```

1. `systemctl` sends the request to systemd over **D-Bus**, the system's message bus.
2. systemd starts anything the unit needs, in order.
3. It creates a cgroup for the service and runs `ExecStart=` inside it.
4. Everything the service prints goes to the journal.
5. `systemctl` waits for the result. Success prints nothing. Failure prints a short error telling you to look at `systemctl status` and `journalctl`.

### `systemctl`: control units

| Command                                         | What it does                                                             |
| ----------------------------------------------- | ------------------------------------------------------------------------ |
| `systemctl status nginx`                        | State, recent log lines, PID, memory                                     |
| `sudo systemctl start nginx`                    | Start now                                                                |
| `sudo systemctl stop nginx`                     | Stop now                                                                 |
| `sudo systemctl restart nginx`                  | Stop then start                                                          |
| `sudo systemctl reload nginx`                   | Ask the service to reread its config without stopping, if it supports it |
| `sudo systemctl enable nginx`                   | Start automatically at boot (creates symlinks)                           |
| `sudo systemctl disable nginx`                  | Do not start automatically at boot                                       |
| `sudo systemctl enable --now nginx`             | Enable and start in one step                                             |
| `sudo systemctl mask nginx`                     | Block it entirely (Lesson 6.2)                                           |
| `systemctl is-active nginx`, `is-enabled nginx` | One-word answers for scripts                                             |
| `systemctl list-units --type=service`           | What is loaded and running                                               |
| `systemctl list-unit-files`                     | All installed units and their enablement                                 |
| `systemctl --failed`                            | Units that failed                                                        |
| `systemctl cat nginx`                           | Show the unit file in effect, including overrides                        |
| `sudo systemctl edit nginx`                     | Create a drop-in override                                                |
| `sudo systemctl daemon-reload`                  | Reread unit files after you changed them                                 |

All of these are [`systemctl`](/commands/systemctl). Reading state needs no privileges. Changing state needs [`sudo`](/commands/sudo).

**`daemon-reload` is not a restart.** It tells systemd to reload its own copy of the unit files. A running service keeps running with its old settings until you restart it.

**Active versus enabled** are separate questions. _Active_ is "is it running right now?". _Enabled_ is "will it start at boot?". A service can be either, neither or both.

> **Key idea** _Active_ is about now. _Enabled_ is about the next boot. Q9 is built on this difference.

### Reading `systemctl status`

The first three lines answer most questions. On Ubuntu 22.04:

```text
● cron.service - Regular background program processing daemon
     Loaded: loaded (/lib/systemd/system/cron.service; enabled; vendor preset: enabled)
     Active: active (running) since Mon 2024-03-04 09:12:31 UTC; 2h 5min ago
```

(Only the top of the output is shown. Dates differ. Ubuntu 24.04 writes `preset:` instead of `vendor preset:`, and shows the path under `/usr/lib`.)

1. **The dot and the name.** The dot is green when the unit is running, red when it has failed. After the name comes its `Description=`.
2. **`Loaded:`** is about **configuration**. It names the unit file in use, says whether the unit is `enabled` (starts at boot), and gives the **preset**, the distribution's default for it.
3. **`Active:`** is about **now**: `active (running)`, `inactive (dead)` or `failed`, with the time it entered that state.

Below these come the main PID, memory use, the cgroup with every process in it, and the last few log lines.

> **Try it** In the [playground](/playground), run `systemctl status cron`, then `systemctl is-active cron` and `systemctl is-enabled cron`. Compare the one-word answers with the `Active:` and `Loaded:` lines.

### `journalctl`: read the logs

| Command                           | Shows                                        |
| --------------------------------- | -------------------------------------------- |
| `journalctl -u nginx`             | Logs for one unit                            |
| `journalctl -u nginx -f`          | Follow live (like `tail -f`)                 |
| `journalctl -b`                   | This boot only. `-b -1` is the previous boot |
| `journalctl -p err`               | Only errors and worse                        |
| `journalctl --since "1 hour ago"` | Time window                                  |
| `journalctl -k`                   | Kernel messages                              |

See [`journalctl`](/commands/journalctl). On Ubuntu, members of the `adm` group can read the whole system journal. Other users see only their own messages, so use `sudo` if the output looks empty.

> **Try it** In the [playground](/playground), run `sudo journalctl -u ssh`. You will see the line systemd wrote when it started the SSH server at boot.

### Other tools

| Tool                         | Use                                                                |
| ---------------------------- | ------------------------------------------------------------------ |
| `systemd-analyze`            | `blame` lists slow units, `critical-chain` shows what delayed boot |
| `hostnamectl`, `timedatectl` | Hostname and time settings                                         |
| `loginctl`                   | Login sessions                                                     |
| `resolvectl`, `networkctl`   | Name resolution and network state                                  |
| `systemctl --user`           | Manage a user's own services, not the system's                     |

---

## 5. A service's life, end to end

A unit moves through a small set of states. `systemctl status` shows them on its `Active:` line.

```mermaid title="The states of a service"
stateDiagram-v2
  [*] --> inactive
  inactive --> activating: start
  activating --> active: started
  activating --> failed: start failed
  active --> deactivating: stop
  deactivating --> inactive: all processes gone
  active --> activating: crashed, restart policy set
  active --> failed: crashed, no restart
  failed --> activating: manual start
```

With `Restart=on-failure`, a crash sends the service straight back to `activating` (status shows `activating (auto-restart)`). Only when there is no restart policy, or it keeps crashing too often, does it stay `failed`.

Now follow a web server from installation onwards:

1. The package puts `nginx.service` in `/usr/lib/systemd/system`.
2. On Debian and Ubuntu, the package's install scripts usually enable and start it (this depends on the package).
3. Enabling created a symlink in `/etc/systemd/system/multi-user.target.wants/`. That symlink is how "start at boot" is stored.
4. At boot, systemd works towards `multi-user.target`, follows the symlinks, and starts nginx once the units it is ordered `After=` are up.
5. It places nginx in its own cgroup and watches it. If nginx crashes and `Restart=on-failure` is set, systemd starts it again.
6. Output goes to the journal. You read it with `journalctl -u nginx`.
7. `systemctl stop nginx` runs the unit's `ExecStop=` command if it has one. Then systemd sends `SIGTERM` (the polite "please exit" signal, Lesson 3.1) to every process in the cgroup, waits (90 seconds by default), and sends `SIGKILL` to anything still running.

---

## 6. Containers, WSL and systemd

- **Containers** usually do not run systemd. They normally run one application as PID 1 (Lesson 8.1).
- **WSL** can run systemd as PID 1 if you set `systemd=true` under `[boot]` in `/etc/wsl.conf` and restart WSL (Lesson 8.5).

---

## 7. Criticisms (a fair interviewer may ask)

systemd is sometimes criticised: it is large and does many jobs, it breaks the traditional "one tool, one job" Unix style, logs are kept in a binary journal, and it ties many distributions to one project. Supporters answer that unified service management, dependency handling and supervision solve real problems. A balanced answer: "It has trade-offs, but its parallel startup, supervision and consistent interface are why nearly every major distribution adopted it."

---

## 8. Common misconceptions

| What people say                                      | What is true                                                               |
| ---------------------------------------------------- | -------------------------------------------------------------------------- |
| "systemd is just a service starter."                 | It is also a supervisor, cgroup manager, logger, timer scheduler and more. |
| "`daemon-reload` restarts the service."              | It rereads unit files. It does not restart anything.                       |
| "Enabled means running."                             | Enabled means starts at boot. Active means running now.                    |
| "`Wants` guarantees order."                          | Only `After`/`Before` set order.                                           |
| "I should edit `/usr/lib/systemd/system/x.service`." | Use `systemctl edit` to create an override under `/etc`.                   |
| "systemd is a daemon I launch."                      | It is PID 1, started by the kernel.                                        |
| "`service x start` and `systemctl start x` differ."  | On systemd systems, `service` is a thin wrapper that calls `systemctl`.    |

---

## 9. Tell it like this

**Step 1. Define and place it (20 seconds).**

> "systemd is the init system and service manager on modern Linux, including Ubuntu. It's PID 1, the first user-space process the kernel starts. It brings the system up in the right order, in parallel where possible, and then starts, stops and supervises services while the machine runs."

**Step 2. The core concepts (25 seconds).**

> "Everything it manages is a **unit**, described by a small text file. Services are `.service` units, and there are also timers, sockets, mounts and **targets**, which group units into system states, replacing the old runlevels. A unit file says what to run, what it depends on, and what should start it."

**Step 3. How I interact with it (25 seconds).**

> "Mainly through `systemctl`: `status`, `start`, `stop`, `restart`, `enable` and `disable` to control services and boot behaviour. For logs I use `journalctl`, for example `journalctl -u nginx -f`. After editing a unit file I run `systemctl daemon-reload`. For boot problems there's `systemd-analyze`."

**Step 4. The hook for Q9 (10 seconds).**

> "One thing worth knowing is that _active_ and _enabled_ are separate things. A service can be running but not enabled at boot, or the other way round. And there's also `mask`, which is stronger than `disable`."

_Why it works:_ it plants Q9 so the next question is one you have prepared.

Total: about 80 seconds.

---

## 10. Self-test

<details>
<summary>1. What is systemd and what is its PID?</summary>

The init system and service manager. It is PID 1, the first user-space process, started by the kernel.
</details>

<details>
<summary>2. What is a unit? Name four types.</summary>

Something systemd manages, described by a unit file. Types include service, socket, timer, target, mount and path.
</details>

<details>
<summary>3. What is a target?</summary>

A group of units that represents a system state, replacing runlevels. For example `multi-user.target` and `graphical.target`.
</details>

<details>
<summary>4. What is the difference between <code>Wants=</code> and <code>After=</code>?</summary>

`Wants` is a dependency (start B too). `After` is ordering (start me after B). They are independent, and you often need both.
</details>

<details>
<summary>5. How do you see why a service failed?</summary>

`systemctl status name` for the state and the last log lines, then `journalctl -u name` for the full log (add `-b` for this boot).
</details>

<details>
<summary>6. What does <code>daemon-reload</code> do?</summary>

Makes systemd reread unit files. It does not restart services.
</details>

<details>
<summary>7. What is the difference between active and enabled?</summary>

Active: running now. Enabled: configured to start at boot.
</details>

<details>
<summary>8. Where do you put your own unit files, and why not <code>/usr/lib/systemd/system</code>?</summary>

`/etc/systemd/system`, which has the highest priority. `/usr/lib/systemd/system` belongs to packages, and changes there would be overwritten on update. Use `systemctl edit` for overrides.
</details>

<details>
<summary>9. You changed <code>ExecStart=</code> in <code>/etc/systemd/system/myapp.service</code> and ran <code>systemctl restart myapp</code>, but the old command still runs. What did you forget?</summary>

`sudo systemctl daemon-reload`. systemd still holds the old copy of the unit file in memory; restart reuses it. systemctl also prints a warning that the unit file changed on disk. Reload, then restart.
</details>

<details>
<summary>10. <code>systemctl status myapp</code> shows <code>disabled</code> on the <code>Loaded:</code> line and <code>active (running)</code> on the <code>Active:</code> line. Is that a contradiction?</summary>

No. Someone started it by hand, so it runs now, but it is not set to start at boot. After the next reboot it will be inactive unless something else starts it.
</details>

<details>
<summary>11. An app has <code>Wants=postgresql.service</code> and no <code>After=</code>. It fails at boot with "connection refused" but works when restarted later. Why?</summary>

`Wants` pulled the database in, but without ordering both started at the same time, so the app tried the database before it was ready. Add `After=postgresql.service`.
</details>

---

## 11. One-paragraph summary

systemd is PID 1 on modern Linux. It brings the system up in parallel, following dependencies declared in unit files, and then supervises services using cgroups, restarting them if needed, collecting their logs in the journal and scheduling jobs with timers. You interact with it through `systemctl` (start, stop, restart, status, enable, disable, mask, daemon-reload), `journalctl` for logs and `systemd-analyze` for boot analysis. Unit files live in `/etc/systemd/system` (yours) and `/usr/lib/systemd/system` (the packages'). Active (running now) and enabled (starts at boot) are separate questions.

**Next:** `interview-prep.md` and `cheatsheet.md`, then Lesson 6.2 (`stop` vs `disable` vs `mask`).
