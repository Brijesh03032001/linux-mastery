# Cheat Sheet: systemd (Q8)

## The answer in one line

**systemd is PID 1: the init system and service manager. It starts the system in parallel by dependencies and supervises services. Everything is a unit. You use `systemctl` and `journalctl`.**

![Boot chain](diagrams/boot-chain.png)

## Boot order

Firmware (UEFI/BIOS) → Bootloader (GRUB) → Kernel + initramfs → **systemd (PID 1)** → `default.target` → services.

## Words

| Term             | Meaning                                                                  |
| ---------------- | ------------------------------------------------------------------------ |
| Daemon           | Background process with no terminal (`sshd`)                             |
| Service          | A daemon or job that the init system starts and supervises               |
| Unit / unit file | Anything systemd manages / the text file describing it                   |
| Target           | Group of units = a system state (replaces runlevels)                     |
| cgroup           | Kernel group of processes, tracked and limited together; one per service |
| Drop-in          | Override file in `/etc/systemd/system/X.service.d/`                      |

## Units

| Type         | Suffix             | For                            |
| ------------ | ------------------ | ------------------------------ |
| Service      | `.service`         | Daemons, jobs (default suffix) |
| Socket       | `.socket`          | On-demand start on connection  |
| Timer        | `.timer`           | Schedules (like cron)          |
| Target       | `.target`          | Group of units, a system state |
| Mount, Path  | `.mount`, `.path`  | Filesystems, file watching     |
| Slice, Scope | `.slice`, `.scope` | cgroup groups                  |

## Targets

`multi-user.target` (server), `graphical.target` (desktop), `rescue.target`, `emergency.target`. `systemctl get-default`, `sudo systemctl set-default X`.

## Unit file

```ini
[Unit]
Description=My app
After=network-online.target
Wants=network-online.target
[Service]
ExecStart=/usr/local/bin/app
User=app
Environment=LOG_LEVEL=info
Restart=on-failure
[Install]
WantedBy=multi-user.target
```

`Type=`: `simple` (default), `forking`, `oneshot`, `notify`. `[Install]` is used only by `enable`.

## Dependencies vs order

|                      | Meaning                                                  |
| -------------------- | -------------------------------------------------------- |
| `Wants=B`            | Start B too; run even if B fails                         |
| `Requires=B`         | Stopped if B stops; not started if B fails and `After=B` |
| `After=` / `Before=` | **Order only**                                           |

Need both for "needs B and starts after B".

## Locations (highest priority first)

`/etc/systemd/system` → `/run/systemd/system` → `/usr/lib/systemd/system` (packages; `/lib/...` on 22.04).
Override with `sudo systemctl edit X` (drop-in). Never edit package files. To replace `ExecStart=`, clear it first with an empty `ExecStart=`.

## Commands

![Tools map](diagrams/tools-map.png)

| Command                                     | Does                                    |
| ------------------------------------------- | --------------------------------------- |
| `systemctl status X`                        | State and recent logs                   |
| `start`, `stop`, `restart`, `reload`        | Control now (`sudo`)                    |
| `enable`, `disable`, `enable --now`         | Boot behaviour (and start)              |
| `mask`, `unmask`                            | Block entirely (see Q9)                 |
| `is-active`, `is-enabled`                   | One-word answers                        |
| `list-units`, `list-unit-files`, `--failed` | Overview                                |
| `cat X`, `edit X`                           | See / override unit                     |
| `daemon-reload`                             | Reread unit files. **Does not restart** |
| `journalctl -u X -f`, `-b`, `-p err`, `-k`  | Logs (`sudo`, or be in `adm`)           |
| `systemd-analyze blame`, `critical-chain`   | Boot timing                             |

## Reading `systemctl status`

- `●` green = running, red = failed.
- `Loaded:` = **configuration**: file path; `enabled`/`disabled`; preset.
- `Active:` = **now**: `active (running)`, `inactive (dead)`, `failed`, `activating (auto-restart)`.

## States

`inactive` → `activating` → `active` → `deactivating` → `inactive`; crash → `activating` (with `Restart=`) or `failed`.

## Facts

- **Active** = running now. **Enabled** = starts at boot. Independent.
- `stop`: `ExecStop=` if set, then `SIGTERM` to every process in the cgroup, wait (default 90 s), then `SIGKILL`.
- systemd replaced **SysV init** (shell scripts, serial). Ubuntu moved in 15.04.
- Containers usually do not run systemd. WSL can (`[boot] systemd=true`).

## Four-beat narration

1. Define: init system and service manager, PID 1
2. Concepts: units, targets
3. Interaction: `systemctl`, `journalctl`, `daemon-reload`
4. Hook: "active vs enabled, and `mask` is stronger than `disable`"

## Do not say

- "Enabled means running."
- "`daemon-reload` restarts the service."
- "`Wants=` makes it start first."
