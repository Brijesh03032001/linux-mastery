# Lesson 6.1: systemd

> **Interview question (Q8):** "What is systemd, and how do you interact with it?"
> **Priority:** High. **Reading time:** about 35 minutes.
> **Builds on:** Lesson 1.1 (kernel, user space), Lesson 3.1 (processes).
> **Leads into:** Q9 (`stop` vs `disable` vs `mask`), which is the likely next question.

## What you will be able to do after this lesson

- Define systemd and say where it sits in the boot sequence.
- Explain units, targets and dependencies, and read a simple unit file.
- Name the commands you use to talk to it, and what each does.
- Explain what it replaced and why it exists.
- Set up the hook that leads into Q9.

---

## 1. Start with a restaurant manager

When a restaurant opens, many things have to happen in the right order: lights on, ovens heated, fridge checked, cashiers at the till, doors unlocked. If the oven needs gas and the gas needs the main valve open, you cannot start in random order. Some things can happen **in parallel** (lights and fridge check). Others need a **dependency** (oven after gas).

During the day, the manager also **watches** everything. If the dishwasher breaks, the manager restarts it or calls for help. At closing time, the manager shuts everything down in the right order.

**systemd is the manager of a Linux machine.** It is the first program the kernel starts, and its job is to:
- bring up the system at boot in the right order, as much in parallel as possible,
- start, stop and supervise services while the system runs,
- and shut everything down cleanly.

---

## 2. What systemd is

> systemd is the init system and service manager for most modern Linux distributions, including Ubuntu. It runs as **PID 1**, the first user-space process, started by the kernel at the end of boot. It starts and supervises services, tracks them with control groups, and provides a set of tools for logging, timers, login sessions and more.

Where it sits in the boot sequence:

![Boot chain from firmware to services](diagrams/boot-chain.png)

1. **Firmware** (UEFI or BIOS) starts the **bootloader** (GRUB).
2. The bootloader loads the **kernel** and an **initramfs**, a small temporary root filesystem used for early setup.
3. The kernel starts the first user-space program: **systemd, PID 1**.
4. systemd reads its configuration, works out the order, and starts everything needed to reach the **default target** (for example `multi-user.target` for a server, `graphical.target` for a desktop).

Everything else on the machine descends from PID 1. If PID 1 dies, the kernel panics.

### What it replaced

Before systemd, most Linux systems used **SysV init**: a sequence of shell scripts in `/etc/init.d`, run one after another by "runlevel". It was slow (mostly serial), and the scripts had to implement daemonising and restart logic themselves. Ubuntu used Upstart for a time and then adopted systemd (from Ubuntu 15.04). Today systemd is the default on Debian, Ubuntu, Fedora, RHEL, SUSE and Arch.

### What it does beyond starting services

| Capability | What it means |
|---|---|
| **Parallel startup** | Units without dependencies on each other start at the same time, so boot is faster |
| **Dependency handling** | You state what a service needs and what must come before it |
| **Supervision** | `Restart=on-failure` brings a crashed service back |
| **cgroup tracking** | Each service gets its own control group, so systemd knows every process it started and can stop them all (and limit CPU or memory) |
| **On-demand activation** | Start a service only when something connects to its socket, or at a time (timers), or when a path changes |
| **Logging** | `systemd-journald` collects the output of every service |
| **Other jobs** | Timers, mounts, login sessions, hostname, time zone, network name resolution |

---

## 3. Units: the building blocks

Everything systemd manages is a **unit**, described by a small text file.

| Unit type | Suffix | Manages |
|---|---|---|
| Service | `.service` | A daemon or one-off job (`ssh.service`) |
| Socket | `.socket` | A listening socket that can start a service on demand |
| Timer | `.timer` | A schedule, a modern alternative to cron |
| Target | `.target` | A group of units, a named system state (replaces runlevels) |
| Mount | `.mount` | A filesystem mount point |
| Path | `.path` | Watches a file or directory and triggers a unit |
| Slice, Scope | `.slice`, `.scope` | Groups in the cgroup tree for resource control |
| Device, Swap | `.device`, `.swap` | Kernel devices, swap areas |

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

| Section | Purpose |
|---|---|
| `[Unit]` | Description and relationships: what it depends on and its ordering |
| `[Service]` | How to run it: command, user, working directory, environment, restart policy |
| `[Install]` | What `systemctl enable` does: `WantedBy=multi-user.target` means "start me when the system reaches that target" |

Common `Type=` values for services: `simple` (the default; the started process is the service), `forking` (old-style daemons that fork into the background), `oneshot` (runs a task and exits), `notify` (the service tells systemd when it is ready).

### Dependencies versus ordering (a common confusion)

| Directive | Meaning |
|---|---|
| `Wants=B` | I would like B started too, but I can run without it (weak dependency) |
| `Requires=B` | I need B. If B fails to start, so do I (strong dependency) |
| `After=B` | Start me **after** B (ordering only) |
| `Before=B` | Start me **before** B |

`Wants` and `After` are **independent**. Writing only `Wants=B` starts B at the same time as you, not before. If order matters you need both.

### Where unit files live

| Directory | Contents | Priority |
|---|---|---|
| `/etc/systemd/system` | Admin-created units and overrides | **Highest** |
| `/run/systemd/system` | Runtime units (lost at reboot) | Middle |
| `/usr/lib/systemd/system` (also `/lib/systemd/system` on Ubuntu) | Units installed by packages | Lowest |

Never edit files under `/usr/lib/systemd/system`; a package update would overwrite them. Use `systemctl edit myunit` to create a **drop-in override** under `/etc/systemd/system/myunit.service.d/`.

### Targets

A target is a milestone made of units, replacing the old runlevels.

| Target | Roughly |
|---|---|
| `multi-user.target` | Full multi-user text-mode system (typical server) |
| `graphical.target` | Multi-user plus a graphical login |
| `rescue.target` | Single-user rescue shell |
| `emergency.target` | Bare minimum shell |
| `default.target` | A link to whichever of the above is the boot default |

`systemctl get-default` shows the default. `systemctl set-default multi-user.target` changes it.

---

## 4. How you interact with it

![Tools you use to talk to systemd](diagrams/tools-map.png)

You do not run systemd. You talk to it through a command-line tool, which sends it requests.

### `systemctl`: control units

| Command | What it does |
|---|---|
| `systemctl status nginx` | State, recent log lines, PID, memory |
| `systemctl start nginx` | Start now |
| `systemctl stop nginx` | Stop now |
| `systemctl restart nginx` | Stop then start |
| `systemctl reload nginx` | Ask the service to reread its config without stopping, if it supports it |
| `systemctl enable nginx` | Start automatically at boot (creates symlinks) |
| `systemctl disable nginx` | Do not start automatically at boot |
| `systemctl enable --now nginx` | Enable and start in one step |
| `systemctl mask nginx` | Block it entirely (Lesson 6.2) |
| `systemctl is-active nginx`, `is-enabled nginx` | Short answers for scripts |
| `systemctl list-units --type=service` | What is loaded and running |
| `systemctl list-unit-files` | All installed units and their enablement |
| `systemctl --failed` | Units that failed |
| `systemctl cat nginx` | Show the unit file in effect, including overrides |
| `systemctl edit nginx` | Create a drop-in override |
| `systemctl daemon-reload` | Reread unit files after you changed them |

**`daemon-reload` is not a restart.** It tells systemd to reload its own configuration. A running service keeps running with its old settings until you restart it.

**Active versus enabled** are separate questions. *Active* is "is it running right now?". *Enabled* is "will it start at boot?". A service can be either, neither or both.

### `journalctl`: read the logs

| Command | Shows |
|---|---|
| `journalctl -u nginx` | Logs for one unit |
| `journalctl -u nginx -f` | Follow live (like `tail -f`) |
| `journalctl -b` | This boot only. `-b -1` is the previous boot |
| `journalctl -p err` | Only errors and worse |
| `journalctl --since "1 hour ago"` | Time window |
| `journalctl -k` | Kernel messages |

### Other tools

| Tool | Use |
|---|---|
| `systemd-analyze` | `blame` lists slow units, `critical-chain` shows what delayed boot |
| `hostnamectl`, `timedatectl` | Hostname and time settings |
| `loginctl` | Login sessions |
| `resolvectl`, `networkctl` | Name resolution and network state |
| `systemctl --user` | Manage a user's own services, not the system's |

---

## 5. A service's life, end to end

You install a web server package. What happens?

1. The package puts `nginx.service` in `/usr/lib/systemd/system`.
2. On Debian and Ubuntu, the package scripts usually enable and start it (depending on the package and environment).
3. `systemctl enable` has created a symlink in `/etc/systemd/system/multi-user.target.wants/`, which is how "start at boot" is stored.
4. At boot, systemd reaches `multi-user.target`, follows the symlinks, and starts nginx after its `After=` dependencies.
5. It places nginx in its own cgroup, and watches it. If nginx crashes and `Restart=on-failure` is set, systemd starts it again.
6. Output goes to the journal. You read it with `journalctl -u nginx`.
7. `systemctl stop nginx` sends the service a `SIGTERM`, waits (default 90 seconds), then sends `SIGKILL` if needed, and kills any remaining processes in the cgroup.

---

## 6. Containers, WSL and systemd

- **Containers** usually do not run systemd. They normally run one application as PID 1. (Lesson 8.1.)
- **WSL** can run systemd as PID 1 if you set `systemd=true` under `[boot]` in `/etc/wsl.conf` and restart WSL. (Lesson 8.5.)

---

## 7. Criticisms (a fair interviewer may ask)

systemd is sometimes criticised: it is large and does many jobs, it breaks the traditional "one tool, one job" Unix style, logs are in a binary journal, and it ties many distributions to one project. Supporters answer that unified service management, dependency handling and supervision solve real problems. A balanced answer: "It has trade-offs, but its parallel startup, supervision and consistent interface are why nearly every major distribution adopted it."

---

## 8. Common misconceptions

| What people say | What is true |
|---|---|
| "systemd is just a service starter." | It is also a supervisor, cgroup manager, logger, timer scheduler and more. |
| "`daemon-reload` restarts the service." | It rereads unit files. It does not restart anything. |
| "Enabled means running." | Enabled means starts at boot. Active means running now. |
| "`Wants` guarantees order." | Only `After`/`Before` set order. |
| "I should edit `/usr/lib/systemd/system/x.service`." | Use `systemctl edit` to create an override under `/etc`. |
| "systemd is a daemon I launch." | It is PID 1, started by the kernel. |
| "`service x start` and `systemctl start x` differ." | On systemd systems, `service` is a thin wrapper that calls systemctl. |

---

## 9. Tell it like this

**Step 1. Define and place it (20 seconds).**
> "systemd is the init system and service manager on modern Linux, including Ubuntu. It's PID 1, the first user-space process the kernel starts. It brings the system up in the right order, in parallel where possible, and then starts, stops and supervises services while the machine runs."

**Step 2. The core concepts (25 seconds).**
> "Everything it manages is a **unit**, described by a small text file. Services are `.service` units, and there are also timers, sockets, mounts and **targets**, which group units into system states, replacing the old runlevels. A unit file says what to run, what it depends on, and what should start it."

**Step 3. How I interact with it (25 seconds).**
> "Mainly through `systemctl`: `status`, `start`, `stop`, `restart`, `enable` and `disable` to control services and boot behaviour. For logs I use `journalctl`, for example `journalctl -u nginx -f`. After editing a unit file I run `systemctl daemon-reload`. For boot problems there's `systemd-analyze`."

**Step 4. The hook for Q9 (10 seconds).**
> "One thing worth knowing is that *active* and *enabled* are separate things. A service can be running but not enabled at boot, or the other way round. And there's also `mask`, which is stronger than `disable`."

*Why it works:* it plants Q9 so the next question is one you have prepared.

Total: about 80 seconds.

---

## 10. Self-test

<details>
<summary>1. What is systemd and what is its PID?</summary>

The init system and service manager. It is PID 1, the first user-space process, started by the kernel.
</details>

<details>
<summary>2. What is a unit? Name four types.</summary>

A configuration file describing something systemd manages. Service, socket, timer, target, mount, path are types.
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

`systemctl status name` for state and recent lines, then `journalctl -u name` (add `-b` for this boot).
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

`/etc/systemd/system`, which has the highest priority. `/usr/lib/systemd/system` belongs to packages and changes would be overwritten on update. Use `systemctl edit` for overrides.
</details>

---

## 11. One-paragraph summary

systemd is PID 1 on modern Linux. It brings the system up in parallel, following dependencies declared in unit files, and then supervises services using cgroups, restarting them if needed, collecting their logs in the journal and scheduling jobs with timers. You interact with it through `systemctl` (start, stop, restart, status, enable, disable, mask, daemon-reload), `journalctl` for logs and `systemd-analyze` for boot analysis. Unit files live in `/etc/systemd/system` (yours) and `/usr/lib/systemd/system` (the packages').

**Next:** `interview-prep.md` and `cheatsheet.md`, then Lesson 6.2 (`stop` vs `disable` vs `mask`).
