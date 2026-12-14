# Lesson 6.3: Services, Timers, Cron and Logs (journald)

> **Syllabus topic 10 (services and scheduled tasks).** Daemons versus services. systemd service units. Start, stop, restart, enable, disable, `enable --now`. Active versus enabled. `daemon-reload` versus restarting an application. `systemctl status` and `journalctl`. Service environments, users, working directories and permissions. `After`, `Wants` and `Requires`. One-shot services, systemd timers and `Persistent=true`. Cron syntax and how it differs from an interactive shell's environment.
> **Priority:** Medium. **Reading time:** about 35 minutes.
> Builds on Lessons 6.1 and 6.2, which cover units, `systemctl`, `enable` and the dependency directives. This lesson adds scheduling and logging.

## What you will be able to do after this lesson

- Distinguish a daemon from a service.
- Write and explain a cron entry, and say why cron jobs "work in my terminal but not in cron".
- Write a systemd timer and its service, and explain `Persistent=true` and `Type=oneshot`.
- Compare cron and timers.
- Read logs with `journalctl`, and know how journald relates to `/var/log`.

---

## 1. The problem: work that happens while you are not there

Take one real job: back up a database every night at 02:30. Three things must be true:

1. It runs **without anyone at the keyboard**.
2. If the machine was **off** at 02:30, the backup should still happen, or at least you should know it did not.
3. Next morning you can **check** whether it worked, and why not if it failed.

The first two need a **scheduler**, an alarm clock: "at 02:30 every night, run the backup". The third needs a **log**, a diary: what happened, when, and whether it worked. Linux offers two schedulers, **cron** and **systemd timers**, and one main diary, the **journal**.

---

## 2. Daemons and services

| Term        | Meaning                                                                                                                                          |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Daemon**  | A **background process** with no controlling terminal (often named with a trailing `d`: `sshd`, `crond`). A concept about _how the process runs_ |
| **Service** | A daemon (or job) **managed by the init system**: started at boot, supervised, restarted, with logs. In systemd, a `.service` unit               |

Most services are daemons, but a daemon you launch by hand is not a managed service. systemd adds supervision, logging and dependencies.

### Service details that cause trouble

A service does **not** run in your login session. It runs in a clean environment that its unit file describes.

| Setting                            | Why it matters                                                                                                                                           |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `User=`, `Group=`                  | A service runs as **that account**, not as you. File and port permissions are checked against **it**                                                     |
| `WorkingDirectory=`                | Relative paths in the service resolve from here (`/` if unset)                                                                                           |
| `Environment=`, `EnvironmentFile=` | The service does **not** read your shell's `~/.bashrc` (Lesson 3.2)                                                                                      |
| `ExecStart=`                       | Give an **absolute path**. Modern systemd accepts a bare program name, but looks for it only in a fixed list of system directories, never in your `PATH` |
| `Restart=on-failure`               | Supervision policy                                                                                                                                       |
| `Type=`                            | `simple`, `forking`, `oneshot`, `notify`                                                                                                                 |
| `After=`, `Wants=`, `Requires=`    | Ordering and dependencies (Lesson 6.1)                                                                                                                   |

> **Common mistake** "It works when I run it, but fails as a service." The program is the same; its surroundings are not. Check, in order: a different **user** (permissions), a different **environment** (variables from your `.bashrc` are missing), a different **working directory** (relative paths break), a different **`PATH`**. Read `journalctl -u service` for the real error instead of guessing.

**Remember:** after editing a unit, run `sudo systemctl daemon-reload` so systemd rereads it, and then **restart** the service for the change to take effect. `daemon-reload` does not restart anything.

---

## 3. Cron

**cron** is the traditional Unix scheduler. A daemon (`cron` on Ubuntu, `crond` on Red Hat) wakes up every minute and runs any job whose time has come. Each user's jobs are kept in a **crontab** ("cron table"), one job per line:

```text
┌───────────── minute        (0 to 59)
│ ┌─────────── hour          (0 to 23)
│ │ ┌───────── day of month  (1 to 31)
│ │ │ ┌─────── month         (1 to 12)
│ │ │ │ ┌───── day of week   (0 to 7, 0 and 7 are Sunday)
│ │ │ │ │
30 2 * * *   /usr/local/bin/backup.sh
```

Read the example: minute 30, hour 2, any day of the month, any month, any day of the week. So: 02:30 every day.

Operators: `*` any, `,` list (`1,15`), `-` range (`1-5`), `/` step (`*/10` means every 10). Shortcuts: `@reboot`, `@daily`, `@hourly`.

| Example       | Meaning                        |
| ------------- | ------------------------------ |
| `*/5 * * * *` | Every 5 minutes                |
| `0 9 * * 1-5` | 09:00 Monday to Friday         |
| `30 2 1 * *`  | 02:30 on the 1st of each month |
| `@reboot`     | Once, when cron starts at boot |

> **Common mistake** Restricting both day fields and expecting "both". `0 0 13 * 5` does **not** mean "Friday the 13th". When both the day of month and the day of week are set, cron runs when **either** matches: every 13th, and every Friday.

### Where crontabs live

- Your own: edit with [`crontab`](/commands/crontab) `-e`, list with `crontab -l`.
- System-wide: `/etc/crontab` and `/etc/cron.d/`. Lines in these have an extra **user** field after the five time fields, saying which account runs the job.
- `/etc/cron.daily/`, `/etc/cron.weekly/` and `/etc/cron.monthly/` hold scripts that run once per period.
- **Output** is mailed to the user if a mail system exists. Otherwise it is lost. So redirect it yourself: `... >> /var/log/backup.log 2>&1` (append normal output to the file, and send errors, stream 2, to the same place).
- On Ubuntu, cron records each job it starts in the system log: `journalctl -u cron` shows a `CMD` line per run.

### Why cron jobs "work in my terminal but not in cron"

A cron job runs in a **minimal environment**, not an interactive shell:

- **No `.bashrc` or `.profile`** is read.
- **`PATH` is tiny** (`/usr/bin:/bin` on Ubuntu), so use **absolute paths** or set `PATH` at the top of the crontab.
- **`SHELL` is `/bin/sh`** by default. On Ubuntu that is `dash`, a small shell, so Bash-only syntax fails.
- The **working directory** is the user's home.
- **No terminal**: nothing interactive, no `$DISPLAY`.
- **`%`** has a special meaning in cron lines (a newline) and must be escaped as `\%`.
- Cron may **run the job as a different user** than the one you tested with.

(This is the Lesson 3.2 rule again: non-interactive programs never ran your startup files.)

**A debugging trick.** Add a temporary job `* * * * * env > /tmp/cron-env.txt`. After a minute, compare that file with the output of [`env`](/commands/env) in your own terminal. The difference is your bug. Remove the job afterwards.

---

## 4. systemd timers

A **timer unit** (`name.timer`) activates a **service unit** (by default the one with the same name, `name.service`) on a schedule or after an event.

> **Key idea** The timer holds the _when_; the service holds the _what_. You enable the timer, and the timer starts the service.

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

Setting it up, step by step:

1. Write both files.
2. `sudo systemctl daemon-reload`, so systemd reads them.
3. `sudo systemctl start backup.service` once, by hand, and check `journalctl -u backup.service`. Test the job before you schedule it.
4. `sudo systemctl enable --now backup.timer`. Note that you **enable the timer**, not the service. The service has no `[Install]` section and needs none: the timer starts it.
5. `systemctl list-timers` to confirm the next run time.

![A timer triggers a one-shot service](diagrams/timer-and-service.png)

| Setting                          | Meaning                                                                                                                                                                                                                |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `OnCalendar=`                    | Calendar schedule: `daily`, `Mon..Fri 09:00`, `*-*-* 02:30:00` (any year, any month, any day, at 02:30:00)                                                                                                             |
| `OnBootSec=`, `OnUnitActiveSec=` | **Monotonic** (measured from an event, not the clock): a time after boot, or after the unit last ran                                                                                                                   |
| **`Persistent=true`**            | For `OnCalendar=` timers: if a scheduled time passed while the timer was not running (typically, the machine was **off**), **run the job once as soon as the timer starts again**. The last-run time is stored on disk |
| `RandomizedDelaySec=`            | Add a random delay, to spread start times so that many machines do not hit a server at once                                                                                                                            |
| `AccuracySec=`                   | Allowed slack (default 1 minute), so systemd can batch wake-ups                                                                                                                                                        |

```mermaid title="What Persistent=true changes at boot"
flowchart TD
  A["Machine boots, timer starts"] --> B{"A scheduled run was missed?"}
  B -->|no| W["Wait for the next OnCalendar time"]
  B -->|yes| C{"Persistent=true?"}
  C -->|yes| R["Run the service now, once"]
  C -->|no| W
  R --> W
```

### `Type=oneshot`

A **one-shot service** runs a task and **exits**, instead of staying alive. It is the right type for scheduled jobs.

- While the command runs, the unit is **`activating`**, and `systemctl start` waits until the command finishes.
- When the command exits successfully, the unit returns to **`inactive`**. If it exits with an error, the unit is **`failed`**.
- `RemainAfterExit=yes` keeps it marked `active (exited)` after a successful run, which is useful for "set something up once at boot" jobs.

### Checking timers

`systemctl list-timers` shows, for each timer, the **next** run, the time **left**, the **last** run, the time **passed**, and which unit it **activates**. `systemctl status backup.timer` and `journalctl -u backup.service` show results. To test a calendar expression, `systemd-analyze calendar "Mon..Fri 09:00"` prints its normalized form, `Mon..Fri *-*-* 09:00:00`, and when it will next fire.

> **Try it** On a real Ubuntu machine, run `systemctl list-timers`. You will find timers the system ships with, such as the ones for `apt` daily updates and `logrotate`. (Timers are not modelled in the playground.)

---

## 5. Cron vs systemd timers

|                       | cron                                 | systemd timer                                             |
| --------------------- | ------------------------------------ | --------------------------------------------------------- |
| Missed runs while off | **Skipped** (unless anacron runs it) | **Caught up** with `Persistent=true`                      |
| Logging               | Mail or manual redirection           | **journald**, per unit, with status                       |
| Environment           | Minimal and ad hoc                   | Defined in the unit: user, directory, environment, limits |
| Dependencies          | None                                 | `After=`, `Requires=`, resource limits via cgroups        |
| Visibility            | `crontab -l` only                    | `systemctl list-timers`, `status`, last result            |
| Schedule styles       | Calendar only                        | Calendar **and** relative to boot or last run             |
| Randomised delay      | Not in Ubuntu's cron                 | Yes                                                       |
| Simplicity            | **One line**                         | Two unit files                                            |

Cron remains common because it is simple and universal. Timers are better when you want logging, dependency handling and catch-up.

---

## 6. Logs: journald and `/var/log`

**systemd-journald** is the logging daemon. It collects messages from services (everything they print on standard output and standard error), from the kernel, and from programs using the classic syslog interface, and stores them in a **structured, indexed binary journal**. Many Ubuntu systems also run **rsyslog**, a traditional logger that writes plain-text files such as `/var/log/syslog` and `/var/log/auth.log`.

```mermaid title="Where log messages go on Ubuntu"
flowchart LR
  S["Service output"] --> J["journald"]
  K["Kernel messages"] --> J
  P["Programs using syslog"] --> J
  J --> F["Binary journal: journalctl"]
  J --> R["rsyslog"]
  R --> T["Text files: /var/log/syslog, auth.log"]
```

| Command                                         | Shows                         |
| ----------------------------------------------- | ----------------------------- |
| `journalctl -u nginx`                           | One unit's logs               |
| `journalctl -u nginx -f`                        | **Follow** live               |
| `journalctl -b` / `-b -1`                       | This boot / the previous boot |
| `journalctl -p err`                             | Priority error and worse      |
| `journalctl --since "1 hour ago"`               | Time window                   |
| `journalctl -k`                                 | Kernel messages               |
| `journalctl -n 20`                              | Only the last 20 lines        |
| `journalctl _PID=1234`                          | By field (here, one process)  |
| `journalctl --disk-usage`, `--vacuum-size=500M` | Check and trim the journal    |
| `systemctl status svc`                          | State and the last few lines  |

The **priorities** run from 0 to 7: `emerg`, `alert`, `crit`, `err`, `warning`, `notice`, `info`, `debug`. `-p err` shows levels 0 to 3. All of these are [`journalctl`](/commands/journalctl). Use `sudo`, or be in the `adm` group, to see the whole system journal.

> **Try it** In the [playground](/playground), run `sudo journalctl -n 5`, then `sudo journalctl -u cron`, then `sudo journalctl -k`. The first shows the newest lines, the second one service, the third only the kernel. Then run [`id`](/commands/id): if `adm` is among your groups, you can read the system journal without `sudo`.

**Persistence:** with the default `Storage=auto`, the journal is kept **across reboots only if `/var/log/journal` exists**. Otherwise it lives in memory (`/run/log/journal`) and is lost at reboot. Check with `journalctl --list-boots`: one line per boot it remembers.

**Rotation:** `logrotate` rotates and compresses classic text log files. The journal has its own size limits (`SystemMaxUse=` in `/etc/systemd/journald.conf`).

---

## 7. Tell it like this (about 60 seconds)

> "A daemon is a background process, and a service is one managed by the init system, which adds supervision, ordering and logging. I schedule jobs with cron or systemd timers. A cron line has five time fields, minute, hour, day of month, month and weekday, then the command. The common cron problem is that it runs with a minimal environment, with no shell startup files and a tiny `PATH`, so I use absolute paths. A systemd timer pairs a `.timer` with a `.service`, usually `Type=oneshot`, and with `Persistent=true` it catches up on runs missed while the machine was off. You enable the timer, not the service. Logs go to the journal, so I read them with `journalctl -u name`."

---

## 8. Self-test

<details>
<summary>1. Daemon vs service?</summary>

A daemon is a background process. A service is one managed by the init system, which supervises it, orders it and collects its logs.
</details>

<details>
<summary>2. What does <code>*/15 9-17 * * 1-5</code> mean?</summary>

Every 15 minutes (at :00, :15, :30 and :45) during the hours 09 to 17, Monday to Friday. The first run is 09:00 and the last is 17:45.
</details>

<details>
<summary>3. Why does a script work in my terminal but not in cron?</summary>

Cron has a minimal environment: no startup files, a short `PATH`, `/bin/sh` as the shell, the home directory as working directory, no terminal. Use absolute paths and set the variables the script needs.
</details>

<details>
<summary>4. What does <code>Persistent=true</code> do?</summary>

For an `OnCalendar=` timer, it runs a missed job once as soon as the timer starts again, for example after the machine was switched off at the scheduled time.
</details>

<details>
<summary>5. What is <code>Type=oneshot</code>?</summary>

A service that runs a task and exits, suitable for scheduled jobs. It is `activating` while it runs and `inactive` (or `failed`) afterwards.
</details>

<details>
<summary>6. Which do you enable for a timer?</summary>

The `.timer`, not the `.service`.
</details>

<details>
<summary>7. How do you see a unit's logs live?</summary>

`journalctl -u name -f`.
</details>

<details>
<summary>8. How do you check the schedule of timers?</summary>

`systemctl list-timers`.
</details>

<details>
<summary>9. When does <code>0 0 13 * 5 /usr/local/bin/report</code> run?</summary>

At midnight on every 13th of the month **and** at midnight every Friday. When both day fields are restricted, cron runs if either matches, so it is not "only Friday the 13th".
</details>

<details>
<summary>10. A laptop is off at 02:30 and switched on at 08:00. What happens to a cron job at 02:30, a timer with <code>Persistent=true</code>, and the same timer without it?</summary>

The cron job is skipped. The persistent timer runs the job once, shortly after boot. The timer without `Persistent=` waits for the next 02:30.
</details>

<details>
<summary>11. A one-shot backup service takes 20 minutes. What does <code>systemctl status backup.service</code> show during the run and after a successful finish?</summary>

During the run: `activating (start)`. After a successful run: `inactive (dead)`, with the exit status of the command in the output and its messages in the log lines. Only with `RemainAfterExit=yes` would it show `active (exited)`.
</details>

## 9. Summary

A service is a managed daemon, running with its own user, directory and environment, not yours. Cron runs one-line jobs in a minimal environment, so use absolute paths and redirect output. systemd timers pair a `.timer` with a `.service` (usually `Type=oneshot`): you enable the timer, it supports calendar and relative schedules, logs to the journal and can catch up on missed runs with `Persistent=true`. `journalctl -u name` with `-f`, `-b` and `-p` reads logs, and the journal survives reboots only if `/var/log/journal` exists.
