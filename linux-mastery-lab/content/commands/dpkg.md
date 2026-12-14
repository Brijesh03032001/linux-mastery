---
name: dpkg
category: Packages
summary: Install, remove and inspect individual .deb packages and the local package database.
synopsis: dpkg [option...] action
package: dpkg
level: intermediate
related: apt, snap, ls, find
lessons: libraries-and-packaging/apt-and-dpkg-basics
tags: packages, deb, debian, ubuntu
---

## In one sentence

`dpkg` is the low-level tool underneath `apt`: it installs or removes a single `.deb` file, and it
answers questions about what is installed and which package owns which file.

## How to think about it

A `.deb` package is an archive of files plus **metadata**: its name, version, dependencies and
scripts to run during installation. `dpkg` unpacks those files onto the system and records them in its
database in `/var/lib/dpkg/`.

What `dpkg` does **not** do is fetch anything or resolve dependencies. If a `.deb` needs a library you
do not have, `dpkg` stops and complains. That is [`apt`](/commands/apt)'s job.

| Use `apt` to                                                        | Use `dpkg` to                                      |
| ------------------------------------------------------------------- | -------------------------------------------------- |
| Install from the repositories, with dependencies                    | Ask which package owns a file (`-S`)               |
| Upgrade the system                                                  | List the files a package installed (`-L`)          |
| Install a local `.deb` with dependencies (`apt install ./file.deb`) | Inspect a `.deb` before installing it (`-I`, `-c`) |

The query options (`-l`, `-L`, `-S`, `-s`) only read the database, so they work without `sudo`.
Anything that installs or removes needs root.

> **Key idea** `dpkg` knows exactly what is installed and where every file came from. Ask it when you
> need facts about the installed system.

## Options you will actually use

| Option                        | What it does                                                      |
| ----------------------------- | ----------------------------------------------------------------- |
| `-l [PATTERN]`                | List installed packages, optionally matching a pattern            |
| `-L PKG`                      | List the files a package installed                                |
| `-S PATH`                     | Find which package owns a file                                    |
| `-s PKG`                      | Show a package's status, version and dependencies                 |
| `-i FILE.deb`                 | Install a `.deb` file (no dependency fetching)                    |
| `-r PKG` / `-P PKG`           | Remove a package / purge it (also delete its configuration files) |
| `--configure -a`              | Finish configuring packages left half-installed                   |
| `-c FILE.deb` / `-I FILE.deb` | List a `.deb`'s contents / show its control information           |

## Examples

### Which package installed this program?

```bash
$ dpkg -S /usr/bin/ssh
openssh-client: /usr/bin/ssh
```

Now you know what to reinstall, or which documentation to read.

### What files did a package put on the system?

```bash
$ dpkg -L openssh-client | head
```

### Is a package installed, and which version?

```bash
$ dpkg -s bash | grep -E '^(Status|Version)'
```

`Status: install ok installed` means it is fully installed.

### List packages matching a pattern

```bash
$ dpkg -l 'openssh*'
```

The first two letters of each line are the state: `ii` installed, `rc` removed but configuration
files remain, `un` not installed. Quote the pattern so the shell does not expand it.

### Install a local .deb, then fix missing dependencies

```bash
$ sudo dpkg -i package_1.0_amd64.deb
$ sudo apt -f install
```

If `dpkg` stops on missing dependencies, `apt -f install` ("fix broken") fetches them and completes
the installation.

### Recover from an interrupted installation

```bash
$ sudo dpkg --configure -a
```

Use it when apt reports that dpkg was interrupted, for example after a power cut during an upgrade.

## Common mistakes

- **Expecting `dpkg -i` to fetch dependencies.** It never does. Prefer `sudo apt install ./file.deb`.
- **Removing with `dpkg -r` when other packages depend on it.** `dpkg` refuses; `apt remove` shows what
  else would go and asks first.
- **Grepping `dpkg -l` and trusting every line.** Lines starting `rc` are packages that are **not**
  installed any more, only their configuration remains. Purge them with `sudo apt purge PKG`.
- **`dpkg -S` finding nothing for a file you can see.** The file may have been created by a script,
  not shipped in a package, or the database may record a different path to it (for example `/bin/`
  instead of `/usr/bin/` on systems with a merged `/usr`). Try the other path.

> **Try it** In the [playground](/playground), run `dpkg -l | head`, then
> `dpkg -S /lib/systemd/system/ssh.service` to find which package installed the SSH unit file,
> `dpkg -L openssh-server` to list that package's files, and `dpkg -s openssh-server`.

## Good to know

- `dpkg-query -W -f='${Package} ${Version}\n'` prints installed packages in a format you choose, which
  is ideal for scripts and inventories.
- Package maintainer scripts and the installed file lists live in `/var/lib/dpkg/info/`.
