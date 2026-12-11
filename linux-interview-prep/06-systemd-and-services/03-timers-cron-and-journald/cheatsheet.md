# Cheat Sheet: Timers, Cron and Logs

## Terms
**Daemon** = background process. **Service** = managed by the init system. Services run as `User=`, from `WorkingDirectory=`, with `Environment=` (no `.bashrc`). `ExecStart` needs an absolute path.

## Cron
```
m h dom mon dow command
30 2 * * *        # daily 02:30
*/5 * * * *       # every 5 min
0 9 * * 1-5       # 09:00 Mon-Fri
@reboot  @daily  @hourly
```
`crontab -e` / `-l` · `/etc/cron.d/` (has a user field) · `/etc/cron.daily/`. Redirect output (`>> log 2>&1`). `%` needs escaping.
**Minimal environment:** no startup files, tiny `PATH`, `/bin/sh`, home directory, no terminal. Use absolute paths.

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
`OnBootSec=` / `OnUnitActiveSec=` (relative). **`Persistent=true`** = run missed jobs after downtime. `systemctl list-timers` · `systemd-analyze calendar "..."`.

## Cron vs timer

| | cron | timer |
|---|---|---|
| Missed runs | Skipped | Caught up (`Persistent`) |
| Logs | Mail / manual | journald |
| Environment | Minimal | Unit-defined |
| Dependencies | None | Yes |
| Visibility | `crontab -l` | `list-timers`, `status` |

## journalctl
`-u unit` · `-f` follow · `-b` / `-b -1` · `-p err` · `--since "1 hour ago"` · `-k` kernel · `--disk-usage` · `--vacuum-size=`. Persistent only if `/var/log/journal` exists. `logrotate` for text logs. rsyslog writes `/var/log/syslog`, `auth.log`.

## Reminders
`daemon-reload` reads units, **does not restart**. Works by hand, fails as a service = user, environment, directory, `PATH`.
