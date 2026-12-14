---
name: apt
category: Packages
summary: Install, upgrade, search and remove software packages on Ubuntu and Debian.
synopsis: apt [-h] [-o=config_string] [-c=config_file] [-t=target_release] [-a=architecture] {list | search | show | update | install pkg [{=pkg_version_number | /target_release}]... | remove pkg... | upgrade | full-upgrade | edit-sources | {-v | --version} | {-h | --help}}
package: apt
level: beginner
related: dpkg, snap, sudo, systemctl
lessons: libraries-and-packaging/apt-and-dpkg-basics, libraries-and-packaging/deb-rpm-vs-snap-flatpak
tags: packages, install, upgrade, repositories, ubuntu
---

## In one sentence

`apt` is Ubuntu's everyday package manager: it downloads software from signed repositories, works
out the dependencies, and installs, upgrades or removes packages for you.

## How to think about it

Think of an app store with a **catalogue** on your machine.

1. **Repositories** are servers that hold `.deb` packages, listed in `/etc/apt/sources.list` and
   `/etc/apt/sources.list.d/`.
2. **`apt update`** downloads the latest **catalogue** (the package index) from those repositories. It
   installs nothing.
3. **`apt install`** / **`apt upgrade`** use the catalogue to fetch packages and their dependencies,
   then hand them to [`dpkg`](/commands/dpkg), which unpacks them onto the disk.

| Layer                   | Tool                   | Knows about dependencies and repositories?  |
| ----------------------- | ---------------------- | ------------------------------------------- |
| High level, for people  | `apt`                  | Yes                                         |
| High level, for scripts | `apt-get`, `apt-cache` | Yes                                         |
| Low level               | `dpkg`                 | No: it installs one `.deb` file you give it |

Changing installed software needs root, so `install`, `remove`, `update` and `upgrade` run with `sudo`.
Searching and showing do not.

> **Key idea** `update` refreshes the catalogue; `upgrade` installs newer versions. Run `update` first,
> or `apt` works from an old list.

## Options you will actually use

| Option                              | What it does                                                            |
| ----------------------------------- | ----------------------------------------------------------------------- |
| `update`                            | Refresh the package index from the repositories                         |
| `upgrade`                           | Install newer versions of installed packages, never removing any        |
| `full-upgrade`                      | Upgrade, removing or adding packages if dependencies require it         |
| `install PKG`                       | Install a package and its dependencies (`-y` answers yes)               |
| `remove PKG` / `purge PKG`          | Remove a package, keeping / also deleting its system-wide configuration |
| `autoremove`                        | Remove dependencies that nothing needs any more                         |
| `search WORD` / `show PKG`          | Find packages / show details of one                                     |
| `list --installed` / `--upgradable` | List installed packages / packages with an update waiting               |

## Examples

### Bring the system up to date

```bash
$ sudo apt update
$ sudo apt upgrade
```

`apt` lists what it will change and asks for confirmation before it continues.

### Install a program

```bash
$ sudo apt install htop
```

Dependencies are installed too. To install several, list them: `sudo apt install htop tree`.

### Find a package and read about it

```bash
$ apt search "disk usage"
$ apt show ncdu
```

`show` prints the version, size, dependencies and a description.

### See what is waiting to be upgraded

```bash
$ apt list --upgradable
```

The first line is `Listing... Done`, then one line per package with the new version and the
installed one.

### Remove a program completely

```bash
$ sudo apt purge nginx
$ sudo apt autoremove
```

`purge` also deletes the package's files in `/etc`; `autoremove` then removes the libraries that were
installed only for it.

### Install a downloaded .deb with its dependencies

```bash
$ sudo apt install ./package_1.0_amd64.deb
```

The `./` tells `apt` it is a local file, not a package name; unlike `dpkg -i`, `apt` fetches missing
dependencies.

## Common mistakes

- **Installing before updating.** On a fresh machine, `apt install` can fail with
  `E: Unable to locate package` because the catalogue is empty or old. Run `sudo apt update` first.
- **Forgetting `sudo`.** `apt install` without root fails with
  `E: Could not open lock file /var/lib/dpkg/lock-frontend - open (13: Permission denied)`.
- **Deleting lock files when apt "could not get lock".** Usually another apt or the automatic
  `unattended-upgrades` service is running. Wait for it to finish; removing locks can corrupt the
  package database.
- **Using `apt` in scripts.** Its output can change between versions, and it warns
  `WARNING: apt does not have a stable CLI interface. Use with caution in scripts.` when its output is
  piped. Use `apt-get` and `apt-cache` in scripts.
- **Worrying about "kept back" packages.** `apt upgrade` holds back an upgrade that would need to
  remove other packages; `apt full-upgrade` handles that case. On Ubuntu, an update can also be kept
  back because it is being **phased** (released to a growing share of machines over a few days); it
  arrives by itself later.

> **Try it** In the [playground](/playground), run `apt list --installed`, `apt show bash` and
> `apt policy openssh-server`. Then try `apt install htop` without `sudo` and read the lock error.

## Good to know

- `apt policy PKG` shows the installed version, the candidate version and which repository each comes
  from: the first tool when the "wrong" version gets installed.
- `sudo apt-mark hold PKG` stops a package from being upgraded until `apt-mark unhold`.
- `DEBIAN_FRONTEND=noninteractive` stops `apt-get` and `dpkg` from asking questions in automated
  installs.
