# Lesson 5.3: deb/rpm vs Snap/Flatpak

> **Interview question (Q16):** "What is the difference between traditional Debian or RPM packaging and more modern approaches such as Snap or Flatpak?"
> **Priority:** High (Canonical makes Snap, so expect depth). **Reading time:** about 30 minutes.
> **Builds on:** Lesson 5.1 (shared vs static libraries). The whole question is really about **who owns the dependencies**.

## What you will be able to do after this lesson

- Describe how a `.deb` or `.rpm` package works, and its trade-offs.
- Describe how Snap and Flatpak work: bundling, sandboxing, updates.
- Compare them on dependencies, isolation, updates, distribution coupling and size.
- Say fairly when each is the right choice, including honest criticisms.

---

## 1. Start with moving house

**Traditional packages (deb, rpm)** are like renting a furnished flat from a landlord (the distribution). You bring your belongings (the app). The kitchen, plumbing and wiring (the libraries) are provided and shared by every tenant, and the landlord maintains them. It is efficient and everything fits together. But the landlord decides which furniture model is installed, and if you need a newer one than the landlord offers, you wait.

**Snap and Flatpak** are like moving with a **shipping container that holds your own furniture and appliances**. You do not depend on what the flat provides. Your things work the same in any flat. The container is walled off, so your belongings cannot wander into the neighbours' rooms. The cost: bigger removals, and if a plumbing fault affects every flat's pipes, it is **you** who has to replace your own pipes, not the landlord.

The one-sentence answer: **traditional packages share the system's libraries and are tied to one distribution release, whereas Snap and Flatpak bundle their dependencies and sandbox the app, so they work across distributions and update independently.**

![Three packaging models](diagrams/models.png)

---

## 2. Traditional packaging: `.deb` and `.rpm`

### What a package is

A package is an archive holding:
- **Files** to install (programs, libraries, config, docs).
- **Metadata**: name, version, architecture, description, and the **dependencies** (what other packages it needs).
- **Maintainer scripts** that run at install and removal: `preinst`, `postinst`, `prerm`, `postrm` in Debian; scriptlets in RPM.

| | Debian family | Red Hat and SUSE families |
|---|---|---|
| Format | `.deb` | `.rpm` |
| Low-level tool | `dpkg` | `rpm` |
| High-level tool | `apt` | `dnf` (older: `yum`), `zypper` on SUSE |
| Examples | Debian, Ubuntu, Linux Mint | Fedora, RHEL, CentOS Stream, SUSE |

The **low-level** tool installs a single file and does not fetch dependencies. The **high-level** tool reads **repositories**, resolves dependencies and downloads what is needed. (Lesson 5.2.)

### How it works

1. A **maintainer** (usually the distribution's team) packages the software for a specific release, building it against that release's libraries.
2. Packages live in a **signed repository** (checksums and GPG signatures protect integrity).
3. `apt install foo` finds `foo` and everything it needs, and installs them as **root**, scattering files into the system tree (`/usr/bin`, `/etc`, `/var`).
4. The dependencies are the **shared system libraries**, one copy each (Lesson 5.1).

### Strengths

| Strength | Why |
|---|---|
| **Deep system integration** | Services, config in `/etc`, kernel modules, drivers, and system tools all fit the distro |
| **Efficient** | One copy of each library, so small and fast to install |
| **Central security patching** | Fix a library once, and every package that uses it is fixed |
| **Reviewed and curated** | Distribution maintainers vet, patch and test |
| **Well understood** | Mature tooling, mirrors, rollback of versions through `apt`, reproducible builds possible |
| **Right for the base system** | The kernel, `systemd`, `libc`, `apt` itself cannot be a sandboxed app |

### Weaknesses

| Weakness | Why |
|---|---|
| **Tied to a distribution release** | A package built for Ubuntu 24.04 may not install on 22.04 or on Fedora. Developers must build and test per distribution and release |
| **Old versions on stable releases** | A stable release freezes versions. A new app version may wait for the next release, or be backported |
| **Dependency conflicts** | Two apps needing different versions of the same library cannot easily coexist ("dependency hell") |
| **No isolation by default** | An installed program runs with the user's full permissions, and install scripts run as root |
| **Developer burden** | One upstream app means many packages to maintain |

---

## 3. Snap

> Snap is a packaging and deployment system made by **Canonical**. A **snap** is a single, compressed, read-only filesystem image (SquashFS, `.snap`) that contains the application, the libraries it depends on, and metadata. A background service, **`snapd`**, installs, mounts, confines and updates snaps.

### How it works

- **Format:** the image is **mounted** (not unpacked) under `/snap/<name>/<revision>` and decompressed on the fly. This saves disk space but can make large applications **start more slowly**, especially at first launch.
- **Bundled dependencies:** the snap carries its own libraries. Some snaps share a common base (`core22`, `core24`) or a content snap to reduce duplication.
- **Confinement:** snaps run in a **sandbox** built on the kernel's **AppArmor**, **seccomp** filters, **cgroups** and **namespaces**. The levels are:

| Confinement | Meaning |
|---|---|
| **strict** | Fully sandboxed. Access only through declared **interfaces** (for example network, audio, removable-media). The default and preferred |
| **classic** | No sandbox, full system access. Used by developer tools that need it (for example an IDE or compiler) and needs store approval |
| **devmode** | For development: confinement violations are logged but not blocked |

- **Interfaces** (plugs and slots) grant a snap specific, mediated access to host features. Some are connected automatically, others by the user (`snap connect`).
- **Updates:** `snapd` checks for new revisions **several times a day** and installs them **automatically** in the background, as an **atomic** operation with **delta** downloads. A failed update is rolled back, and `snap revert` returns to the previous revision. Users can defer or hold refreshes (`snap refresh --hold`) and change the schedule.
- **Channels:** each snap is published on channels such as `latest/stable`, `candidate`, `beta`, `edge`, and on **tracks** for major versions. A user can follow `22/stable` to stay on one major version.
- **Store:** snaps come from the **Snap Store**. The client and runtime are open source (GPLv3), the store backend is proprietary.
- **Ubuntu Core**, Canonical's IoT operating system, is built entirely from snaps (kernel, OS and apps), with transactional updates.
- **Ubuntu uses it widely.** Snap is pre-installed on Ubuntu, and some packages, notably **Firefox** and Chromium, are delivered as snaps (the `apt` package is a thin stub that installs the snap).

### Criticisms (good to know, and to state fairly)

- **Slower first start** on large apps, because of SquashFS mounting and decompression.
- **Centralised store** controlled by Canonical; the backend is not open. Linux Mint, for example, chose not to ship snap support by default.
- **Automatic updates** can surprise users, though they can be held.
- **Many loop mounts** in `mount` output (one per snap revision), which clutters tools.
- **Confinement relies on AppArmor**, so it is weaker on distributions using SELinux as the main security module.
- **Theme and integration quirks** on the desktop.

---

## 4. Flatpak

> Flatpak is a packaging and sandboxing system for **desktop applications**, developed in the freedesktop and GNOME communities. An app is installed together with a shared **runtime** (a common set of libraries, such as the Freedesktop, GNOME or KDE runtime), and runs in a sandbox.

### How it works

- **Runtimes plus apps:** many apps share a few large runtimes, so duplication is limited.
- **Storage:** **OSTree**, a content-addressed store that **deduplicates** identical files across apps and versions.
- **Sandbox:** built on **bubblewrap** (namespaces and seccomp). Access to files, cameras, microphones and other resources is granted through **portals** (the XDG Desktop Portal), which usually ask the user at the moment of use. Permissions can be reviewed and overridden by the user.
- **Install scope:** per-user or system-wide. A user can install apps **without administrator rights**.
- **Distribution:** from **remotes**. **Flathub** is the main one, but anyone can host their own remote. No central daemon with root-owned store lock-in, and no distribution-specific build.
- **Scope:** aimed at **graphical desktop apps**. It is not for system services, drivers or the base OS.
- **Updates:** driven by the user or a software centre (`flatpak update`), not forced by a background daemon in the same way.

---

## 5. Side by side

| | **deb / rpm** | **Snap** | **Flatpak** |
|---|---|---|---|
| Dependencies | **Shared system libraries** | **Bundled** in the snap (plus a base) | **Shared runtime** plus app bundle |
| Tied to a distribution release | **Yes** | No | No |
| Sandbox | **None** by default | **Yes** (AppArmor, seccomp, cgroups) | **Yes** (bubblewrap, portals) |
| Installed by | Root | Root (via `snapd`) | User or system |
| Targets | Everything: base system, libraries, services, apps | Desktop apps, **servers**, **IoT**, services, whole OS (Ubuntu Core) | **Desktop apps** |
| Updates | When you run `apt` or `dnf` | **Automatic**, atomic, rollback | Manual or by software centre |
| Version freshness | Frozen per release | Publisher releases when ready | Publisher releases when ready |
| Disk use | Smallest | Larger | Larger, reduced by runtime sharing and deduplication |
| Start-up | Fast | Can be slower (SquashFS) | Generally fast |
| Source | Distro repositories | **Snap Store** (centralised) | **Flathub** or any remote |
| Security patching of libraries | By the distro, **one place** | By each **publisher**, per snap (bundled copies) | By the **runtime** maintainers |
| Main backer | Debian, Red Hat, SUSE | **Canonical** | freedesktop, GNOME, Red Hat community |

---

## 6. The deeper trade-off: who is responsible for security fixes?

This is the heart of the matter, and it connects directly to Lesson 5.1.

- With **deb/rpm**, the **distribution** patches `libssl` once and every package benefits. If you stay up to date, you are covered.
- With a **bundled** snap, the **publisher** must rebuild and republish the snap whenever a bundled library is fixed. Packaging tools and base snaps help, but responsibility moved from the distribution to the application's publisher.
- With **Flatpak**, the **runtime** is updated centrally and shared by many apps, which is a halfway point.

The benefit side: the app **keeps working** when the system changes, can use **newer libraries** than the distribution ships, and a vulnerability in the app is **contained** by the sandbox.

---

## 7. Which one should be used when?

| Situation | Best fit |
|---|---|
| The operating system itself, kernel, `systemd`, `libc`, system libraries | **deb / rpm** |
| Server daemons that integrate deeply with the system | **deb / rpm** (or a snap with care) |
| A developer who wants **one package for all distributions** | **Snap or Flatpak** |
| A desktop application needing a **newer version** than the distribution provides | **Snap or Flatpak** |
| An application that handles untrusted content (a web browser) and benefits from a **sandbox** | **Snap or Flatpak** |
| **IoT and appliances** needing transactional updates with rollback | **Snap** (Ubuntu Core) |
| A desktop where users install GUI apps without admin rights | **Flatpak** |

**The honest conclusion:** they are complements, not replacements. Distributions keep deb or rpm for the base system and increasingly use Snap or Flatpak for fast-moving desktop applications.

**Other formats you may be asked about:** **AppImage** is a single executable file you download and run, with no installation and no sandbox by default. **Nix** and **Guix** use a different model, with each package in its own store path for reproducibility.

---

## 8. Common misconceptions

| What people say | What is true |
|---|---|
| "Snap is Canonical's replacement for apt." | `apt` and `.deb` remain the base. Snap is added for some apps, services and Ubuntu Core. |
| "Snap and Flatpak are the same thing." | Different tools, formats, sandboxes and stores, with similar goals. |
| "Bundling means no security updates." | Updates still come, but the publisher is responsible for bundled libraries. |
| "Snaps only work on Ubuntu." | They work across many distributions that have `snapd` and `systemd`. |
| "Flatpak is for servers." | It targets desktop applications. |
| "`.deb` and `.rpm` are just archives." | They also carry dependency metadata and install scripts, and work with signed repositories. |
| "Sandboxing makes an app safe." | It limits damage, but permissions granted by the user or too broad (`classic`) reduce it. |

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

A compressed read-only SquashFS image containing the app, its libraries and metadata, mounted by `snapd` under `/snap`.
</details>

<details>
<summary>3. How are snaps confined?</summary>

AppArmor, seccomp, cgroups and namespaces, with access to host features through interfaces. Confinement levels: strict, classic, devmode.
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

Snap: slower first start, centralised proprietary store backend, automatic updates, many loop mounts. deb/rpm: tied to a release, old versions on stable releases, no isolation, one package per distribution.
</details>

<details>
<summary>7. Can the base system be a snap or Flatpak?</summary>

Not normally with Flatpak. Ubuntu Core does build the whole OS from snaps. On a standard distribution the base system stays deb or rpm.
</details>

<details>
<summary>8. How do you roll back a snap?</summary>

`snap revert name`, since snapd keeps the previous revision.
</details>

---

## 11. One-paragraph summary

Debian and RPM packages install files into the system using the distribution's shared libraries, resolved by `apt` or `dnf` from signed repositories. That gives efficiency, deep integration and central security patching, but ties packages to a distribution release and gives no isolation. Snap (Canonical) and Flatpak (freedesktop) bundle dependencies or a shared runtime, run apps in a sandbox, work across distributions, and update independently, at the cost of size, sometimes slower start-up, and shifting library security fixes to the publisher. Distributions use deb or rpm for the base system and Snap or Flatpak for fast-moving applications.

**Next:** `interview-prep.md` and `cheatsheet.md`, then Phase 8 (containers, cloud, OpenStack, WSL).
