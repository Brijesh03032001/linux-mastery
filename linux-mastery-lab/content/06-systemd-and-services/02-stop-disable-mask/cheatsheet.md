# Cheat Sheet: `stop` vs `disable` vs `mask` (Q9)

## The answer in one line

**`stop` = now. `disable` = boot. `mask` = never (links the unit to `/dev/null`).**

## Comparison

|           | Stops now | Prevents boot start | Prevents manual start | Prevents dependency, socket, timer start | Undo     |
| --------- | --------- | ------------------- | --------------------- | ---------------------------------------- | -------- |
| `stop`    | **Yes**   | No                  | No                    | No                                       | `start`  |
| `disable` | No        | **Yes**             | No                    | No                                       | `enable` |
| `mask`    | No        | **Yes**             | **Yes**               | **Yes**                                  | `unmask` |

## Routes into a service

Boot (`.wants` link) · manual `start` · another unit (`Wants=`/`Requires=`) · socket, timer or path unit.
`disable` removes the boot route only. `mask` blocks all of them. `stop` removes none.

## What changes on disk

![Symlinks](diagrams/symlinks.png)

| Command         | File effect                                                    |
| --------------- | -------------------------------------------------------------- |
| `enable`        | Creates `/etc/systemd/system/<target>.wants/X.service` symlink |
| `disable`       | Removes it                                                     |
| `mask`          | Creates `/etc/systemd/system/X.service` → `/dev/null`          |
| `unmask`        | Removes it                                                     |
| `stop`, `start` | **No files** touched                                           |

## Combined forms

`enable --now` (enable + start) · `disable --now` (disable + stop) · `mask --now` (mask + stop) · `mask --runtime` (until reboot)

## Messages (Ubuntu 22.04)

| Action              | Message                                                          |
| ------------------- | ---------------------------------------------------------------- |
| `disable`           | `Removed /etc/systemd/system/multi-user.target.wants/X.service.` |
| `mask`              | `Created symlink /etc/systemd/system/X.service → /dev/null.`     |
| start a masked unit | `Failed to start X.service: Unit X.service is masked.`           |
| no `sudo`           | `... Interactive authentication required.`                       |

## States

- `systemctl is-enabled X`: `enabled`, `disabled`, `masked`, `static` (no `[Install]`), `indirect` (not enabled itself; `Also=` names units that are).
- `status`: `Loaded:` = configuration. `Active:` = present state. `TriggeredBy:` = sockets, timers, paths that can start it.

## Why "disabled" can still run

Manual `start`, a unit that `Wants=` or `Requires=` it, a **socket**, a **timer**, a **path** unit. Example: `cups` returns via `cups.socket` and `cups.path`. Ubuntu 22.10+ starts SSH through `ssh.socket`.

## Choosing

![Which one](diagrams/which-one.png)

| Need                               | Use                             |
| ---------------------------------- | ------------------------------- |
| Free a port briefly                | `stop`                          |
| Not at boot, still allowed by hand | `disable`                       |
| Off now and not at boot            | `disable --now`                 |
| Must be impossible to start        | `mask` (`--now` to stop too)    |
| Socket-activated service off       | Also stop/disable the `.socket` |

## Facts

- `disable` also disables units named in `Also=`.
- `mask` fails if a unit file already exists in `/etc/systemd/system` (it is meant for vendor units).
- Masked + `Requires=` dependent: dependent fails. `Wants=`: dependent carries on.
- Example mask use: `sleep.target`, `suspend.target`, `hibernate.target`, `hybrid-sleep.target`.

## Four-beat narration

1. Frame: now / boot / at all
2. One line each
3. Mechanism: symlinks, `/dev/null`
4. Close: `disable --now` usually, `mask` only when it must be impossible

## Do not say

- "`disable` stops it."
- "`stop` keeps it off after reboot."
- "`mask` deletes it."
