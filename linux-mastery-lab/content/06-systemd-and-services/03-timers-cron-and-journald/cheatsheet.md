# Cheat Sheet: Timers, Cron and Logs

## Terms

| Term     | Meaning                                              |
| -------- | ---------------------------------------------------- |
| Daemon   | Background process, no terminal                      |
| Service  | Daemon or job managed by the init system             |
| Crontab  | A user's list of cron jobs, one per line             |
| Timer    | `.timer` unit that starts a `.service` on a schedule |
| Oneshot  | Service that runs a task and exits                   |
| journald | systemd's logger; binary, indexed journal            |
| rsyslog  | Classic logger writing text files in `/var/log`      |

Services run as `User=`, from `WorkingDirectory=` (`/` if unset), with `Environment=` (no `.bashrc`). Give `ExecStart=` an absolute path.

## Cron

```text
┌──────── minute (0-59)
│ ┌────── hour (0-23)
│ │ ┌──── day of month (1-31)
│ │ │ ┌── month (1-12)
│ │ │ │ ┌ day of week (0-7, 0 and 7 = Sunday)
30 2 * * *  /usr/local/bin/backup.sh
```

| Line                         | Runs                                               |
| ---------------------------- | -------------------------------------------------- |
| `30 2 * * *`                 | Daily 02:30                                        |
| `*/5 * * * *`                | Every 5 min                                        |
| `0 9 * * 1-5`                | 09:00 Mon-Fri                                      |
| `0 0 13 * 5`                 | Every 13th **and** every Friday (either day field) |
| `@reboot` `@daily` `@hourly` | Shortcuts                                          |

`crontab -e` / `-l` · `/etc/crontab`, `/etc/cron.d/` (extra **user** field) · `/etc/cron.daily/`. Redirect output (`>> log 2>&1`). Escape `%` as `\%`. Job log: `journalctl -u cron`.
**Minimal environment:** no startup files, `PATH=/usr/bin:/bin`, `/bin/sh` (dash), home directory, no terminal. Use absolute paths. Debug with `* * * * * env > /tmp/cron-env.txt`.

## systemd timer

`backup.timer` triggers `backup.service` (`Type=oneshot`). **Enable the timer.**

```ini
[Timer]
OnCalendar=*-*-* 02:30:00
Persistent=true
RandomizedDelaySec=300
[Install]
WantedBy=timers.target
```

| Setting                          | Meaning                                                        |
| -------------------------------- | -------------------------------------------------------------- |
| `OnCalendar=`                    | Clock schedule (`daily`, `Mon..Fri 09:00`)                     |
| `OnBootSec=`, `OnUnitActiveSec=` | Relative to boot / last run                                    |
| `Persistent=true`                | Run a missed `OnCalendar` job once when the timer starts again |
| `RandomizedDelaySec=`            | Spread start times                                             |
| `AccuracySec=`                   | Slack, default 1 min                                           |

Steps: write both units → `daemon-reload` → test `systemctl start X.service` → `enable --now X.timer` → `systemctl list-timers`. Check: `systemd-analyze calendar "..."`.
Oneshot states: `activating` while running → `inactive` (or `failed`); `RemainAfterExit=yes` → `active (exited)`.

## Cron vs timer

|              | cron                    | timer                    |
| ------------ | ----------------------- | ------------------------ |
| Missed runs  | Skipped (anacron aside) | Caught up (`Persistent`) |
| Logs         | Mail / manual           | journald                 |
| Environment  | Minimal                 | Unit-defined             |
| Dependencies | None                    | Yes                      |
| Visibility   | `crontab -l`            | `list-timers`, `status`  |
| Simplicity   | One line                | Two files                |

## journalctl

| Option                               | Shows                                  |
| ------------------------------------ | -------------------------------------- |
| `-u unit`                            | One unit                               |
| `-f`                                 | Follow live                            |
| `-b` / `-b -1`                       | This / previous boot                   |
| `-p err`                             | Priority 0-3 (emerg, alert, crit, err) |
| `--since "1 hour ago"`               | Time window                            |
| `-k`                                 | Kernel                                 |
| `-n 20`                              | Last 20 lines                          |
| `--disk-usage`, `--vacuum-size=500M` | Size / trim                            |
| `--list-boots`                       | Boots remembered                       |

Persistent only if `/var/log/journal` exists. `sudo` or `adm` group to see everything. rsyslog writes `/var/log/syslog`, `auth.log`; `logrotate` rotates them.

## Reminders

`daemon-reload` reads units, **does not restart**. Works by hand, fails as a service = user, environment, directory, `PATH`.
