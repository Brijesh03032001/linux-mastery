# Cheat Sheet: apt and dpkg

![Pipeline](diagrams/apt-flow.png)

## Key difference

**`apt update` = refresh the catalogue (installs nothing). `apt upgrade` = install newer versions.**

## The two layers

| Tool                   | Level           | Fetches dependencies? | Use for                     |
| ---------------------- | --------------- | --------------------- | --------------------------- |
| `dpkg`                 | Low: one `.deb` | No (checks only)      | Local files, queries        |
| `apt-get`, `apt-cache` | High            | Yes                   | **Scripts** (stable output) |
| `apt`                  | High            | Yes                   | Interactive use             |

## apt

| Command                          | Does                                                |
| -------------------------------- | --------------------------------------------------- |
| `sudo apt update`                | Refresh index (`/var/lib/apt/lists/`)               |
| `apt list --upgradable`          | What could be upgraded                              |
| `sudo apt upgrade`               | Upgrade installed; may add deps, **never removes**  |
| `sudo apt full-upgrade`          | Upgrade, may add **and remove**                     |
| `sudo apt install pkg`           | Install with dependencies (`pkg=VER` for a version) |
| `sudo apt install ./f.deb`       | Install a local file, fetching its dependencies     |
| `sudo apt remove pkg`            | Remove, keep config                                 |
| `sudo apt purge pkg`             | Remove + config                                     |
| `sudo apt autoremove`            | Drop unused dependencies, old kernels               |
| `apt search` / `show` / `policy` | Find / details / installed vs candidate version     |
| `sudo apt-mark hold pkg`         | Freeze version (`showhold` lists)                   |
| `sudo apt clean`                 | Clear `.deb` cache                                  |

## dpkg

| Command                    | Does                                                                   |
| -------------------------- | ---------------------------------------------------------------------- |
| `dpkg -l [pattern]`        | List packages (`ii` ok, `rc` removed + config left, `iU` unconfigured) |
| `dpkg -L pkg`              | Files the package installed                                            |
| `dpkg -S /path`            | Which package owns a file                                              |
| `dpkg -s pkg`              | Status and metadata                                                    |
| `dpkg -I` / `-c f.deb`     | Control info / file list of a `.deb`                                   |
| `sudo dpkg -i f.deb`       | Install local file (missing deps: `sudo apt -f install`)               |
| `sudo dpkg --configure -a` | Finish interrupted installs                                            |

## Repositories

- Config: `/etc/apt/sources.list`, `/etc/apt/sources.list.d/` (24.04: `ubuntu.sources`).
- Line: `deb URL suite components`, e.g. `deb http://archive.ubuntu.com/ubuntu jammy-updates main universe`.
- Components: **main** (Canonical, free) · **universe** (community) · **restricted** (proprietary drivers) · **multiverse** (licence limits).
- Pockets: release · **-security** · **-updates** · **-backports**. PPA = extra repo on Launchpad (trust its owner).

## Trust chain

Archive key on your machine → verifies signed **`InRelease`** → checksum of **`Packages`** index → checksum of each **`.deb`**. Third-party keys: `/etc/apt/keyrings/` + `signed-by=`. `apt-key` is deprecated.

## Package parts

Files + metadata (`Depends`, `Recommends`, `Suggests`, `Conflicts`) + maintainer scripts (`preinst postinst prerm postrm`). State: `/var/lib/dpkg/status`.
Version `1:8.9p1-3ubuntu0.6` = epoch `1:` + upstream `8.9p1` + revision `3ubuntu0.6`.

## Operations

`unattended-upgrades` (security, on by default) · `needrestart` · kernel needs reboot · LTS 5 years (+ Ubuntu Pro), interim 9 months.

## Problems

| Message                    | Fix                                              |
| -------------------------- | ------------------------------------------------ |
| `Unable to locate package` | `apt update`; enable `universe`                  |
| `Could not get lock`       | Another apt running: wait, never delete the lock |
| `are you root?`            | Use `sudo`                                       |
| `NO_PUBKEY`                | Add the repo's key properly (`signed-by=`)       |
| Broken / half-installed    | `apt -f install`, `dpkg --configure -a`          |
| 404 on update              | End-of-life release: `old-releases.ubuntu.com`   |
