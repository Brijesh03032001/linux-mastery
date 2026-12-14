# Lesson 5.2: apt and dpkg Basics

> **Syllabus topic 13 (packages).** Repositories, `apt update` versus `apt upgrade`, `apt` versus `dpkg`, and `.deb` metadata and dependencies. Supports Q16.
> **Priority:** Medium. **Reading time:** about 30 minutes.

## What you will be able to do after this lesson

- Explain a repository, a package, and dependencies.
- Explain `apt update` vs `upgrade` vs `full-upgrade`, and `remove` vs `purge`.
- Explain `apt` vs `dpkg` vs `apt-get`.
- Describe how Ubuntu organises repositories (components and pockets), and how apt knows a downloaded package is genuine.
- Find out which package owns a file, what a package installed, and which version would be installed.

---

## 1. The problem a package manager solves

Imagine installing software by hand. You download an archive from a website, unpack it, and copy files into `/usr/bin` and `/etc`. Now ask yourself:

- Was the download genuine, or did someone tamper with it on the way?
- It needs three other libraries. Which ones? Which versions? Are they installed?
- Six months later a security fix comes out. How do you even know?
- You want to remove it. Which of the files in `/usr/bin` were its files?

A **package manager** answers all four. On Debian and Ubuntu it comes in two layers: **`dpkg`**, which installs and tracks individual packages, and **`apt`**, which finds, downloads, verifies and orders them.

### An app store with a catalogue

An **app store** keeps a **catalogue** of what is available. Before you install, you refresh the catalogue ("what's new?"). Installing an app may also need **other apps it depends on**, which the store fetches for you. Finally, something installs the files and keeps a record of what is on your phone.

| App store                                                   | Debian/Ubuntu                     |
| ----------------------------------------------------------- | --------------------------------- |
| The store's shelves                                         | **Repositories** (remote servers) |
| The catalogue on your phone                                 | The **package index**             |
| The store app that refreshes, finds dependencies, downloads | **`apt`**                         |
| The installer that unpacks and records                      | **`dpkg`**                        |

Where the picture breaks: a phone's store installs each app as a sealed bundle. A Debian package instead spreads its files into the shared system directories and shares libraries with every other package. That is efficient, and it is why dependencies matter so much here (Lessons 5.1 and 5.3).

---

## 2. The pieces

| Term                   | Meaning                                                                                                                                                                                                                      |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Package**            | A `.deb` file: the program's files, plus **metadata** (name, version, architecture, **dependencies**, description), plus **maintainer scripts**                                                                              |
| **Maintainer scripts** | Small scripts the package runs at install and removal: `preinst`, `postinst` (before and after install), `prerm`, `postrm` (before and after removal). For example, a `postinst` may create a system user or start a service |
| **Dependency**         | Another package this one needs. `Depends` (required), `Recommends` (installed by default, but optional), `Suggests` (only a hint), `Conflicts` (cannot be installed together)                                                |
| **Repository**         | A server holding packages and an **index** of them. The index is **signed**, so apt can check it is genuine (section 3)                                                                                                      |
| **Index**              | Your local copy of the catalogue, stored in `/var/lib/apt/lists/`                                                                                                                                                            |
| **dpkg**               | The low-level tool that installs, removes and queries **single `.deb` packages**. It checks dependencies but **never fetches** them                                                                                          |
| **apt**                | The high-level tool: reads repositories, **resolves dependencies**, downloads, verifies, and calls `dpkg`                                                                                                                    |

![The apt pipeline](diagrams/apt-flow.png)

Read the picture top to bottom: the sources list says _where_ to look, `apt update` fills the local index, `apt install` and `apt upgrade` use the index to fetch packages, and `dpkg` unpacks them and records the result.

### Reading a package's version

Ubuntu versions look odd at first. Take `1:8.9p1-3ubuntu0.6`, a version of the SSH server:

| Part             | Here         | Meaning                                                                                                          |
| ---------------- | ------------ | ---------------------------------------------------------------------------------------------------------------- |
| Epoch            | `1:`         | A rarely used override. A higher epoch always counts as newer                                                    |
| Upstream version | `8.9p1`      | The version released by the software's own authors (OpenSSH 8.9p1)                                               |
| Revision         | `3ubuntu0.6` | The packaging revision: Debian's revision `3`, then Ubuntu's changes. Security fixes usually bump only this part |

So when a security update arrives, the upstream number often stays the same. Ubuntu **backports** the fix into the version it already ships, instead of jumping to a new upstream release.

---

## 3. Where packages come from

### The sources list

apt reads its list of repositories from `/etc/apt/sources.list` and the files in `/etc/apt/sources.list.d/`. A classic line looks like this:

```text
deb http://archive.ubuntu.com/ubuntu jammy-updates main restricted universe multiverse
```

Read it left to right:

1. `deb`: this repository holds binary packages (`deb-src` would mean source code).
2. The **URL** of the archive.
3. The **suite**: the release's code name (`jammy` is Ubuntu 22.04, `noble` is 24.04) plus a **pocket** (`-updates`).
4. The **components** to use.

Ubuntu 24.04 stores the same information in a newer format, in `/etc/apt/sources.list.d/ubuntu.sources`, with one field per line (`Types:`, `URIs:`, `Suites:`, `Components:`, `Signed-By:`).

> **Try it** In the [playground](/playground), run [`cat`](/commands/cat) `/etc/apt/sources.list`. Find the three suites (`jammy`, `jammy-updates`, `jammy-security`) and the four components on each line.

### How Ubuntu organises repositories

| Component      | Meaning                                     |
| -------------- | ------------------------------------------- |
| **main**       | Free software supported by Canonical        |
| **universe**   | Free software maintained by the community   |
| **restricted** | Proprietary drivers for devices             |
| **multiverse** | Software with licence or legal restrictions |

| Pocket                            | Meaning                                                  |
| --------------------------------- | -------------------------------------------------------- |
| release (no suffix, e.g. `jammy`) | The software as at release day. Never changes afterwards |
| `-security`                       | Security fixes                                           |
| `-updates`                        | Other important bug fixes                                |
| `-backports`                      | Newer versions of some software, opt-in                  |

**PPAs** (Personal Package Archives) are extra repositories hosted on Launchpad by individuals or teams. Any third-party repository can replace system packages, and its maintainer scripts run as root, so add one only if you trust its owner.

### How apt knows a package is genuine

Mirrors are run by many organisations, and downloads cross the open internet. So apt does not trust the network. It trusts **one signature** and a chain of **checksums** (a checksum is a short fingerprint of a file's exact contents; change one byte and it changes).

```mermaid title="The chain of trust behind apt install"
flowchart TD
  K["Ubuntu archive key, already on your machine"] -->|verifies signature of| R["InRelease file"]
  R -->|lists checksum of| P["Packages index"]
  P -->|lists checksum of| D["each .deb file"]
  D -->|checksum matches| I["dpkg installs it"]
```

Step by step:

1. Your machine already holds the Ubuntu archive's **public key** (shipped in the `ubuntu-keyring` package).
2. `apt update` downloads the repository's **`InRelease`** file, which is **signed** with the archive's private key. apt checks the signature with the public key.
3. `InRelease` lists the checksum of each **`Packages`** index. apt downloads the indexes and checks them.
4. Each entry in `Packages` lists the checksum of its **`.deb`** file.
5. When you install, apt downloads the `.deb` and checks its checksum before handing it to `dpkg`.

A tampered file breaks the chain at the first checksum that does not match, and apt refuses it.

> **Key idea** The individual `.deb` files are usually not signed. The repository's index is. One signature, verified against a key you already trust, protects every package through a chain of checksums.

Keys for third-party repositories belong in `/etc/apt/keyrings/`, referenced by `signed-by=` (or `Signed-By:`) in that repository's entry, so the key is trusted **only for that repository**. Keys in `/etc/apt/trusted.gpg.d/` are trusted for **every** repository.

> **Common mistake** Following an old guide that uses `apt-key add`. That command is deprecated: it puts the key in the global keyring, so the third-party key could vouch for packages claiming to come from any repository. Use `/etc/apt/keyrings/` with `signed-by=` instead.

---

## 4. Everyday commands

| Command                           | What it does                                                                                                                                                                                  |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sudo apt update`                 | **Refresh the package index** from the repositories. Installs **nothing**                                                                                                                     |
| `apt list --upgradable`           | Show what could be upgraded                                                                                                                                                                   |
| `sudo apt upgrade`                | **Install newer versions** of installed packages. May install **new** packages a newer version depends on, but **never removes** a package. An upgrade that would need a removal is held back |
| `sudo apt full-upgrade`           | Like upgrade, but **may also remove** packages to resolve changed dependencies (`dist-upgrade` is the old name)                                                                               |
| `sudo apt install pkg`            | Install with dependencies. `pkg=1.2.3` for a specific version                                                                                                                                 |
| `sudo apt remove pkg`             | Remove the package, **keep its configuration files**                                                                                                                                          |
| `sudo apt purge pkg`              | Remove the package **and its configuration**                                                                                                                                                  |
| `sudo apt autoremove`             | Remove dependencies that nothing needs any more (and old kernels)                                                                                                                             |
| `apt search word`, `apt show pkg` | Search, details (version, dependencies, size)                                                                                                                                                 |
| `apt policy pkg`                  | Installed and candidate versions, and which repository each comes from                                                                                                                        |
| `sudo apt-mark hold pkg`          | Prevent upgrades of a package                                                                                                                                                                 |
| `sudo apt clean`                  | Clear the downloaded `.deb` cache in `/var/cache/apt/archives/`                                                                                                                               |

All of these use [`apt`](/commands/apt). Anything that changes the system needs [`sudo`](/commands/sudo).

> **Common mistake** Running `apt install` without `sudo`. apt cannot take the package-system lock, and stops with an error ending in `are you root?`. Nothing was changed. Run it again with `sudo`.

### `update` vs `upgrade`: the classic question

- **`apt update`** changes what apt **knows is available** (the catalogue). It does not change any installed software.
- **`apt upgrade`** changes **installed software**, using that catalogue.

Running `upgrade` **without** `update` upgrades against an **old** catalogue. `update` alone upgrades **nothing**. The typical routine is `sudo apt update && sudo apt upgrade` (the `&&` runs the second command only if the first succeeded).

When you run `sudo apt update`, each repository file gets a line. `Hit:` means apt's copy was already current, and `Get:` means a newer index was downloaded. `Err:` lines mean a download failed. The run ends with a summary such as "12 packages can be upgraded. Run 'apt list --upgradable' to see them." (or "All packages are up to date.").

### A worked example: is an update waiting?

`apt policy` answers "what do I have, and what would I get?":

```bash
$ apt policy openssh-server
openssh-server:
  Installed: 1:8.9p1-3ubuntu0.6
  Candidate: 1:8.9p1-3ubuntu0.10
  Version table:
     1:8.9p1-3ubuntu0.10 500
        500 http://archive.ubuntu.com/ubuntu jammy-updates/main amd64 Packages
        500 http://security.ubuntu.com/ubuntu jammy-security/main amd64 Packages
 *** 1:8.9p1-3ubuntu0.6 100
        100 /var/lib/dpkg/status
     1:8.9p1-3 500
        500 http://archive.ubuntu.com/ubuntu jammy/main amd64 Packages
```

(Version numbers here are examples. Yours will differ.)

1. **Installed** is what you have now. **Candidate** is what `apt install` or `apt upgrade` would give you. They differ, so an update is waiting.
2. The **version table** lists every version apt knows, with the repositories offering it. `***` marks the installed one.
3. The numbers `500` and `100` are **priorities**. apt picks the highest version among the highest-priority sources. `100` is the entry for what is already installed (`/var/lib/dpkg/status`).
4. The candidate comes from `jammy-security`: it is a security fix.

> **Try it** In the [playground](/playground), run `apt policy openssh-server`. The playground has no package archive, so Installed and Candidate are the same. Then run `apt list --installed` to see every installed package with its version.

---

## 5. dpkg, the layer underneath

| Command                                | Does                                                                                                                                 |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `sudo dpkg -i file.deb`                | Install a local file. If a dependency is missing, the package is unpacked but left **unconfigured** (fix with `sudo apt -f install`) |
| `dpkg -l`                              | List installed packages (`dpkg -l \| grep name`, or `dpkg -l 'pattern*'`)                                                            |
| `dpkg -L pkg`                          | **Files** a package installed                                                                                                        |
| `dpkg -S /path/file`                   | **Which package owns** a file                                                                                                        |
| `dpkg -s pkg`                          | Status and metadata                                                                                                                  |
| `dpkg -I file.deb`, `dpkg -c file.deb` | Inspect a `.deb`'s control information and its file list                                                                             |
| `sudo dpkg -r pkg`, `sudo dpkg -P pkg` | Remove, purge. Refuses if another installed package depends on it, and never removes anything else for you                           |
| `sudo dpkg --configure -a`             | Finish configuring packages left half-done by an interrupted install                                                                 |

dpkg records everything in `/var/lib/dpkg/status`. All of these use [`dpkg`](/commands/dpkg).

### Worked example: from a file to its package and back

```bash
$ dpkg -S /usr/bin/ssh
openssh-client: /usr/bin/ssh
```

The `ssh` program belongs to the package `openssh-client`. Going the other way, `dpkg -L openssh-client` lists every file that package installed.

`dpkg -l` shows two letters at the start of each line. The first is what you **asked for**, the second what is **actually there**:

| Letters | Meaning                                                                                                    |
| ------- | ---------------------------------------------------------------------------------------------------------- |
| `ii`    | Desired: install. Status: installed. The healthy state                                                     |
| `rc`    | Desired: remove. Status: only **config files** remain. You removed it but did not purge it                 |
| `iU`    | Desired: install. Status: unpacked but not configured, typically after `dpkg -i` with missing dependencies |

> **Try it** In the [playground](/playground), run `dpkg -S /usr/sbin/sshd`, then `dpkg -L openssh-server`, then `dpkg -l openssh-server`. The first line of the package entry starts with `ii`.

### Installing a downloaded `.deb`

Prefer `sudo apt install ./file.deb`. The `./` tells apt this is a file, not a package name, and apt then fetches any missing dependencies from the repositories. With `sudo dpkg -i file.deb` you must repair missing dependencies afterwards with `sudo apt -f install`.

### apt vs dpkg vs apt-get

|                                   | `dpkg`              | `apt-get` / `apt-cache`     | `apt`                                                   |
| --------------------------------- | ------------------- | --------------------------- | ------------------------------------------------------- |
| Level                             | Low                 | High                        | High, newer                                             |
| Fetches and resolves dependencies | **No**              | Yes                         | Yes                                                     |
| Meant for                         | Single `.deb` files | **Scripts** (stable output) | **Interactive** use (progress bar, colours, friendlier) |

Use `apt-get` in scripts, since `apt`'s output format may change between versions. apt says so itself: when its output goes into a pipe, it prints `WARNING: apt does not have a stable CLI interface. Use with caution in scripts.`

### What `apt install` does, in order

1. Work out every package needed (the dependencies, and theirs).
2. Show the plan and, if it changes anything beyond what you named, ask for confirmation.
3. Download the `.deb` files into `/var/cache/apt/archives/` and check their checksums.
4. Call `dpkg` to **unpack** each package (running `preinst`) and then **configure** it (running `postinst`).
5. Run **triggers**: jobs that packages share, such as rebuilding the library cache with `ldconfig` (Lesson 5.1) or the manual-page index.
6. Record the new state in `/var/lib/dpkg/status`.

---

## 6. Keeping a system updated, safely

- **`unattended-upgrades`** installs security updates automatically. It is enabled by default on Ubuntu.
- **`needrestart`** reports services still running old libraries after an update (Lesson 5.1).
- **Kernel updates** need a reboot to take effect, because the running kernel cannot be swapped (Lesson 1.2).
- **LTS** (long-term support) releases get five years of standard support, and more with **Ubuntu Pro** (Expanded Security Maintenance). Interim releases are supported for nine months.
- **Pinning and holds** control versions. `apt-mark hold` is the simplest.
- **Repositories and snaps:** some packages on Ubuntu (for example Firefox) are delivered through **snap**, and the `apt` package is a stub that installs the snap (Lesson 5.3).

---

## 7. Troubleshooting

| Problem                                          | Typical fix                                                                                                                                                  |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `E: Unable to locate package`                    | Run `sudo apt update`. Check the name, and that the component (for example `universe`) is enabled                                                            |
| `Could not get lock /var/lib/dpkg/lock-frontend` | Another apt, or `unattended-upgrades`, is running. The message names the process. Wait for it. Never delete the lock file                                    |
| Broken dependencies, half-installed packages     | `sudo apt -f install`, then `sudo dpkg --configure -a`                                                                                                       |
| `GPG error ... NO_PUBKEY`                        | apt cannot verify a repository's `InRelease`, because its signing key is missing. Get the key from the repository's owner and reference it with `signed-by=` |
| 404 errors on update                             | The release reached end of life and its repositories moved to `old-releases.ubuntu.com`. Upgrade the release, or point the sources there                     |
| Packages "kept back"                             | An upgrade needs a removal or a new package. Read the plan, then use `sudo apt full-upgrade` if it is acceptable. List holds with `apt-mark showhold`        |

---

## 8. Tell it like this (about 45 seconds)

> "A `.deb` package contains files plus metadata, including its dependencies, and it comes from a repository whose index is signed, so apt can verify every download. `apt` is the high-level tool: `apt update` refreshes the local index of what's available, it installs nothing, then `apt upgrade` installs newer versions of installed packages, and `apt install` resolves and fetches dependencies. Underneath, `dpkg` is the low-level tool that unpacks a single `.deb` and records the state, but it doesn't fetch dependencies. `remove` keeps config files and `purge` deletes them, and in scripts I use `apt-get` since its output is stable."

---

## 9. Self-test

<details>
<summary>1. <code>apt update</code> vs <code>apt upgrade</code>?</summary>

`update` refreshes the index of available packages and installs nothing. `upgrade` installs newer versions of installed packages, using that index.
</details>

<details>
<summary>2. <code>apt</code> vs <code>dpkg</code>?</summary>

apt works with repositories, resolves and downloads dependencies, and calls dpkg. dpkg installs a single `.deb`, records state, and does not fetch dependencies.
</details>

<details>
<summary>3. <code>remove</code> vs <code>purge</code>?</summary>

`remove` keeps configuration files. `purge` deletes them too.
</details>

<details>
<summary>4. <code>upgrade</code> vs <code>full-upgrade</code>?</summary>

`upgrade` never removes packages (it may add new dependencies, and holds back upgrades that would need a removal). `full-upgrade` may also remove packages to resolve dependency changes.
</details>

<details>
<summary>5. How do you find which package owns <code>/usr/bin/ssh</code>?</summary>

`dpkg -S /usr/bin/ssh`, which answers `openssh-client`.
</details>

<details>
<summary>6. What are main, universe, restricted, multiverse?</summary>

Ubuntu's repository components: free software supported by Canonical, free software maintained by the community, proprietary drivers, and software with licence or legal restrictions.
</details>

<details>
<summary>7. Why <code>apt-get</code> in scripts?</summary>

Its output and behaviour are stable, whereas `apt` is designed for interactive use and its output may change.
</details>

<details>
<summary>8. <code>dpkg -l</code> shows <code>rc</code> at the start of a package's line. What happened, and how do you clean it up?</summary>

The package was removed (`r`) but its configuration files remain (`c`): someone used `remove`, not `purge`. `sudo apt purge pkg` deletes the leftover configuration.
</details>

<details>
<summary>9. A colleague ran <code>sudo dpkg -i tool.deb</code> and got "dependency problems". What state is the package in, and what should they run?</summary>

It is unpacked but not configured, because dpkg does not fetch dependencies. `sudo apt -f install` downloads the missing dependencies and finishes the job. Next time, `sudo apt install ./tool.deb` does it in one step.
</details>

<details>
<summary>10. apt downloaded a <code>.deb</code> from a mirror run by a stranger. Why can it still trust the file?</summary>

Because of the chain: the `InRelease` file is signed with the Ubuntu archive key already on the machine, it lists the checksum of the `Packages` index, and that index lists the checksum of the `.deb`. A changed file would not match its checksum, and apt would reject it.
</details>

## 10. Summary

`.deb` packages hold files, dependency metadata and maintainer scripts, and come from repositories whose signed index lets apt verify every download through a chain of checksums. `apt` refreshes the index (`update`), installs and upgrades with dependency resolution, and calls `dpkg` to unpack and record state. `remove` keeps config, `purge` removes it, `autoremove` clears unused dependencies. Ubuntu repositories are split into components and pockets. Use `dpkg -S` and `dpkg -L` to map files to packages, `apt policy` to compare installed and candidate versions, `apt-get` in scripts, and reboot for kernel updates.
