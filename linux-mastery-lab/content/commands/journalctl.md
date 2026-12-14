---
name: journalctl
category: Services and logs
summary: Query the systemd journal, the structured log of services, the kernel and the system.
synopsis: journalctl [OPTIONS...] [MATCHES...]
package: systemd
level: intermediate
related: systemctl, dmesg, tail, grep, less
lessons: systemd-and-services/systemd-basics, systemd-and-services/timers-cron-and-journald
tags: logs, systemd, journald, troubleshooting
---

## In one sentence

`journalctl` reads the **journal**, the single log that systemd keeps for services, the kernel and
the rest of the system, and lets you filter it by service, boot, time and severity.

## How to think about it

Traditionally each program wrote its own text file in `/var/log`, and you searched them one by one.
systemd's logging service, **journald**, collects messages from every service's output, from the
kernel, and from programs that use syslog, into **one structured store**.

"Structured" is the important word. Every entry carries fields, not only text: the unit it came from
(`_SYSTEMD_UNIT`), the PID, the priority, the boot it belongs to, an exact timestamp. So instead of
`grep`-ing text you **ask questions**, and the filters combine:

```bash
$ journalctl -u nginx -b -p err --since "1 hour ago"
```

"Errors from nginx, during this boot, in the last hour."

Priorities follow syslog: `emerg` (0), `alert` (1), `crit` (2), `err` (3), `warning` (4),
`notice` (5), `info` (6), `debug` (7). `-p err` means "err and anything more severe".

> **Key idea** Do not search the whole journal; filter it. `-u` for the service, `-b` for the boot,
> `-p` for severity, `--since` for time.

## Options you will actually use

| Option                | What it does                                                              |
| --------------------- | ------------------------------------------------------------------------- |
| `-u UNIT`             | Only entries from this unit (`-u nginx` means `nginx.service`)            |
| `-f`                  | Follow: print new entries as they arrive, like `tail -f`                  |
| `-b` / `-b -1`        | This boot only / the previous boot                                        |
| `-p PRIORITY`         | This priority and more severe, for example `-p err` or `-p warning`       |
| `--since` / `--until` | A time window: `"2024-05-06 09:00"`, `"1 hour ago"`, `yesterday`, `today` |
| `-k`                  | Kernel messages only (what `dmesg` shows)                                 |
| `-n N`                | Only the last `N` entries                                                 |
| `-e`                  | Open the pager at the end, where the newest entries are                   |

## Examples

### Read one service's log

```bash
$ journalctl -u ssh
```

The output opens in a pager: arrows or Space to move, `/` to search, `q` to quit.

### Follow a service while you test it

```bash
$ journalctl -u nginx -f
```

Leave it running in one terminal, reproduce the problem in another, and watch the messages appear.

### Errors since the machine booted

```bash
$ journalctl -b -p err
```

### What happened before the last crash?

```bash
$ journalctl -b -1 -n 50
```

The last 50 entries of the previous boot. This needs a journal kept on disk; if
`journalctl --list-boots` shows only one boot, it is not.

### A time window, without the pager

```bash
$ journalctl -u cron --since "09:00" --until "10:00" --no-pager
```

### Check and trim the journal's size

```bash
$ journalctl --disk-usage
$ sudo journalctl --vacuum-time=2weeks
```

The second line deletes archived journal files older than two weeks.

## Common mistakes

- **Getting nothing but your own messages.** Users who are not root or in the `adm` or
  `systemd-journal` group see only their own entries, and `journalctl` prints a hint saying so. Use
  `sudo` or join one of those groups.
- **Getting lost in the pager.** Press `q` to leave, `G` to jump to the end, or add `--no-pager` (or
  `-e`, `-n`) to avoid the problem.
- **Unquoted times.** `--since 1 hour ago` is three arguments; write `--since "1 hour ago"`.
- **Expecting old boots on a volatile journal.** If logs are kept only in `/run` (memory), they vanish
  at reboot and `-b -1` finds nothing.
- **Piping everything through `grep`.** It works, but the filters are faster and exact: `-u`, `-p`,
  `_PID=1234`, `_COMM=sshd`.

> **Try it** In the [playground](/playground), run `journalctl -u cron`, then `journalctl -n 5`,
> `journalctl -p err` and `journalctl -k -n 5`. Which filter gave the shortest answer?

## Good to know

- `systemctl status UNIT` shows the last few journal lines for that unit, a quick first look.
- `-o short-iso` prints full ISO timestamps; `-o json-pretty` shows every field of each entry, which is
  how you discover the field names to filter on.
- The journal's settings (size limits, persistence) are in `/etc/systemd/journald.conf`.
