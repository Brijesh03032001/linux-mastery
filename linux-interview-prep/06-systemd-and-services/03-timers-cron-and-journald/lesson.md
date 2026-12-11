# Lesson 6.3: Services, Timers, Cron and Logs (journald)

> **Syllabus topic 10 (services and scheduled tasks).** Daemons versus services. systemd service units. Start, stop, restart, enable, disable, `enable --now`. Active versus enabled. `daemon-reload` versus restarting an application. `systemctl status` and `journalctl`. Service environments, users, working directories and permissions. `After`, `Wants` and `Requires`. One-shot services, systemd timers and `Persistent=true`. Cron syntax and how it differs from an interactive shell's environment.
> **Priority:** Medium. **Reading time:** 30 minutes.
> Builds on Lessons 6.1 and 6.2, which cover units, `systemctl`, `enable` and the dependency directives. This lesson adds scheduling and logging.

## What you will be able to do after this lesson

- Distinguish a daemon from a service.
- Write and explain a cron entry, and say why cron jobs "work in my terminal but not in cron".
- Write a systemd timer and its service, and explain `Persistent=true` and `Type=oneshot`.
- Compare cron and timers.
- Read logs with `journalctl`, and know how journald relates to `/var/log`.

---

## 1. Start with an alarm clock and a diary

A **scheduler** is an alarm clock: "at 02:00 every night, run the backup". A **log** is the diary: what happened, when, and whether it worked. Reliable systems need both: jobs that run without you, and a record you can check when they do not.

---

## 2. Daemons and services

| Term | Meaning |
|---|---|
| **Daemon** | A **background process** with no controlling terminal (often named with a trailing `d`: `sshd`, `crond`). A concept about *how the process runs* |
| **Service** | A daemon (or job) **managed by the init system**: started at boot, supervised, restarted, with logs. In systemd, a `.service` unit |

Every service is usually a daemon, but a daemon you launch by hand is not a managed service. systemd adds supervision, logging and dependencies.

### Service details that cause trouble

| Setting | Why it matters |
|---|---|
| `User=`, `Group=` | A service runs as **that account**, not as you. File and port permissions are checked against **it** |
| `WorkingDirectory=` | Relative paths in the service resolve from here |
| `Environment=`, `EnvironmentFile=` | The service does **not** read your shell's `~/.bashrc` (Lesson 3.2) |
| `ExecStart=` | Needs an **absolute path** to the program |
| `Restart=on-failure` | Supervision policy |
| `Type=` | `simple`, `forking`, `oneshot`, `notify` |
| `After=`, `Wants=`, `Requires=` | Ordering and dependencies (Lesson 6.1) |

**Common cause of "works by hand, fails as a service":** a different user, a different environment, a different working directory, or a different `PATH`. Read `journalctl -u service` for the real error.

**Remember:** editing a unit requires `systemctl daemon-reload` to reread it, and then a **restart** of the service for it to take effect. `daemon-reload` does not restart anything.

---

## 3. Cron

**cron** is the traditional scheduler. A **crontab** holds one job per line:

```
# m   h   dom  mon  dow   command
  30  2   *    *    *     /usr/local/bin/backup.sh
```

| Field | Range |
|---|---|
| minute | 0 to 59 |
| hour | 0 to 23 |
| day of month | 1 to 31 |
| month | 1 to 12 |
| day of week | 0 to 7 (0 and 7 are Sunday) |

Operators: `*` any, `,` list (`1,15`), `-` range (`1-5`), `/` step (`*/10` every 10). Shortcuts: `@reboot`, `@daily`, `@hourly`.

| Example | Meaning |
|---|---|
| `*/5 * * * *` | Every 5 minutes |
| `0 9 * * 1-5` | 09:00 Monday to Friday |
| `30 2 1 * *` | 02:30 on the 1st of each month |
| `@reboot` | At boot |

- Edit with `crontab -e`, list with `crontab -l`. System-wide: `/etc/crontab`, `/etc/cron.d/` (these have an extra **user** field), and `/etc/cron.daily/` and friends.
- **Output** is mailed to the user if a mail system exists, otherwise lost, so redirect it: `... >> /var/log/backup.log 2>&1`.

### Why cron jobs "work in my terminal but not in cron"

A cron job runs in a **minimal environment**, not an interactive shell:
- **No `.bashrc` or `.profile`** is read.
- **`PATH` is tiny** (often `/usr/bin:/bin`), so use **absolute paths** or set `PATH` in the crontab.
- **`SHELL` is `/bin/sh`** by default, not Bash.
- The **working directory** is the user's home.
- **No terminal**: nothing interactive, no `$DISPLAY`.
- **`%`** has a special meaning in cron lines (newline) and must be escaped.
- Cron may **run the job as a different user** than you tested with.

(This is the Lesson 3.2 rule again: non-interactive programs never ran your startup files.)

---

## 4. systemd timers

A **timer unit** (`name.timer`) activates a **service unit** (`name.service`) on a schedule or event.

`/etc/systemd/system/backup.service`:
```ini
[Unit]
Description=Nightly backup

[Service]
Type=oneshot
ExecStart=/usr/local/bin/backup.sh
User=backup
```

`/etc/systemd/system/backup.timer`:
```ini
[Unit]
Description=Run backup nightly

[Timer]
OnCalendar=*-*-* 02:30:00
Persistent=true
RandomizedDelaySec=300

[Install]
WantedBy=timers.target
```

Then: `sudo systemctl daemon-reload && sudo systemctl enable --now backup.timer`. Note you **enable the timer**, not the service.

![A timer triggers a one-shot service](diagrams/timer-and-service.png)

| Setting | Meaning |
|---|---|
| `OnCalendar=` | Calendar schedule: `daily`, `Mon..Fri 09:00`, `*-*-* 02:30:00` |
| `OnBootSec=`, `OnUnitActiveSec=` | **Monotonic**: a time after boot, or after the unit last ran |
| **`Persistent=true`** | If the machine was **off** (or asleep) at the scheduled time, **run the missed job when it next starts**. The last-run time is stored on disk |
| `RandomizedDelaySec=` | Spread start times to avoid all machines hitting a server at once |
| `AccuracySec=` | Allowed slack (default 1 minute), to batch wake-ups |

### `Type=oneshot`

A **one-shot service** runs a task and **exits**, instead of staying alive. systemd treats it as "active" until the command finishes. It is the right type for scheduled jobs. (`RemainAfterExit=yes` keeps it marked active afterwards.)

### Checking timers

`systemctl list-timers` shows **next and last run times** and what each triggers. `systemctl status backup.timer` and `journalctl -u backup.service` show results. Test the calendar expression with `systemd-analyze calendar "Mon..Fri 09:00"`.

---

## 5. Cron vs systemd timers

| | cron | systemd timer |
|---|---|---|
| Missed runs while off | **Skipped** (unless anacron) | **Caught up** with `Persistent=true` |
| Logging | Mail or manual redirection | **journald**, per unit, with status |
| Environment | Minimal and ad hoc | Defined in the unit: user, directory, environment, limits |
| Dependencies | None | `After=`, `Requires=`, resource limits via cgroups |
| Visibility | `crontab -l` only | `systemctl list-timers`, `status`, last result |
| Schedule styles | Calendar only | Calendar **and** relative to boot or last run |
| Randomised delay | No | Yes |
| Simplicity | **One line** | Two unit files |

Cron remains common because it is simple and universal. Timers are better when you want logging, dependency handling and catch-up.

---

## 6. Logs: journald and `/var/log`

**systemd-journald** collects logs from services (stdout and stderr), the kernel and syslog, into a **structured, indexed binary journal**. Many Ubuntu systems also run **rsyslog**, which writes plain-text files such as `/var/log/syslog` and `/var/log/auth.log`.

| Command | Shows |
|---|---|
| `journalctl -u nginx` | One unit's logs |
| `journalctl -u nginx -f` | **Follow** live |
| `journalctl -b` / `-b -1` | This boot / the previous boot |
| `journalctl -p err` | Priority error and worse |
| `journalctl --since "1 hour ago"` | Time window |
| `journalctl -k` | Kernel messages |
| `journalctl _PID=1234` | By field |
| `journalctl --disk-usage`, `--vacuum-size=500M` | Check and trim the journal |
| `systemctl status svc` | State and the last few lines |

**Persistence:** with the default `Storage=auto`, the journal is kept **across reboots only if `/var/log/journal` exists**. Otherwise it lives in memory (`/run/log/journal`) and is lost at reboot. Check with `journalctl --list-boots`.

**Rotation:** `logrotate` rotates and compresses classic log files. The journal has its own size limits (`SystemMaxUse=` in `journald.conf`).

---

## 7. Tell it like this (about 60 seconds)

> "A daemon is a background process, and a service is one managed by the init system, which adds supervision, ordering and logging. I schedule jobs with cron or systemd timers. A cron line has five time fields, minute, hour, day of month, month and weekday, then the command. The common cron problem is that it runs with a minimal environment, with no shell startup files and a tiny `PATH`, so I use absolute paths. A systemd timer pairs a `.timer` with a `.service`, usually `Type=oneshot`, and with `Persistent=true` it catches up on runs missed while the machine was off. You enable the timer, not the service. Logs go to the journal, so I read them with `journalctl -u name`."

---

## 8. Self-test

<details><summary>1. Daemon vs service?</summary>A daemon is a background process. A service is one managed by the init system.</details>
<details><summary>2. What does <code>*/15 9-17 * * 1-5</code> mean?</summary>Every 15 minutes between 09:00 and 17:59, Monday to Friday.</details>
<details><summary>3. Why does a script work in my terminal but not in cron?</summary>Cron has a minimal environment: no startup files, a short `PATH`, a different shell and directory. Use absolute paths and set variables.</details>
<details><summary>4. What does <code>Persistent=true</code> do?</summary>Runs a missed scheduled job when the system next starts.</details>
<details><summary>5. What is <code>Type=oneshot</code>?</summary>A service that runs a task and exits, suitable for scheduled jobs.</details>
<details><summary>6. Which do you enable for a timer?</summary>The `.timer`, not the `.service`.</details>
<details><summary>7. How do you see a unit's logs live?</summary>`journalctl -u name -f`.</details>
<details><summary>8. How do you check the schedule of timers?</summary>`systemctl list-timers`.</details>

## 9. Summary

A service is a managed daemon, running with its own user, directory and environment, not yours. Cron runs one-line jobs in a minimal environment, so use absolute paths. systemd timers pair a `.timer` with a `.service` (usually `Type=oneshot`), enable the timer, support calendar and relative schedules, log to the journal and can catch up with `Persistent=true`. `journalctl -u name -f -b -p` reads logs, and the journal persists only if `/var/log/journal` exists.
