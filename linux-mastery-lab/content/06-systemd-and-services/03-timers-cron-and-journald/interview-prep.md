# Interview Prep: Timers, Cron and Logs (supports Q8)

**Q. What is the difference between a daemon and a service?**
A daemon is a background process without a terminal. A service is one managed by the init system, with supervision, dependencies and logging.

**Q. Explain a cron entry.**
Five time fields (minute, hour, day of month, month, day of week) then the command. `30 2 * * *` runs at 02:30 daily. `*/5` steps, `1-5` ranges, `1,15` lists.

**Q. Why does my script work in the terminal but not from cron?**
Cron uses a minimal environment: no `.bashrc`, a short `PATH`, `/bin/sh`, home as working directory, no terminal. Use absolute paths, set `PATH` or variables in the crontab, and redirect output to a log.

**Q. What is a systemd timer?**
A `.timer` unit that triggers a matching `.service` on a calendar schedule or relative to boot or last run. It logs to the journal and works with dependencies and cgroups.

**Q. What does `Persistent=true` do?**
If the system was off at the scheduled time, the job runs when the system next starts, using a stored last-run time.

**Q. What is `Type=oneshot`?**
A service that performs a task and exits, rather than staying running. Ideal for scheduled jobs.

**Q. Which unit do you enable for a timer?**
The `.timer`. The service it triggers does not need to be enabled.

**Q. Cron vs systemd timers?**
Cron is simple, a single line. Timers add missed-run catch-up, journald logging, dependencies, environment control, randomised delay and visibility through `list-timers`.

**Q. How do you see when timers last and next run?**
`systemctl list-timers`.

**Q. How do you read a service's logs?**
`journalctl -u name`, with `-f` to follow, `-b` for this boot, `-p err` for errors, `--since` for a window.

**Q. A service works when I run it by hand but fails under systemd.**
Different user, environment, working directory or `PATH`. Check `journalctl -u`, `systemctl cat`, and use absolute paths and `Environment=`.

**Q. I edited a unit file. What now?**
`systemctl daemon-reload`, then `systemctl restart`. Reload alone does not restart.

**Q. Is the journal kept across reboots?**
Only if `/var/log/journal` exists (with `Storage=auto`). Otherwise it is in memory.

**Q. Where are classic text logs?**
`/var/log/syslog`, `auth.log`, and per-service directories, written by rsyslog and the applications, rotated by `logrotate`.

## Traps

"`daemon-reload` restarts." · "Enable the service for a timer." · "Cron has my PATH."
