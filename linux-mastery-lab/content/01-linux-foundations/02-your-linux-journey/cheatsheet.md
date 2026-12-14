# Cheat Sheet: Your Linux Journey (Q1)

## The answer in one line

**A 60 to 90 second true story: the start, the growth with one specific example, Ubuntu now, and where you are heading.**

![Answer arc](diagrams/answer-arc.png)

## Four beats

| Beat          | Time | Content                                                       |
| ------------- | ---- | ------------------------------------------------------------- |
| 1. The start  | 15 s | When and why you first used Linux                             |
| 2. The growth | 30 s | 2 to 3 real things you did, and **one specific story**        |
| 3. Ubuntu now | 20 s | Releases, form (desktop, server, VM, WSL, cloud), real skills |
| 4. Heading    | 15 s | Why this role, what you are learning                          |

## Rules

- **Only true things.** They will follow up on every item.
- **One specific example** beats a list of tools.
- **60 to 90 seconds.** Then stop.
- Limited experience: be honest, show momentum and what you have studied.

## Likely follow-ups and where to revise

| Mentioned         | Review        |
| ----------------- | ------------- |
| Command line      | 1.1, 4.1, 4.3 |
| `apt`             | 5.2           |
| Scripts           | 3.4, 3.5      |
| systemd           | 6.1, 6.2      |
| SSH               | 7.2           |
| Docker/containers | 8.1           |
| WSL               | 8.5           |
| Cloud             | 8.2           |
| Open source       | 9.1, 9.2      |

## LTS fact

Long-Term Support: Ubuntu LTS releases come every two years (April), standard support five years, more with Ubuntu Pro.

## Do not

Invent experience · list 20 tools · exceed 90 seconds · criticise other systems.

## The ideas behind a typical story (Lesson 1.4, section 10)

| Idea            | One line                                                                                                |
| --------------- | ------------------------------------------------------------------------------------------------------- |
| Failing service | `systemctl status`, then `journalctl -u`. Find the repeating error. Fix the cause, not just the restart |
| Exit code       | 0 is success, anything else is failure. Tools read it, so scripts must set it honestly                  |
| epoll           | Register sockets once. The kernel reports only the ready ones                                           |
| Edge-triggered  | Told only about new data. Read until `EAGAIN`                                                           |
| TCP             | Byte stream. Buffer per client, parse whole messages                                                    |
| "Saved"         | Program memory, then page cache after `write`, then disk after `fsync`. `kill -9` loses only the first  |
| SIGKILL         | Cannot be caught, so no cleanup runs                                                                    |
| Strict snap     | AppArmor, seccomp and namespaces. Access through interfaces                                             |
| `signed-by`     | One key tied to one repository                                                                          |
| LTS             | Every two years, five years standard support, more with Ubuntu Pro                                      |
| remove / purge  | Remove keeps config. Purge deletes it                                                                   |
| QEMU / KVM      | Emulate any machine / hardware speed for the same architecture                                          |

## Service exit lines

| `systemctl status` shows          | Means                                                              |
| --------------------------------- | ------------------------------------------------------------------ |
| `status=1/FAILURE` (small number) | The program started and exited with an error: read `journalctl -u` |
| `status=203/EXEC`                 | systemd could not run it: path, execute bit, shebang               |
| `status=200/CHDIR`                | Cannot enter `WorkingDirectory=`                                   |
| `status=217/USER`                 | `User=` does not exist                                             |
| `signal=KILL`, `oom-kill`         | Killed, often by the out-of-memory killer                          |

## Commands for the follow-ups

| Command                                          | Use                                       |
| ------------------------------------------------ | ----------------------------------------- |
| `systemctl status NAME`                          | State and how the last run ended          |
| `journalctl -u NAME -b`                          | The service's log since boot              |
| `journalctl -u NAME -p err --since "7 days ago"` | Errors only, this week                    |
| `systemctl cat NAME`                             | The unit file in use                      |
| `sudo systemctl edit NAME`                       | Override settings; reloads for you        |
| `namei -l PATH`                                  | Permissions on every folder along a path  |
| `echo $?`                                        | Exit status of the last command           |
| `ss -tlnp`                                       | Listening ports and their processes       |
| `dpkg -L PKG`                                    | Files a package installed                 |
| `sudo apt remove PKG` / `purge PKG`              | Remove (keep config) / remove with config |
| `sudo dpkg --configure -a`                       | Finish half-done installs                 |

## Status

The method and the concepts are written. Your own finished answer lives in a private, local-only file (`my-answer.private.md`) with a few blanks that only you can fill.
