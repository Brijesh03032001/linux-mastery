# Cheat Sheet: deb/rpm vs Snap/Flatpak (Q16)

## The answer in one line
**deb/rpm: shared system libraries, tied to a distro release, central security fixes. Snap/Flatpak: bundled dependencies or runtime, sandboxed, cross-distribution, independent updates.**

![Three packaging models](diagrams/models.png)

## Comparison

| | deb / rpm | Snap | Flatpak |
|---|---|---|---|
| Dependencies | Shared system libs | Bundled (+ base snap) | Shared runtime + app |
| Tied to distro release | Yes | No | No |
| Sandbox | None | AppArmor, seccomp, cgroups | bubblewrap + portals |
| Installed by | root | root via `snapd` | user or system |
| Targets | Everything incl. base OS | Apps, servers, IoT, whole OS (Ubuntu Core) | Desktop apps |
| Updates | When you run apt/dnf | Automatic, atomic, rollback | Manual or software centre |
| Source | Distro repo | Snap Store | Flathub or any remote |
| Library patching | Distro, once | Publisher, per snap | Runtime maintainers |
| Size | Smallest | Larger | Larger (dedup by OSTree) |
| Backer | Debian, Red Hat, SUSE | Canonical | freedesktop, GNOME |

## deb / rpm
- Package = files + metadata (deps) + maintainer scripts (`preinst`, `postinst`, `prerm`, `postrm`).
- `dpkg`/`rpm` = single file, no dependency fetching. `apt`/`dnf`/`zypper` = repos + dependencies.
- Pros: efficient, integrated, central patching, vetted. Cons: tied to release, old versions, no isolation, dependency conflicts.

## Snap
- **SquashFS** image, mounted at `/snap/<name>/<rev>`. `snapd` daemon.
- Confinement: **strict**, **classic**, **devmode**. **Interfaces** (plugs/slots).
- Updates: several times a day, atomic, delta, `snap revert`, `snap refresh --hold`.
- **Channels**: `track/risk` (`latest/stable`, `22/stable`, `edge`).
- Ubuntu Core = all snaps. Firefox on Ubuntu is a snap.
- Criticism: slow first start, central store (backend proprietary), auto-updates, loop mounts, AppArmor reliance.

## Flatpak
- App + shared **runtime**. **OSTree** dedup. **bubblewrap** sandbox. **Portals**. **Flathub**.
- User-level install without admin rights. Desktop only.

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
