# Cheat Sheet: deb/rpm vs Snap/Flatpak (Q16)

## The answer in one line

**deb/rpm: shared system libraries, tied to a distro release, central security fixes. Snap/Flatpak: bundled dependencies or runtime, sandboxed, cross-distribution, independent updates.**

![Three packaging models](diagrams/models.png)

## Comparison

|                        | deb / rpm                | Snap                                       | Flatpak                                      |
| ---------------------- | ------------------------ | ------------------------------------------ | -------------------------------------------- |
| Dependencies           | Shared system libs       | Bundled (+ base snap)                      | Shared runtime + app                         |
| Tied to distro release | Yes                      | No                                         | No                                           |
| Sandbox                | None                     | AppArmor, seccomp, cgroups, namespaces     | bubblewrap + portals                         |
| Installed by           | root                     | root via `snapd`                           | user or system                               |
| Targets                | Everything incl. base OS | Apps, servers, IoT, whole OS (Ubuntu Core) | Desktop apps                                 |
| Updates                | When you run apt/dnf     | Automatic, atomic, rollback                | Manual or software centre                    |
| Source                 | Distro repo              | Snap Store                                 | Flathub or any remote                        |
| Library patching       | Distro, once             | Publisher, per snap                        | Runtime maintainers (+ publisher for extras) |
| Size                   | Smallest                 | Larger                                     | Larger (dedup by OSTree)                     |
| Start-up               | Fast                     | Can be slower (SquashFS)                   | Generally fast                               |
| Backer                 | Debian, Red Hat, SUSE    | Canonical                                  | freedesktop, GNOME                           |

## Terms

| Term              | Meaning                                                                 |
| ----------------- | ----------------------------------------------------------------------- |
| SquashFS          | Compressed read-only filesystem in one file (a `.snap`)                 |
| Loop mount        | Kernel mounts a file as if it were a disk                               |
| Revision          | One numbered upload of a snap: `/snap/<name>/<rev>`, `current` = active |
| Base snap         | Shared minimal userland (`core22`, `core24`)                            |
| Interface         | Granted access: snap **plug** connects to a **slot**                    |
| Channel           | `track/risk`: `latest/stable`, `22/stable`, `latest/edge`               |
| Runtime (Flatpak) | Shared library set (Freedesktop, GNOME, KDE)                            |
| OSTree            | Content-addressed store; identical files kept once                      |
| bubblewrap        | Flatpak's namespace sandbox                                             |
| Portal            | Desktop service that acts for the app (e.g. file chooser)               |

## deb / rpm

- Package = files + metadata (deps) + maintainer scripts (`preinst`, `postinst`, `prerm`, `postrm`).
- `dpkg`/`rpm` = single file, no dependency fetching. `apt`/`dnf`/`zypper` = repos + dependencies.
- Pros: efficient, integrated, central patching, vetted. Cons: tied to release, old versions, no isolation, dependency conflicts.

## Snap

- Confinement: **strict** (default), **classic** (no sandbox, store approval), **devmode** (log only).
- Refresh: several times a day, delta download, mount beside old, atomic switch, undo on failure.

| Command (real machine)                   | Does                               |
| ---------------------------------------- | ---------------------------------- |
| `snap list`                              | Installed snaps, revision, channel |
| `snap info NAME`                         | Channels and versions              |
| `sudo snap refresh [--hold]`             | Update now / delay updates         |
| `sudo snap revert NAME`                  | Back to previous revision          |
| `snap connections NAME`                  | Interfaces connected               |
| `sudo snap connect NAME:removable-media` | Grant an interface                 |
| `findmnt -t squashfs`                    | The loop mounts under `/snap`      |

- Ubuntu Core = all snaps. Firefox on Ubuntu is a snap (the deb is a stub).
- Criticism: slow first start, central store (server side proprietary), auto-updates, loop mounts, AppArmor reliance.

## Flatpak

- App + shared **runtime**. **OSTree** dedup. **bubblewrap** sandbox. **Portals**. **Flathub**.
- User-level install without admin rights. Desktop only.
- `flatpak install flathub org.gimp.GIMP` · `flatpak run ID` · `flatpak update` · `flatpak list`.

## Key trade-off

Bundling moves **security patching** from the distro to the **publisher**. Gains: portability, fresh versions, isolation.

## Others

**AppImage** (single file, no sandbox). **Nix/Guix** (per-package store, reproducible).

## Four-beat narration

1. Shared libs + release-bound vs bundled + sandboxed
2. Traditional: efficient, central patching; tied to release
3. Snap and Flatpak: how each works
4. Trade-off: who ships fixes; deb for base, snap/flatpak for apps

## Do not say

- "Snap replaces apt."
- "Snap and Flatpak are the same."
- "Bundled apps never get security updates."
