---
name: systemctl
category: Services and logs
summary: Start, stop, enable and inspect services and other units managed by systemd.
synopsis: systemctl [OPTIONS...] COMMAND [UNIT...]
package: systemd
level: beginner
related: journalctl, crontab, ps, kill, sudo
lessons: systemd-and-services/systemd-basics, systemd-and-services/stop-disable-mask, systemd-and-services/timers-cron-and-journald
tags: systemd, services, units, boot, daemons
---

## In one sentence

`systemctl` is how you talk to **systemd**, the first process on the machine (PID 1), to control
**units**: start or stop a service now, and decide whether it starts at boot.

## How to think about it

systemd starts first at boot and supervises everything after it. It manages **units**, each described
by a unit file: a `.service` (a program to run), a `.timer` (a schedule), a `.socket`, a `.mount`, and
more. `systemctl` sends your request to systemd; systemd does the work.

Keep two questions apart, because they are independent:

| Question                   | Commands                             | What changes                       |
| -------------------------- | ------------------------------------ | ---------------------------------- |
| Is it running **now**?     | `start`, `stop`, `restart`, `reload` | Only the running process; no files |
| Does it start **at boot**? | `enable`, `disable`                  | Symlinks in `/etc/systemd/system/` |

So a service can be running but disabled (gone after reboot), or enabled but stopped (back after
reboot). `--now` joins the two: `enable --now` enables and starts, `disable --now` disables and stops.
`mask` goes further and makes a unit impossible to start at all, until `unmask`.

Changing system services needs root, so most commands below run with `sudo`. Reading status does not.

> **Key idea** `start`/`stop` act on **now**. `enable`/`disable` act on **next boot**. Use `--now` when
> you want both.

## Options you will actually use

| Option                            | What it does                                                                      |
| --------------------------------- | --------------------------------------------------------------------------------- |
| `status UNIT`                     | State, main PID, memory, and the last few log lines                               |
| `start` / `stop` / `restart UNIT` | Start, stop, or stop-then-start the unit now                                      |
| `reload UNIT`                     | Ask the service to reread its configuration without stopping, if it supports that |
| `enable --now UNIT`               | Start at every boot, and start now                                                |
| `disable --now UNIT`              | Do not start at boot, and stop now                                                |
| `is-active` / `is-enabled UNIT`   | One-word answer and an exit status, for scripts                                   |
| `--failed`                        | List units that have failed                                                       |
| `daemon-reload`                   | Reread unit files after you edit them                                             |

## Examples

### Check a service

```bash
$ systemctl status cron
● cron.service - Regular background program processing daemon
     Loaded: loaded (/lib/systemd/system/cron.service; enabled; vendor preset: enabled)
     Active: active (running) since Mon 2024-05-06 09:12:03 UTC; 2h 5min ago
```

Only the first lines are shown, and dates and paths differ by machine (newer systemd versions write
`preset:` instead of `vendor preset:`). Press `q` if the output opens in a pager.

### Install a service and make it permanent

```bash
$ sudo apt install nginx
$ sudo systemctl enable --now nginx
```

On Ubuntu many packages enable and start their service on installation; `enable --now` makes sure.

### Apply a configuration change

```bash
$ sudo nginx -t
$ sudo systemctl reload nginx
```

Test the configuration first, then `reload`, which keeps existing connections; use `restart` for
services that cannot reload.

### Change a unit's settings the safe way

```bash
$ sudo systemctl edit nginx
$ sudo systemctl restart nginx
```

`edit` opens an empty **drop-in** file in `/etc/systemd/system/nginx.service.d/` and reloads systemd
when you save. Package upgrades never overwrite it.

### Use it in a script

```bash
$ if systemctl is-active --quiet nginx; then echo "up"; else echo "down"; fi
```

`is-active` exits with status 0 only when the unit is active; `--quiet` suppresses the word.

### Find what is broken

```bash
$ systemctl --failed
```

## Common mistakes

- **`enable` without `--now`.** The service will start at the next boot but is not running now.
- **Editing a unit file without `daemon-reload`.** systemd keeps using the old version and warns that
  the file changed on disk. Run `sudo systemctl daemon-reload` (or use `systemctl edit`, which does it).
- **Editing files in `/lib/systemd/system/`.** A package upgrade replaces them. Put changes in
  `/etc/systemd/system/`, ideally as a drop-in from `systemctl edit`.
- **Forgetting `sudo`.** Without it, changing a system service asks for authentication or fails with
  an "Interactive authentication required" error.
- **Killing a service's process instead of stopping the service.** With `Restart=` set, systemd starts
  it again. Use `systemctl stop`.
- **Guessing the unit name.** Names differ between distributions: Ubuntu's SSH server is
  `ssh.service`, while RHEL's is `sshd.service`. `systemctl list-units --type=service` shows the real
  names.

> **Try it** In the [playground](/playground), run `systemctl status cron` and `systemctl is-enabled cron`.
> Then `sudo systemctl stop cron`, `systemctl is-active cron` (now `inactive`), `systemctl is-enabled
cron` (still `enabled`: stop did not touch boot), and `sudo systemctl start cron`.

## Good to know

- `systemctl cat UNIT` prints the unit file in effect, including drop-ins; `systemctl show UNIT -p
Restart` prints single properties.
- `systemctl list-timers` shows scheduled timer units and when each runs next.
- `systemctl --user` manages a user's own services instead of the system's.
