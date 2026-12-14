---
name: snap
category: Packages
summary: Install and manage snaps, self-contained and sandboxed application packages from the Snap Store.
synopsis: snap [OPTIONS]
package: snapd
level: intermediate
related: apt, dpkg, systemctl, df, lsblk
lessons: libraries-and-packaging/deb-rpm-vs-snap-flatpak
tags: packages, snap, sandbox, confinement, ubuntu
---

## In one sentence

`snap` talks to `snapd`, the service that installs **snaps**: applications packaged with their own
libraries, run in a sandbox, and updated automatically from the Snap Store.

## How to think about it

A `.deb` from `apt` shares the system's libraries and is updated by the distribution. A **snap** is
different in three ways:

| Property           | What it means                                                                                                                              |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **Self-contained** | The snap is a compressed, read-only image carrying its own libraries (plus a shared _base_ such as `core22`)                               |
| **Confined**       | Under **strict** confinement it runs in a sandbox (AppArmor, seccomp, cgroups) and reaches the system only through declared **interfaces** |
| **Auto-updating**  | `snapd` checks for new **revisions** several times a day and installs them atomically, keeping the previous revision for rollback          |

Each snap is published on **channels** such as `latest/stable`, `candidate`, `beta` and `edge`, and
can be **reverted** to the revision it had before the last update.

On Ubuntu 22.04 and later, Firefox is delivered as a snap, so you use snaps even if you never chose to.

> **Key idea** A snap is an app in a sealed box: it brings its own libraries, asks permission for each
> door it opens, and updates itself.

## Options you will actually use

| Option             | What it does                                                                                  |
| ------------------ | --------------------------------------------------------------------------------------------- |
| `find WORD`        | Search the Snap Store                                                                         |
| `install NAME`     | Install a snap (`--channel=beta` for another channel, `--classic` for unconfined apps)        |
| `list`             | Installed snaps with version, revision and tracking channel (`--all` shows old revisions too) |
| `info NAME`        | Description, channels and versions available                                                  |
| `refresh [NAME]`   | Update now (`--list` shows what would be updated)                                             |
| `revert NAME`      | Go back to the revision before the last refresh                                               |
| `remove NAME`      | Uninstall (`--purge` skips the automatic data snapshot)                                       |
| `connections NAME` | Which interfaces the snap uses and whether they are connected                                 |

## Examples

### Find and install an application

```bash
$ snap find "image editor"
$ sudo snap install gimp
```

### Install a development tool that needs full system access

```bash
$ sudo snap install code --classic
```

**Classic** confinement switches the sandbox off. The store only allows it for reviewed snaps, and
`snap` refuses to install them without `--classic`.

### See what is installed

```bash
$ snap list
```

Columns: `Name`, `Version`, `Rev` (the revision), `Tracking` (the channel followed), `Publisher` and
`Notes`.

### Roll back a bad update

```bash
$ sudo snap revert firefox
```

`snapd` keeps the previous revision, so the rollback is quick and needs no download.

### Check what will update, then update now

```bash
$ snap refresh --list
$ sudo snap refresh
```

### See a snap's permissions

```bash
$ snap connections firefox
```

## Common mistakes

- **Wondering why a snap cannot read a file.** Under strict confinement a snap reaches only what its
  connected interfaces allow: the `home` interface covers the non-hidden files in your home directory,
  and USB drives need `removable-media`. Check `snap connections NAME`.
- **Being surprised by automatic updates.** They are the design. Delay them with
  `sudo snap refresh --hold=24h NAME` if you must, but do not turn security updates off for good.
- **Thinking disk is full because of loop devices.** Each snap revision is mounted as a read-only
  `squashfs` image, which shows as a 100% full loop device in `df` and `lsblk`. That is normal.
- **Looking for data in the usual places.** A snap's per-user data lives in `~/snap/NAME/`, and system
  data in `/var/snap/NAME/`.
- **Installing the same app twice.** On Ubuntu, `apt install firefox` installs a transitional package
  that installs the snap; you do not get a separate `.deb` build.

> **Try it** The [playground](/playground) does not simulate `snap`. On a real Ubuntu machine, run
> `snap list`, pick one snap and run `snap info NAME` and `snap connections NAME`, then
> `findmnt -t squashfs` to see where each snap is mounted.

## Good to know

- Snap services are systemd units named `snap.NAME.SERVICE`; `snap services` and `snap logs NAME` show
  them.
- `snap changes` lists recent installs, refreshes and removals, with their status.
- Flatpak is a similar idea from the wider desktop Linux community; AppImage is a single-file format
  with no daemon.
