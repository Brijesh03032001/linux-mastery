# Lesson 1.3: The Filesystem Hierarchy

> **Syllabus topic (supports Q11, Q16).** The purpose of `/`, `/etc`, `/bin`, `/var/log`, `/tmp`, `/srv`, `/dev`, `/root`, `/usr`, `/sbin`, `/var/lib`, `/boot`, `/mnt`, `/proc`, `/home`, `/usr/local`, `/lib`, `/run`, `/opt`, `/media`, `/sys`. Choosing where to look for configuration, logs, persistent application state.
> **Priority:** Medium. **Reading time:** 15 minutes.

## What you will be able to do after this lesson

- Say what each top-level directory is for, in a phrase.
- Answer "where would I look for X?" for configuration, logs, state, binaries and temporary data.
- Explain mount points, virtual filesystems and the `/bin` to `/usr/bin` merge.

---

## 1. Start with a well-run warehouse

A warehouse works because everything has a labelled zone: tools here, paperwork there, perishable stock in the cold room, a loading bay for things in transit. A new worker can find anything quickly because the layout follows a **convention**.

Linux does the same. The **Filesystem Hierarchy Standard (FHS)** describes where things go. It is a convention, not a law, so exact contents vary a little by system.

![The Linux directory tree](diagrams/fhs-tree.png)

---

## 2. What each directory is for

| Path | Purpose | Examples |
|---|---|---|
| `/` | **Root** of the whole tree. Not the same as the root *user* or `/root` | |
| `/etc` | **System-wide configuration** (text files) | `/etc/passwd`, `/etc/hostname`, `/etc/ssh/sshd_config`, `/etc/fstab`, `/etc/systemd/system` |
| `/bin`, `/sbin`, `/lib` | Essential programs, admin programs, libraries | On modern Ubuntu these are **symlinks** to `/usr/bin`, `/usr/sbin`, `/usr/lib` (the "merged /usr") |
| `/usr` | Installed **software**, mostly read-only and shareable | `/usr/bin`, `/usr/sbin`, `/usr/lib`, `/usr/share` |
| `/usr/local` | Software **you** installed by hand, kept apart from distribution-managed files | `/usr/local/bin` |
| `/opt` | Self-contained **add-on applications**, often vendor-supplied | `/opt/vendor/app` |
| `/var` | **Variable data** that changes while the system runs | `/var/log`, `/var/lib`, `/var/cache`, `/var/spool` |
| `/var/log` | **Log files** | `/var/log/syslog`, `/var/log/auth.log`, `/var/log/nginx/` (plus the systemd journal) |
| `/var/lib` | **Persistent state** of applications | `/var/lib/dpkg`, `/var/lib/docker`, a database's data |
| `/home` | **Users' personal files** | `/home/ubuntu` |
| `/root` | The **root user's** home (not the same as `/`) | |
| `/srv` | **Data this machine serves** (web, FTP) | `/srv/www` (though many packages use `/var/www`) |
| `/tmp` | **Temporary files**, any user. Cleaning policy varies. Never keep durable data here. Has the sticky bit | |
| `/run` | **Runtime state** since boot: sockets, PID files. A memory-backed filesystem, rebuilt every boot | `/run/sshd.pid` |
| `/boot` | **Kernels, initramfs, GRUB** files | `/boot/vmlinuz-*` |
| `/dev` | **Device files** (virtual) | `/dev/sda`, `/dev/null`, `/dev/tty` |
| `/proc` | **Virtual**: process and kernel information | `/proc/cpuinfo`, `/proc/meminfo`, `/proc/<pid>/` |
| `/sys` | **Virtual**: devices and kernel settings | `/sys/class/net/` |
| `/mnt` | A conventional place for **temporary mounts** by an administrator | |
| `/media` | A conventional place for **removable media** mounts | |
| `/lost+found` | Files recovered by filesystem checks (ext4) | |

### Virtual filesystems

`/proc`, `/sys`, `/dev` and `/run` are not stored on a disk the way ordinary directories are. The **kernel generates their content on the fly**. Reading `/proc/meminfo` asks the kernel for current memory figures. Some entries can be written to change settings, so inspect carefully and do not treat them as scratch space.

### Mount points

A **mount point** is a directory where another filesystem is attached to the tree. A directory named `/mnt` does not mean anything is mounted there. The `mount` operation does that. One tree, many disks: for example `/home` may be a separate disk, and `/boot/efi` a small partition. `findmnt` and `df -h` show what is mounted where.

---

## 3. "Where would I look for...?"

| I want | Look in |
|---|---|
| A service's **configuration** | `/etc/<service>/` |
| A service's **logs** | `journalctl -u service`, and `/var/log/<service>/` |
| An application's **persistent data** | `/var/lib/<app>/` |
| **Temporary** files | `/tmp` (nothing precious) |
| A **command**'s file | `type -a cmd`, usually `/usr/bin` or `/usr/sbin` |
| **Hand-installed** software | `/usr/local`, or `/opt` |
| Files the **machine serves** | `/srv` or `/var/www` |
| **Kernel** and boot files | `/boot` |
| **Kernel/process info** right now | `/proc` |
| A user's **files and dotfiles** | `/home/<user>` |
| A **device** | `/dev` |

**Rule of thumb:** configuration in `/etc`, changing data in `/var`, software in `/usr`, people in `/home`.

Conventions are not guarantees: always check the application's actual configuration, since packages may use other paths.

---

## 4. Tell it like this (about 40 seconds)

> "Linux uses one directory tree starting at `/`, organised by the Filesystem Hierarchy Standard. Configuration lives in `/etc`, installed software in `/usr`, changing data in `/var`, with logs in `/var/log` and application state in `/var/lib`, and users' files in `/home`. `/boot` holds the kernel, `/tmp` is temporary, `/run` is runtime state, and `/proc`, `/sys` and `/dev` are virtual, generated by the kernel. Other filesystems are attached at mount points. On modern Ubuntu `/bin`, `/sbin` and `/lib` are symlinks into `/usr`."

---

## 5. Self-test

<details><summary>1. Where do configuration files live?</summary>`/etc`.</details>
<details><summary>2. Difference between <code>/var/log</code> and <code>/var/lib</code>?</summary>Logs versus an application's persistent state data.</details>
<details><summary>3. <code>/</code>, <code>/root</code>, root user?</summary>`/` is the top of the tree. `/root` is the root user's home. "root" is also the administrator account.</details>
<details><summary>4. What are <code>/proc</code> and <code>/sys</code>?</summary>Virtual filesystems generated by the kernel, showing live process, kernel and device information.</details>
<details><summary>5. <code>/opt</code> vs <code>/usr/local</code>?</summary>`/opt` holds self-contained add-on applications. `/usr/local` holds locally installed software in the normal bin/lib layout, apart from distribution-managed files.</details>
<details><summary>6. What is a mount point?</summary>A directory where another filesystem is attached to the tree.</details>

## 6. Summary

One tree from `/`. `/etc` configuration, `/usr` software, `/var` changing data (`/var/log`, `/var/lib`), `/home` users, `/boot` kernels, `/tmp` temporary, `/run` runtime, `/dev`, `/proc` and `/sys` virtual. Other disks attach at mount points. Use the conventions to know where to look, then confirm in the application's own configuration.
