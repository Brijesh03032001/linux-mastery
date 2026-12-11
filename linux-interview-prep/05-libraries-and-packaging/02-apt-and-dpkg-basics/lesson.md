# Lesson 5.2: apt and dpkg Basics

> **Syllabus topic 13 (packages).** Repositories, `apt update` versus `apt upgrade`, `apt` versus `dpkg`, and `.deb` metadata and dependencies. Supports Q16.
> **Priority:** Medium. **Reading time:** 20 minutes.

## What you will be able to do after this lesson

- Explain a repository, a package, and dependencies.
- Explain `apt update` vs `upgrade` vs `full-upgrade`, and `remove` vs `purge`.
- Explain `apt` vs `dpkg` vs `apt-get`.
- Describe how Ubuntu organises repositories (components and pockets) and how trust works.

---

## 1. Start with an app store with a catalogue

An **app store** keeps a **catalogue** of what is available. Before you buy, you refresh the catalogue ("what's new?"). Installing an app may also need **other apps it depends on**, which the store fetches for you. Finally, something installs the files and keeps a record of what is on your phone.

| App store | Debian/Ubuntu |
|---|---|
| The store's shelves | **Repositories** (remote servers) |
| The catalogue on your phone | The **package index** |
| The store app that refreshes, finds dependencies, downloads | **`apt`** |
| The installer that unpacks and records | **`dpkg`** |

---

## 2. The pieces

| Term | Meaning |
|---|---|
| **Package** | A `.deb` archive: files plus **metadata** (name, version, architecture, **dependencies**, description) and **maintainer scripts** (`preinst`, `postinst`, `prerm`, `postrm`) |
| **Dependency** | Another package this one needs. `Depends`, `Recommends`, `Suggests`, `Conflicts` |
| **Repository** | A server with packages and an **index** of them, **signed** so you can verify them |
| **Index** | The local catalogue, stored in `/var/lib/apt/lists/` |
| **dpkg** | The low-level tool that installs a **single `.deb`**. It does **not fetch** dependencies |
| **apt** | The high-level tool: reads repositories, **resolves dependencies**, downloads, and calls dpkg |

![The apt pipeline](diagrams/apt-flow.png)

### How Ubuntu organises repositories

| Component | Meaning |
|---|---|
| **main** | Free software supported by Canonical |
| **universe** | Free software maintained by the community |
| **restricted** | Proprietary drivers |
| **multiverse** | Software with licence or legal restrictions |

| Pocket | Meaning |
|---|---|
| `release` | The software as at release |
| `-security` | Security fixes |
| `-updates` | Other important fixes |
| `-backports` | Newer versions of some software, opt-in |

Repository locations are in `/etc/apt/sources.list` and `/etc/apt/sources.list.d/` (newer releases use the `.sources` format). **PPAs** (Personal Package Archives) are extra repositories. Packages are **signed**, and the keys that apt trusts sit under `/etc/apt/keyrings` or `/etc/apt/trusted.gpg.d`. Add third-party repositories with care, since they can replace system packages.

---

## 3. Everyday commands

| Command | What it does |
|---|---|
| `sudo apt update` | **Refresh the package index** from the repositories. Installs **nothing** |
| `apt list --upgradable` | Show what could be upgraded |
| `sudo apt upgrade` | **Install newer versions** of installed packages. **Never removes** packages or installs new ones that would need removals |
| `sudo apt full-upgrade` | Like upgrade, but **may remove or install** packages to resolve changed dependencies (`dist-upgrade` is the old name) |
| `sudo apt install pkg` | Install with dependencies. `pkg=1.2.3` for a version |
| `sudo apt remove pkg` | Remove the package, **keep its configuration files** |
| `sudo apt purge pkg` | Remove the package **and its configuration** |
| `sudo apt autoremove` | Remove dependencies that nothing needs any more (and old kernels) |
| `apt search word`, `apt show pkg` | Search, details (version, dependencies, size) |
| `apt policy pkg` | Installed and candidate versions, and which repository |
| `sudo apt-mark hold pkg` | Prevent upgrades of a package |
| `sudo apt clean` | Clear the downloaded `.deb` cache |

### `update` vs `upgrade`: the classic question

- **`apt update`** changes what apt **knows is available** (the catalogue). It does not change any installed software.
- **`apt upgrade`** changes **installed software**, using that catalogue.

Running `upgrade` **without** `update` upgrades against an **old** catalogue. `update` alone upgrades **nothing**. Typical routine: `sudo apt update && sudo apt upgrade`.

---

## 4. dpkg

| Command | Does |
|---|---|
| `sudo dpkg -i file.deb` | Install a local file. Fails if dependencies are missing (fix with `sudo apt -f install`) |
| `dpkg -l` | List installed packages (`dpkg -l \| grep name`) |
| `dpkg -L pkg` | **Files** a package installed |
| `dpkg -S /path/file` | **Which package owns** a file |
| `dpkg -s pkg` | Status and metadata |
| `dpkg -I file.deb`, `dpkg -c file.deb` | Inspect a `.deb`'s control info and contents |
| `sudo dpkg -r pkg`, `dpkg -P pkg` | Remove, purge (no dependency handling) |
| `sudo dpkg --configure -a` | Finish a broken or interrupted install |

State is tracked in `/var/lib/dpkg/status`.

### apt vs dpkg vs apt-get

| | `dpkg` | `apt-get` / `apt-cache` | `apt` |
|---|---|---|---|
| Level | Low | High | High, newer |
| Fetches and resolves dependencies | **No** | Yes | Yes |
| Meant for | Single `.deb` files | **Scripts** (stable output) | **Interactive** use (progress bars, friendlier) |

Use `apt-get` in scripts, since `apt`'s output format is not guaranteed stable.

---

## 5. Keeping a system updated, safely

- **`unattended-upgrades`** installs security updates automatically on Ubuntu servers.
- **`needrestart`** reports services still running old libraries after an update (Lesson 5.1).
- **Kernel updates** need a reboot to take effect (Lesson 1.2).
- **LTS** releases are supported for years (five standard, more with **Ubuntu Pro** and ESM), while interim releases have short support.
- **Pinning and holds** control versions. `apt-mark hold` is the simplest.
- **Repositories and snaps:** some packages on Ubuntu (for example Firefox) are installed through **snap**, and the `apt` package is a stub (Lesson 5.3).

---

## 6. Troubleshooting

| Problem | Typical fix |
|---|---|
| `Unable to locate package` | Run `apt update`. Check the repository is enabled (`universe`) |
| `Could not get lock /var/lib/dpkg/lock` | Another apt or `unattended-upgrades` is running. Wait. Do not delete the lock blindly |
| Broken dependencies | `sudo apt -f install`, `sudo dpkg --configure -a` |
| `GPG error ... NO_PUBKEY` | A repository's signing key is missing. Add the key properly, from a trusted source |
| 404 errors on update | Old release repositories moved. Check `sources.list` |
| Held packages | `apt-mark showhold` |

---

## 7. Tell it like this (about 45 seconds)

> "A `.deb` package contains files plus metadata, including its dependencies, and it comes from a signed repository. `apt` is the high-level tool: `apt update` refreshes the local index of what's available, it installs nothing, then `apt upgrade` installs newer versions of installed packages, and `apt install` resolves and fetches dependencies. Underneath, `dpkg` is the low-level tool that unpacks a single `.deb` and records the state, but it doesn't fetch dependencies. `remove` keeps config files and `purge` deletes them, and in scripts I use `apt-get` since its output is stable."

---

## 8. Self-test

<details><summary>1. <code>apt update</code> vs <code>apt upgrade</code>?</summary>Update refreshes the index. Upgrade installs newer versions of installed packages.</details>
<details><summary>2. <code>apt</code> vs <code>dpkg</code>?</summary>apt works with repositories and resolves dependencies. dpkg installs a single `.deb` and does not fetch dependencies.</details>
<details><summary>3. <code>remove</code> vs <code>purge</code>?</summary>Remove keeps configuration files. Purge deletes them too.</details>
<details><summary>4. <code>upgrade</code> vs <code>full-upgrade</code>?</summary>Upgrade never removes packages. Full-upgrade may remove or add packages to resolve dependency changes.</details>
<details><summary>5. How do you find which package owns <code>/usr/bin/ssh</code>?</summary>`dpkg -S /usr/bin/ssh`.</details>
<details><summary>6. What are main, universe, restricted, multiverse?</summary>Ubuntu repository components: Canonical-supported free, community free, proprietary drivers, restricted-licence.</details>
<details><summary>7. Why <code>apt-get</code> in scripts?</summary>Its output and behaviour are stable, whereas `apt` is designed for interactive use.</details>

## 9. Summary

`.deb` packages hold files, dependency metadata and maintainer scripts, served from signed repositories. `apt` refreshes the index (`update`), installs and upgrades with dependency resolution, and calls `dpkg` to unpack and record state. `remove` keeps config, `purge` removes it, `autoremove` clears unused dependencies. Ubuntu repositories are split into components and pockets. Use `apt-get` in scripts and reboot for kernel updates.
