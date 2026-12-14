# Lesson 5.3: deb/rpm vs Snap/Flatpak

> **Interview question (Q16):** "What is the difference between traditional Debian or RPM packaging and more modern approaches such as Snap or Flatpak?"
> **Priority:** High (Canonical makes Snap, so expect depth). **Reading time:** about 35 minutes.
> **Builds on:** Lesson 5.1 (shared vs static libraries) and Lesson 5.2 (apt and dpkg). The whole question is really about **who owns the dependencies**.

## What you will be able to do after this lesson

- Describe how a `.deb` or `.rpm` package works, and its trade-offs.
- Describe how Snap and Flatpak work: bundling, sandboxing, updates.
- Compare them on dependencies, isolation, updates, distribution coupling and size.
- Say fairly when each is the right choice, including honest criticisms.

---

## 1. The problem: who provides an application's libraries?

Suppose you write a photo editor. It needs about forty libraries: image formats, a graphical toolkit, encryption for its update check. You want Linux users to install it. Two very different plans are possible.

1. **The distribution provides the libraries.** Ubuntu, Fedora and the rest each build your editor against _their own_ copies of those forty libraries, for _each_ of their releases. Every application on the machine shares the same library copies (Lesson 5.1). This is **deb and rpm**.
2. **The application brings its own libraries.** You build one package containing your editor and the libraries it needs, and it runs on any distribution. This is **Snap and Flatpak**. Since such a package can do anything the user can, they also run the app inside a **sandbox**: a fenced-off area where the app sees only what it has been allowed to see.

Every difference in this lesson follows from that choice.

> **Key idea** Traditional packages share the system's libraries and are tied to one distribution release. Snap and Flatpak bundle their dependencies (or a shared runtime) and sandbox the app, so they work across distributions and update independently.

### A picture: moving house

**Traditional packages (deb, rpm)** are like renting a furnished flat from a landlord (the distribution). You bring your belongings (the app). The kitchen, plumbing and wiring (the libraries) are provided and shared by every tenant, and the landlord maintains them. It is efficient and everything fits together. But the landlord decides which model of cooker is installed, and if you need a newer one than the landlord offers, you wait.

**Snap and Flatpak** are like moving with a **shipping container that holds your own furniture and appliances**. You do not depend on what the flat provides, and your things work the same in any flat. The container is walled off, so your belongings cannot wander into the neighbours' rooms. The cost: bigger removals, and if a fault is found in a model of pipe, it is **you** who must replace the pipes in your container, not the landlord.

Where the picture breaks: the container's walls have doors. A sandboxed app can be granted access to your files, camera or network, and each granted door weakens the wall. Also, containers are not fully separate: snaps share a common **base** and Flatpak apps share **runtimes**, so not every library is duplicated.

![Three packaging models](diagrams/models.png)

Read the three boxes left to right: deb/rpm apps point at one shared set of system libraries; each snap carries its own; Flatpak apps share a runtime.

---

## 2. Traditional packaging: `.deb` and `.rpm`

### What a package is

A package is an archive holding:

- **Files** to install (programs, libraries, configuration, documentation).
- **Metadata**: name, version, architecture, description, and the **dependencies** (the other packages it needs).
- **Maintainer scripts** that run as root at install and removal: `preinst`, `postinst`, `prerm`, `postrm` in Debian; "scriptlets" in RPM.

|                 | Debian family              | Red Hat and SUSE families              |
| --------------- | -------------------------- | -------------------------------------- |
| Format          | `.deb`                     | `.rpm`                                 |
| Low-level tool  | [`dpkg`](/commands/dpkg)   | `rpm`                                  |
| High-level tool | [`apt`](/commands/apt)     | `dnf` (older: `yum`), `zypper` on SUSE |
| Examples        | Debian, Ubuntu, Linux Mint | Fedora, RHEL, CentOS Stream, SUSE      |

The **low-level** tool installs a single file and does not fetch dependencies. The **high-level** tool reads **repositories**, resolves dependencies and downloads what is needed (Lesson 5.2).

### How it works

1. A **maintainer** (usually on the distribution's team) packages the software for a specific release, building it against that release's libraries.
2. Packages live in a repository whose index is **signed**, and checksums tie every package to that signed index (Lesson 5.2).
3. `apt install foo` finds `foo` and everything it needs, and installs them as **root**, spreading files across the system tree (`/usr/bin`, `/etc`, `/var`).
4. The dependencies are the **shared system libraries**, one copy each (Lesson 5.1).

> **Try it** In the [playground](/playground), run `dpkg -L openssh-server`. The files of one package are spread across `/usr/sbin`, `/lib/systemd/system` and `/usr/share/doc`. Then run `dpkg -S /usr/sbin/sshd` to go from a file back to its package. That spreading out, recorded by dpkg, is the traditional model.

### Strengths

| Strength                      | Why                                                                                            |
| ----------------------------- | ---------------------------------------------------------------------------------------------- |
| **Deep system integration**   | Services, config in `/etc`, kernel modules, drivers, and system tools all fit the distribution |
| **Efficient**                 | One copy of each library, so small and fast to install                                         |
| **Central security patching** | Fix a library once, and every package that uses it is fixed                                    |
| **Reviewed and curated**      | Distribution maintainers vet, patch and test                                                   |
| **Well understood**           | Mature tooling, mirrors, version control through `apt`, reproducible builds possible           |
| **Right for the base system** | The kernel, `systemd`, `libc` and `apt` itself cannot be sandboxed apps                        |

### Weaknesses

| Weakness                            | Why                                                                                                                                 |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| **Tied to a distribution release**  | A package built for Ubuntu 24.04 may not install on 22.04 or on Fedora. Developers must build and test per distribution and release |
| **Old versions on stable releases** | A stable release freezes versions. A new app version may wait for the next release, or be backported                                |
| **Dependency conflicts**            | Two apps needing different versions of the same library cannot easily coexist ("dependency hell")                                   |
| **No isolation by default**         | An installed program runs with the user's full permissions, and install scripts run as root                                         |
| **Developer burden**                | One upstream app means many packages to maintain                                                                                    |

---

## 3. Snap

> Snap is a packaging and deployment system made by **Canonical**. A **snap** is a single compressed, read-only filesystem image (a `.snap` file) that contains the application, the libraries it depends on, and metadata. A background service, **`snapd`**, installs, mounts, confines and updates snaps.

Two terms first:

- **SquashFS** is a compressed, read-only filesystem stored inside a single file. A `.snap` file is a SquashFS image.
- A **loop mount** makes the kernel treat a file as if it were a disk, so its contents appear under a directory. Each installed snap revision is loop-mounted.

### How it works

- **Format:** the image is **mounted**, not unpacked, at `/snap/<name>/<revision>` (a **revision** is one numbered upload of the snap; `/snap/<name>/current` points to the active one). Files are decompressed as they are read. This saves disk space but can make large applications **start more slowly**, especially at first launch.
- **Bundled dependencies:** the snap carries its own libraries. Most snaps also use a shared **base** snap (`core22`, `core24`, a minimal Ubuntu userland) or a content snap, to reduce duplication.
- **Confinement:** snaps run in a **sandbox** built on kernel features: **AppArmor** (rules about which files and actions a program may use), **seccomp** filters (which system calls it may make), **cgroups** and **namespaces**. The levels are:

| Confinement | Meaning                                                                                                                                              |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **strict**  | Fully sandboxed. Access only through declared **interfaces** (for example `network`, `audio-playback`, `removable-media`). The default and preferred |
| **classic** | No sandbox, full system access. Used by developer tools that need it (for example an IDE or compiler), and needs approval from the store             |
| **devmode** | For development: confinement violations are logged but not blocked                                                                                   |

- **Interfaces** grant a snap specific, controlled access to the host. The snap declares a **plug** (what it wants), and the system or another snap offers a **slot** (what it provides). Some connect automatically; others need `snap connect`.
- **Channels:** each snap is published on channels written `track/risk`, such as `latest/stable`, `latest/candidate`, `latest/beta` and `latest/edge`. **Tracks** separate major versions, so a user can follow `22/stable` and stay on one major version.
- **Store:** snaps come from the **Snap Store**. The client and `snapd` are open source (GPLv3). The store's server side is proprietary.
- **Ubuntu Core**, Canonical's operating system for IoT devices, is built entirely from snaps (kernel, OS and apps), with transactional updates.
- **Ubuntu uses it widely.** Snap is pre-installed on Ubuntu, and some packages, notably **Firefox** and Chromium, are delivered as snaps (the `apt` package is a thin stub that installs the snap).

### Updates: what a refresh does

`snapd` checks the store **several times a day** and installs new revisions **automatically**, in the background.

```mermaid title="An automatic snap refresh"
flowchart LR
  A["snapd checks the store"] --> B["Download new revision, as a delta"]
  B --> C["Mount it beside the old one"]
  C --> D["Switch current to the new revision"]
  D --> E{"Every step succeeded?"}
  E -->|yes| F["Keep it"]
  E -->|no| G["Roll back to the old revision"]
```

1. **Delta** downloads send only what changed since your revision.
2. The new revision is mounted **next to** the old one, which stays on disk.
3. The switch is **atomic**: the app is either fully on the old revision or fully on the new one, never half-updated.
4. If a step fails, for example the snap's install hook or one of its services fails to start, snapd undoes the change and the old revision stays active. You can also go back by hand with `snap revert <name>`.

Users can delay updates (`snap refresh --hold`) and change the update schedule.

> **Try it** On a real Ubuntu machine, run [`snap`](/commands/snap) `list` to see installed snaps with their revision, tracking channel and publisher. Then run [`findmnt`](/commands/findmnt) `-t squashfs`: every line is a loop-mounted snap revision under `/snap`. (Snaps are not modelled in the playground.)

### Criticisms (good to know, and to state fairly)

- **Slower first start** on large apps, because of SquashFS mounting and decompression.
- **Centralised store** controlled by Canonical, whose server side is not open. Linux Mint, for example, chose not to ship snap support by default.
- **Automatic updates** can surprise users, though they can be held.
- **Many loop mounts** in `mount` output (one per snap revision), which clutters tools.
- **Confinement relies on AppArmor**, so it is weaker on distributions that use SELinux as their main security module.
- **Theme and integration quirks** on the desktop.

---

## 4. Flatpak

> Flatpak is a packaging and sandboxing system for **desktop applications**, developed in the freedesktop and GNOME communities. An app is installed together with a shared **runtime** and runs in a sandbox.

Terms first:

- A **runtime** is a large, shared set of libraries, such as the Freedesktop, GNOME or KDE runtime. Apps are built against a runtime, and many apps share one.
- **OSTree** is a storage system that keeps files by their content, so identical files are stored only once, even across different apps and versions.
- **bubblewrap** is a small tool that starts a program inside new namespaces with a restricted view of the system. It is Flatpak's sandbox.
- A **portal** (XDG Desktop Portal) is a trusted desktop service that acts on behalf of a sandboxed app. When the app wants to open a file, the portal shows _you_ the file chooser, and the app receives only the file you picked.

### How it works

- **Runtimes plus apps:** many apps share a few large runtimes, so duplication is limited.
- **Storage:** OSTree **deduplicates** identical files across apps and versions.
- **Sandbox:** built on bubblewrap (namespaces and seccomp). Access to files, cameras, microphones and other resources goes through **portals**, which usually ask the user at the moment of use. Users can review and override an app's permissions.
- **Install scope:** per-user or system-wide. A user can install apps **without administrator rights**.
- **Distribution:** from **remotes** (repositories). **Flathub** is the main one, but anyone can host their own. There is no single store that everyone must use, and no distribution-specific build.
- **Scope:** **graphical desktop apps**. It is not for system services, drivers or the base OS.
- **Updates:** run by the user or a software centre (`flatpak update`), not forced by a background daemon in the same way as snaps.

Apps are named in reverse domain style. On a real machine, `flatpak install flathub org.gimp.GIMP` installs GIMP from Flathub, `flatpak run org.gimp.GIMP` starts it, and `flatpak list` shows apps and runtimes.

---

## 5. Side by side

|                                | **deb / rpm**                                      | **Snap**                                                             | **Flatpak**                                                                 |
| ------------------------------ | -------------------------------------------------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Dependencies                   | **Shared system libraries**                        | **Bundled** in the snap (plus a base)                                | **Shared runtime** plus app bundle                                          |
| Tied to a distribution release | **Yes**                                            | No                                                                   | No                                                                          |
| Sandbox                        | **None** by default                                | **Yes** (AppArmor, seccomp, cgroups)                                 | **Yes** (bubblewrap, portals)                                               |
| Installed by                   | Root                                               | Root (via `snapd`)                                                   | User or system                                                              |
| Targets                        | Everything: base system, libraries, services, apps | Desktop apps, **servers**, **IoT**, services, whole OS (Ubuntu Core) | **Desktop apps**                                                            |
| Updates                        | When you run `apt` or `dnf`                        | **Automatic**, atomic, rollback                                      | Manual or by software centre                                                |
| Version freshness              | Frozen per release                                 | Publisher releases when ready                                        | Publisher releases when ready                                               |
| Disk use                       | Smallest                                           | Larger                                                               | Larger, reduced by runtime sharing and deduplication                        |
| Start-up                       | Fast                                               | Can be slower (SquashFS)                                             | Generally fast                                                              |
| Source                         | Distribution repositories                          | **Snap Store** (centralised)                                         | **Flathub** or any remote                                                   |
| Security patching of libraries | By the distribution, **one place**                 | By each **publisher**, per snap (bundled copies)                     | By the **runtime** maintainers, plus the app publisher for anything bundled |
| Main backer                    | Debian, Red Hat, SUSE                              | **Canonical**                                                        | freedesktop, GNOME, Red Hat community                                       |

---

## 6. The deeper trade-off: who is responsible for security fixes?

This is the heart of the matter, and it connects directly to Lesson 5.1. Follow one bug through each model:

```mermaid title="A bug is found in libssl: who ships the fix?"
flowchart LR
  B["Bug in libssl"] --> D1["deb/rpm: distribution rebuilds one package"]
  D1 --> D2["apt upgrade fixes every app at once"]
  B --> S1["Snap: each publisher rebuilds its own snap"]
  S1 --> S2["Each app is fixed when its snap is refreshed"]
  B --> F1["Flatpak: runtime maintainers update the runtime"]
  F1 --> F2["flatpak update fixes every app on that runtime"]
```

- With **deb/rpm**, the **distribution** patches `libssl` once and every package benefits. If you stay up to date, you are covered.
- With a **bundled** snap, the **publisher** must rebuild and republish the snap whenever a bundled library is fixed. Build tools and base snaps help, but responsibility has moved from the distribution to the application's publisher.
- With **Flatpak**, the **runtime** is updated centrally and shared by many apps, a halfway point. Libraries an app bundles beyond the runtime are still its publisher's job.

The benefit side: the app **keeps working** when the system changes, can use **newer libraries** than the distribution ships, and a compromised app is **contained** by the sandbox.

> **Common mistake** Saying "bundled apps never get security updates". They do. The difference is _who_ produces them and _how many times_: once by the distribution, or once per app by each publisher.

---

## 7. Which one should be used when?

| Situation                                                                                     | Best fit                             |
| --------------------------------------------------------------------------------------------- | ------------------------------------ |
| The operating system itself: kernel, `systemd`, `libc`, system libraries                      | **deb / rpm**                        |
| Server daemons that integrate deeply with the system                                          | **deb / rpm** (or a snap, with care) |
| A developer who wants **one package for all distributions**                                   | **Snap or Flatpak**                  |
| A desktop application needing a **newer version** than the distribution provides              | **Snap or Flatpak**                  |
| An application that handles untrusted content (a web browser) and benefits from a **sandbox** | **Snap or Flatpak**                  |
| **IoT and appliances** needing transactional updates with rollback                            | **Snap** (Ubuntu Core)               |
| A desktop where users install GUI apps without admin rights                                   | **Flatpak**                          |

**The honest conclusion:** they are complements, not replacements. Distributions keep deb or rpm for the base system and increasingly use Snap or Flatpak for fast-moving desktop applications.

**Other formats you may be asked about:** **AppImage** is a single executable file you download and run, with no installation and no sandbox by default. **Nix** and **Guix** use a different model, with each package in its own store path for reproducibility.

---

## 8. Common misconceptions

| What people say                            | What is true                                                                                |
| ------------------------------------------ | ------------------------------------------------------------------------------------------- |
| "Snap is Canonical's replacement for apt." | `apt` and `.deb` remain the base. Snap is added for some apps, services and Ubuntu Core.    |
| "Snap and Flatpak are the same thing."     | Different tools, formats, sandboxes and stores, with similar goals.                         |
| "Bundling means no security updates."      | Updates still come, but the publisher is responsible for bundled libraries.                 |
| "Snaps only work on Ubuntu."               | They work across many distributions that have `snapd` and `systemd`.                        |
| "Flatpak is for servers."                  | It targets desktop applications.                                                            |
| "`.deb` and `.rpm` are just archives."     | They also carry dependency metadata and install scripts, and work with signed repositories. |
| "Sandboxing makes an app safe."            | It limits damage, but permissions granted by the user, or too broad (`classic`), reduce it. |

---

## 9. Tell it like this

**Step 1. The one-sentence difference (20 seconds).**

> "Traditional `.deb` and `.rpm` packages rely on the system's shared libraries and are built for a specific distribution release. Snap and Flatpak bundle their own dependencies or runtime and run in a sandbox, so they work across distributions and update independently of the OS."

**Step 2. Traditional packaging (25 seconds).**

> "With a deb or rpm, `apt` or `dnf` resolves dependencies from a distribution repository and installs files into the system as root. It's efficient, one copy of each library, security fixes are applied centrally by the distribution, and it's what you need for the base system. The downsides are that packages are tied to a release, versions on stable releases get old, and there's no isolation."

**Step 3. Snap and Flatpak (35 seconds).**

> "A snap is a compressed read-only image containing the app and its libraries, managed by `snapd`. It's confined using AppArmor, seccomp and cgroups, updates automatically and atomically with rollback, and is published on channels. Flatpak is similar for desktop apps: the app plus a shared runtime, sandboxed with bubblewrap, with portals for access to files and devices, and distributed from remotes such as Flathub. Developers build once for all distributions, and users get newer versions and isolation."

**Step 4. The trade-off (20 seconds).**

> "The trade-off is that bundled libraries mean the publisher, not the distribution, must ship security fixes, and the packages are larger and sometimes slower to start. So distributions keep deb or rpm for the system itself and use Snap or Flatpak for applications, and on Ubuntu, for example, Firefox is delivered as a snap."

Total: about 100 seconds.

---

## 10. Self-test

<details>
<summary>1. What is the core difference between deb/rpm and Snap/Flatpak?</summary>

deb/rpm use shared system libraries and are tied to a distribution release. Snap and Flatpak bundle their dependencies (or a runtime) and sandbox the app, so they run across distributions.
</details>

<details>
<summary>2. What is a snap physically?</summary>

A compressed read-only SquashFS image containing the app, its libraries and metadata, loop-mounted by `snapd` under `/snap/<name>/<revision>`.
</details>

<details>
<summary>3. How are snaps confined?</summary>

AppArmor, seccomp, cgroups and namespaces, with access to host features through interfaces (plugs and slots). Confinement levels: strict, classic, devmode.
</details>

<details>
<summary>4. How does Flatpak sandbox apps and store files?</summary>

bubblewrap for sandboxing, portals for controlled access, and OSTree for deduplicated storage, with shared runtimes.
</details>

<details>
<summary>5. Who patches a vulnerable library in each model?</summary>

deb/rpm: the distribution, once. Snap: the snap publisher, per snap. Flatpak: the runtime maintainers for the shared runtime, and the app publisher for anything it bundles.
</details>

<details>
<summary>6. Name two criticisms of Snap and one of deb/rpm.</summary>

Snap: slower first start, a centralised store with a proprietary server side, automatic updates, many loop mounts. deb/rpm: tied to a release, old versions on stable releases, no isolation, one package per distribution.
</details>

<details>
<summary>7. Can the base system be a snap or Flatpak?</summary>

Not with Flatpak, which runs desktop apps on top of an existing system. Ubuntu Core does build the whole OS from snaps. On a standard distribution the base system stays deb or rpm.
</details>

<details>
<summary>8. How do you roll back a snap?</summary>

`snap revert name`, since snapd keeps the previous revision on disk.
</details>

<details>
<summary>9. A server runs nginx from apt and a monitoring agent as a snap. A critical OpenSSL fix is released and you run <code>sudo apt upgrade</code>. Which of the two is fixed?</summary>

nginx, once you restart it (Lesson 5.1). The snap does not use the system's OpenSSL: its libraries come from the snap itself or its base snap, so it is fixed only when a rebuilt revision arrives through a snap refresh.
</details>

<details>
<summary>10. A user runs <code>sudo apt install firefox</code> on Ubuntu, then finds Firefox under <code>/snap</code>. What happened?</summary>

On current Ubuntu, the `firefox` deb is a transitional stub whose job is to install the Firefox snap. apt ran, but the browser itself is a snap.
</details>

<details>
<summary>11. A strictly confined snap cannot read a USB stick. What is blocking it, and how is access granted?</summary>

Confinement: the snap's `removable-media` interface is not connected, and it is not connected automatically. An administrator grants it with `sudo snap connect <snap>:removable-media`.
</details>

---

## 11. One-paragraph summary

Debian and RPM packages install files into the system using the distribution's shared libraries, resolved by `apt` or `dnf` from signed repositories. That gives efficiency, deep integration and central security patching, but ties packages to a distribution release and gives no isolation. Snap (Canonical) and Flatpak (freedesktop) bundle dependencies or a shared runtime, run apps in a sandbox, work across distributions, and update independently, at the cost of size, sometimes slower start-up, and shifting library security fixes to the publisher. Distributions use deb or rpm for the base system and Snap or Flatpak for fast-moving applications.

**Next:** `interview-prep.md` and `cheatsheet.md`, then Phase 8 (containers, cloud, OpenStack, WSL).
