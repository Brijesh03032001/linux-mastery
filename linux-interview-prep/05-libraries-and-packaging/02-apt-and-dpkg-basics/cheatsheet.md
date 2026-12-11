# Cheat Sheet: apt and dpkg

![Pipeline](diagrams/apt-flow.png)

## Key difference
**`apt update` = refresh the catalogue (installs nothing). `apt upgrade` = install newer versions.**

| Command | Does |
|---|---|
| `apt update` | Refresh index |
| `apt upgrade` | Upgrade installed (never removes) |
| `apt full-upgrade` | Upgrade, may add/remove |
| `apt install pkg` | Install with dependencies |
| `apt remove` / `purge` | Remove / remove + config |
| `apt autoremove` | Drop unused dependencies, old kernels |
| `apt search`, `show`, `policy` | Find, details, versions |
| `apt-mark hold` | Freeze version |
| `apt clean` | Clear `.deb` cache |

## dpkg (low-level, no dependency fetch)
`dpkg -i f.deb` · `-l` list · `-L pkg` files · **`-S /path`** owner · `-s pkg` · `-I`/`-c` inspect `.deb` · `--configure -a` · fix: `apt -f install`.

## apt vs apt-get
`apt` interactive. **`apt-get` in scripts** (stable output).

## Repositories
Components: **main** (Canonical, free) · **universe** (community) · **restricted** (proprietary drivers) · **multiverse** (licence limits). Pockets: release, **-security**, **-updates**, **-backports**. Config: `/etc/apt/sources.list`, `sources.list.d/`. Index `/var/lib/apt/lists/`. State `/var/lib/dpkg/status`. Signed (GPG). PPA = extra repo.

## Package parts
Files + metadata (`Depends`, `Recommends`, `Conflicts`) + maintainer scripts (`preinst postinst prerm postrm`).

## Operations
`unattended-upgrades` · `needrestart` · kernel needs reboot · LTS 5 years (+ Ubuntu Pro/ESM).

## Problems
No package: `apt update` / enable universe · lock: another apt running · `NO_PUBKEY`: add key · broken: `apt -f install`, `dpkg --configure -a`.
