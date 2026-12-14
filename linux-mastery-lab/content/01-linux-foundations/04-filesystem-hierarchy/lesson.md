# Lesson 1.3: The Filesystem Hierarchy

> **Where this fits.** This is a **supporting topic**, not one of your 20 real questions. It is **Medium priority**. It backs **Q11** (hard links and symlinks only make sense once you understand mount points and inodes) and **Q16** (where `apt`, snaps and Flatpaks put their files). It is also very likely follow-up territory, because "where would you look for X?" is how interviewers check that you really use Linux. **Reading time:** about 25 minutes.
>
> **The question in plain words:** _"Explain the Linux directory structure. Where do configuration, logs, programs and temporary files live, and why there?"_

## What you will be able to do after this lesson

- Explain why the layout is **organised the way it is**, not just list directories.
- Say what each top-level directory is for, in a phrase, and which **group** it belongs to.
- Answer "where would I look for X?" for configuration, logs, state, programs and temporary data.
- Explain **mount points**: how many disks become **one tree**.
- Explain **virtual filesystems** (`/proc`, `/sys`, `/dev`, `/run`) and the `/bin` to `/usr/bin` merge.

---

## 1. The big idea: one tree, and three questions

### One tree

On Windows, each disk gets its own drive letter: `C:`, `D:`, `E:`. On Linux there are **no drive letters**. There is **one tree**, and it starts at a single point called `/` (the **root**). Every disk, USB stick and device is **attached somewhere inside that one tree**. You never ask "which drive?". You only ask "which path?".

### Three questions

A new learner sees 20 odd names (`etc`, `var`, `srv`, `opt`...) and tries to memorise them. There is a better way. The layout is **not random**. It is organised by the answers to three questions about any file:

> 1. **Who supplies it?** The package manager, the administrator, a person, or the running system?
> 2. **Does it change while the system runs?**
> 3. **Does it have to survive a reboot?**

Look at how the main directories answer them:

| Directory               | Who supplies it                                  | Changes while running? | Survives a reboot?            |
| ----------------------- | ------------------------------------------------ | ---------------------- | ----------------------------- |
| `/usr`                  | The **package manager**                          | No (only on upgrade)   | Yes                           |
| `/etc`                  | The **administrator**                            | Rarely                 | Yes                           |
| `/var`                  | The **running system** (logs, databases, caches) | **Constantly**         | Yes                           |
| `/home`                 | **People**                                       | Constantly             | Yes                           |
| `/tmp`                  | Anyone                                           | Constantly             | **Not guaranteed**            |
| `/run`                  | The running system                               | Constantly             | **No** (rebuilt each boot)    |
| `/proc`, `/sys`, `/dev` | The **kernel**                                   | Live                   | **Not stored on disk at all** |

Now the layout makes sense. Software that never changes sits apart from data that grows every second. Settings sit apart from software, so upgrading a program does not wipe your configuration. Anything throwaway sits where it can be deleted safely. This separation is the reason the standard exists: the **Filesystem Hierarchy Standard (FHS)**. It is a convention, not a law, so details vary a little between systems.

> **Key idea** Do not memorise the directory names. Ask the three questions about a file (who supplies it, does it change, must it survive a reboot) and the answer tells you where it belongs.

---

## 2. The story: a house that runs itself

Imagine a house with a clear place for everything.

| In the house                                                        | Directory               | Why it works                                                                                                  |
| ------------------------------------------------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------- |
| The **appliances and furniture** you bought from a shop             | `/usr`                  | Supplied ready-made by the package manager. Replaced as a whole on upgrade. You do not customise them by hand |
| The **thermostat settings and the house rules** on the fridge       | `/etc`                  | Small settings, chosen by the person in charge, stored as plain text                                          |
| The **mailbox, the laundry basket and the household logbook**       | `/var`                  | Things that pile up as the house is lived in: logs, queues, databases                                         |
| Each family member's **bedroom**                                    | `/home`                 | Personal belongings, one space per person                                                                     |
| The **kitchen counter**                                             | `/tmp`                  | Anyone puts things down. It gets wiped. Nothing precious goes here                                            |
| The **gauges on the wall** (electricity meter, temperature reading) | `/proc`, `/sys`, `/run` | Nothing is stored. They show the **live state** of the house, and they reset when the power cycles            |
| The **starter kit and spare key** by the door                       | `/boot`                 | What you need to get the house running                                                                        |
| A **garage door** where you can hook up a trailer                   | `/mnt`, `/media`        | Where you attach another disk or a USB stick                                                                  |

![The Linux directory map](diagrams/fhs-map.png)

_Click the picture to enlarge it._

---

## 3. The directories, group by group

### Group 1: Software (supplied by packages)

| Path                    | Purpose                                                                                                                                                                         |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/usr`                  | Installed **programs, libraries and documentation**: `/usr/bin`, `/usr/sbin`, `/usr/lib`, `/usr/share`. It does **not** mean "user files". Those live in `/home`                |
| `/bin`, `/sbin`, `/lib` | On current Ubuntu these are **symlinks** (small files that point to another path, like shortcuts) to `/usr/bin`, `/usr/sbin` and `/usr/lib`. This is called the **merged /usr** |
| `/usr/local`            | Software **you** installed by hand, kept apart so the package manager never overwrites it                                                                                       |
| `/opt`                  | Self-contained **add-on bundles**, often from a vendor, each in its own folder (for example `/opt/vendor/app`)                                                                  |

**The `/bin` merge, and why it is safe now.** Historically `/bin` and `/sbin` held the programs needed to boot _before_ `/usr` (often a separate, larger disk) was available. Today the **initramfs** (Lesson 1.2) mounts everything early, so that split is no longer needed. Merging avoids duplicate paths and keeps one place for programs.

**Where packages put things (this answers part of Q16):**

| Packaging               | Where it goes                                                                                                                    |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| **apt / dpkg** (`.deb`) | Programs in `/usr`, settings in `/etc`, its records in `/var/lib/dpkg`                                                           |
| **Snap**                | The app is a read-only image mounted under `/snap/<name>/`, with data in `/var/snap/<name>/` and in each user's `~/snap/<name>/` |
| **Flatpak**             | System-wide apps under `/var/lib/flatpak` (per-user ones live in the user's home)                                                |
| **Built by hand**       | `/usr/local`, or an `/opt` folder                                                                                                |

### Group 2: Settings (chosen by the administrator)

| Path   | Purpose                                                                                                                                                  |
| ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/etc` | **System-wide configuration**, mostly plain text. Examples: `/etc/passwd`, `/etc/hostname`, `/etc/ssh/sshd_config`, `/etc/fstab`, `/etc/systemd/system/` |

Per-**user** settings live in the user's home, as hidden files that start with a dot (`~/.bashrc`, `~/.ssh/`).

### Group 3: Changing data (grows while the system runs)

| Path         | Purpose                                                                                                                                                                                                                                                                                          |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/var`       | **Variable data**. Everything below it changes during normal running                                                                                                                                                                                                                             |
| `/var/log`   | **Log files**: `syslog`, `auth.log`, per-service folders. (The systemd journal is stored in `/var/log/journal` if it is persistent, or in `/run/log/journal` if not)                                                                                                                             |
| `/var/lib`   | **Persistent state** of applications: `/var/lib/dpkg` (the package database), `/var/lib/docker`, a database's data folder                                                                                                                                                                        |
| `/var/cache` | Data that can be **re-created** if deleted, such as downloaded packages (`apt clean` clears it)                                                                                                                                                                                                  |
| `/var/spool` | **Queued work**: mail, print jobs, per-user cron jobs                                                                                                                                                                                                                                            |
| `/var/tmp`   | Temporary files that are **kept across reboots**                                                                                                                                                                                                                                                 |
| `/home`      | **People's files**. Each user has `/home/<name>`                                                                                                                                                                                                                                                 |
| `/root`      | The **root user's** home. Not the same as `/`                                                                                                                                                                                                                                                    |
| `/srv`       | **Data this machine serves** (web or FTP). Many packages use `/var/www` instead                                                                                                                                                                                                                  |
| `/tmp`       | **Scratch space** for any user. It has the **sticky bit**: anyone may create files, but only a file's owner (or root) may delete or rename it (`ls -ld /tmp` shows `drwxrwxrwt`, where the `t` is the sticky bit). The cleaning policy varies by system, so **never keep anything durable here** |

### Group 4: The live machine (made by the kernel, never stored)

This group surprises beginners the most, so look closely.

| Path    | What you see there                                                                                                                                                                                                                                  |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/proc` | **Processes and kernel information**: `/proc/cpuinfo`, `/proc/meminfo`, and one numbered folder for every running process, such as `/proc/1234/`                                                                                                    |
| `/sys`  | **Devices and kernel settings**: for example `/sys/class/net/` lists network interfaces                                                                                                                                                             |
| `/dev`  | **Device files**: `/dev/sda` (a disk), `/dev/null`, `/dev/tty`                                                                                                                                                                                      |
| `/run`  | **Runtime state for this boot**: _sockets_ (connection points programs use to talk to each other) and _PID files_ (small files holding a running program's process ID). Held in **memory**, and rebuilt at every boot. (`/var/run` is a link to it) |

These are **virtual filesystems**. Nothing in them is stored on a disk. The **kernel generates the content at the moment you look**. When you run `cat /proc/meminfo`, you are not reading a saved file. You are asking the kernel "how much memory do you have right now?" and it answers in the form of a file.

> **Try it** In the [playground](/playground), run `ls -l /proc/meminfo`. The size column says `0`. Now run `cat /proc/meminfo`: many lines appear. A file of size 0 that prints text is the sign of a virtual file, generated by the kernel when you read it.

That is the Unix idea of **"everything is a file"**: expose information as files, and then **ordinary tools** ([`cat`](/commands/cat), [`grep`](/commands/grep), [`ls`](/commands/ls)) work on it. A few devices make the idea concrete:

| File           | Behaviour                                                                             |
| -------------- | ------------------------------------------------------------------------------------- |
| `/dev/null`    | A black hole. Anything written to it is discarded. `command > /dev/null` hides output |
| `/dev/zero`    | Produces an endless stream of zero bytes                                              |
| `/dev/urandom` | Produces random bytes                                                                 |

Some entries under `/proc` and `/sys` can be **written** to change kernel settings. Treat them with care. They are not scratch space.

### Group 5: Boot files and other disks

| Path          | Purpose                                                                                                          |
| ------------- | ---------------------------------------------------------------------------------------------------------------- |
| `/boot`       | **Kernels, initramfs and GRUB files** (Lesson 1.2). `/boot/efi` is where the small UEFI partition is attached    |
| `/mnt`        | A conventional place for an administrator's **temporary mounts**                                                 |
| `/media`      | A conventional place where removable media (USB sticks) get mounted. Ubuntu desktops use `/media/<user>/<label>` |
| `/lost+found` | Files recovered by a filesystem check (on ext4)                                                                  |

---

## 4. One tree, many disks: mount points

A **mount point** is an ordinary, empty directory where another filesystem gets **attached** to the tree. After mounting, going into that directory shows the _other_ disk's contents.

Here is a server, with illustrative [`df`](/commands/df) `-h` output (the sizes are made up):

```text
Filesystem      Size  Used Avail Use% Mounted on
/dev/sda2        50G   18G   30G  38% /
/dev/sdb1       500G  120G  356G  25% /home
/dev/sda1       512M  6.1M  506M   2% /boot/efi
tmpfs           3.9G  1.2M  3.9G   1% /run
```

Read it by the last column. The root `/` is on one disk, `/home` is on a **different, bigger disk**, and `/run` is in memory (`tmpfs` is a filesystem that lives in RAM). Drawn as one tree:

```mermaid title="One tree, several storage sources"
flowchart TD
  R["/ (disk sda2)"] --> E["/etc"]
  R --> V["/var"]
  R --> H["/home (disk sdb1)"]
  R --> B["/boot/efi (disk sda1)"]
  R --> RUN["/run (RAM, tmpfs)"]
  R --> P["/proc (made by the kernel)"]
```

A file at `/home/asha/notes.txt` physically lives on `sdb1`, but **the path does not tell you that**. To find which filesystem holds a path, use [`findmnt`](/commands/findmnt) `-T /home/asha/notes.txt` or `df /home/asha/notes.txt`.

> **Try it** In the [playground](/playground), run `df -h`, then `findmnt -T /boot/efi` and `findmnt -T /etc`. The two paths look like neighbours in the tree, but they live on different filesystems.

**Why would anyone split the tree across disks?**

- **Protect the system.** If `/var/log` or `/home` fills up, it must not take down `/`.
- **Performance.** A fast disk for database data, a large slow disk for backups.
- **Security options.** Mount `/tmp` with `noexec` so nothing can be run from it (this connects to Q7, "Permission denied").
- **Easier backups, resizing and encryption.**

**Two gotchas worth knowing:**

1. **A directory called `/mnt` does not mean anything is mounted there.** A mount is an action ([`mount`](/commands/mount)). The folder is only a place.
2. **Mounting over a folder that already has files hides them.** They are not deleted. They are covered, like a sheet over a table, and they reappear when you unmount.

> **Common mistake** "My files vanished after I mounted the new disk." They are under the mount, not gone. Unmount the disk and they reappear; then move them, or mount the disk on an empty folder.

**The link to Q11.** An _inode_ is the record a filesystem keeps about each file (owner, permissions, size, where the data is), identified by a number. A hard link is a second name for the **same inode**, and inode numbers are only meaningful **inside one filesystem**. So a hard link **cannot cross a mount point**. A symlink can, because it only stores a path. (Lesson 4.2.)

---

## 5. Seeing it on a real machine

Four commands make the ideas of this lesson visible. Run them in the [playground](/playground) or on any Ubuntu machine.

**Step 1. The top of the tree.**

```bash
$ ls /
```

You will see most of the names from section 3: `bin`, `boot`, `dev`, `etc`, `home`, `proc`, `run`, `tmp`, `usr`, `var` and others. The exact list varies a little between machines.

**Step 2. The merged /usr.**

```bash
$ ls -ld /bin /sbin /lib
lrwxrwxrwx 1 root root 7 Apr 21  2022 /bin -> usr/bin
lrwxrwxrwx 1 root root 7 Apr 21  2022 /lib -> usr/lib
lrwxrwxrwx 1 root root 8 Apr 21  2022 /sbin -> usr/sbin
```

(The dates will differ on your machine.) The first letter `l` means **symlink**, and `->` shows where it points. `/bin` is only a pointer into `/usr`.

**Step 3. Virtual filesystems.**

```bash
$ df -h
```

Look at the first column. Real disks appear as `/dev/sda1` or similar. Lines that say `tmpfs` (mounted on `/run` and `/dev/shm`, for example) or `udev` (on `/dev`) are **not disks**: they live in memory and are rebuilt at every boot. Their sizes describe RAM limits, not storage.

**Step 4. The sticky bit on /tmp.**

```bash
$ ls -ld /tmp
```

The permissions start `drwxrwxrwt`. Everyone may write (`rwx` three times), and the final `t` is the sticky bit: you can delete only your own files there.

> **Note** On a Mac the same ideas show through a Unix layout of its own. `ls -ld /etc` shows `/etc -> private/etc` (the same symlink trick), and `df -h /dev` shows a `devfs` filesystem that is 100% full. That would be an emergency on a real disk, but `devfs` is virtual, so its numbers mean nothing.

---

## 6. Where would I look for...?

![Where does this file go?](diagrams/where-does-it-go.png)

_Click the picture to enlarge it._

| I want                               | Look in                                                                                      |
| ------------------------------------ | -------------------------------------------------------------------------------------------- |
| A service's **configuration**        | `/etc/<service>/`                                                                            |
| A service's **logs**                 | [`journalctl`](/commands/journalctl) `-u <service>`, and `/var/log/<service>/`               |
| An application's **persistent data** | `/var/lib/<app>/`                                                                            |
| **Temporary** files                  | `/tmp` (nothing precious)                                                                    |
| Where a **command** lives            | [`type`](/commands/type) `-a cmd` or [`which`](/commands/which) `cmd`, usually in `/usr/bin` |
| Which **package** owns a file        | [`dpkg`](/commands/dpkg) `-S /path/to/file`                                                  |
| The files a **package** installed    | `dpkg -L <package>`                                                                          |
| **Hand-installed** software          | `/usr/local`, or `/opt`                                                                      |
| **Kernel and boot** files            | `/boot`                                                                                      |
| **Live kernel and process** info     | `/proc`                                                                                      |
| A user's **files and dotfiles**      | `/home/<user>`                                                                               |
| A **device**                         | `/dev`                                                                                       |

**Rule of thumb:** settings in `/etc`, changing data in `/var`, software in `/usr`, people in `/home`.

**One honest limit:** these are conventions, not guarantees. A package may put things elsewhere, so confirm in the application's own documentation and configuration.

> **Try it** In the [playground](/playground), run `dpkg -S /usr/bin/sort` to see which package owns the `sort` program (the answer is `coreutils`), then `dpkg -L coreutils | head` to see where that package put its files.

---

## 7. A worked example: "the disk is full"

A very common real situation, and a good way to show you understand the layout.

1. `df -h` shows `/` at 100%. Applications start to fail.
2. **Where is the space?** Look at the biggest folders, one level at a time: `sudo du -xh --max-depth=1 / | sort -h | tail`. ([`du`](/commands/du) measures folder sizes; `-x` stays on one filesystem so it does not wander into other mounts; [`sort`](/commands/sort) `-h` orders human-readable sizes; [`tail`](/commands/tail) keeps the largest, which come last.)
3. Think about the **three questions**. Space grows where data **changes constantly and must be kept**, so the usual suspects are `/var/log` (huge logs), `/var/lib/docker` (images and containers), `/var/cache/apt` (downloaded packages), and `/home`.
4. If `du` cannot account for the space, a deleted file may still be held open by a running process: `sudo lsof +L1` finds it (Lesson 4.4).
5. Fix the cause: rotate or limit logs, run `apt clean`, prune unused images, or move a folder to a bigger disk.

Because you knew where changing data lives, you found the cause in minutes without guessing.

---

## 8. Common misconceptions

| People say                                       | Correct                                                                                                                           |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| "`/` is the root user's home."                   | `/` is the **top of the tree**. `/root` is the root user's home. "root" is also the administrator account. Three different things |
| "`/usr` holds user files."                       | `/usr` holds **installed software**. User files are in `/home`                                                                    |
| "`/mnt` means a disk is mounted."                | It is only a conventional folder. A mount is an action                                                                            |
| "`/tmp` is a safe place for data."               | It can be cleared at any time. Use `/var/lib/<app>` for durable data                                                              |
| "Files in `/proc` are on the disk."              | They are **generated by the kernel** when you read them                                                                           |
| "Linux has C: and D: drives."                    | One tree. Disks attach at **mount points**                                                                                        |
| "`/bin` and `/usr/bin` are different on Ubuntu." | On current Ubuntu, `/bin` is a **symlink** to `/usr/bin`                                                                          |

---

## 9. Tell it like this

**The 30-second version**

> "Linux has one directory tree starting at `/`, and the layout follows the Filesystem Hierarchy Standard. It separates things by who supplies them and how they change. Configuration lives in `/etc`, installed software in `/usr`, changing data in `/var`, with logs in `/var/log` and application state in `/var/lib`, and users' files in `/home`. `/tmp` is scratch space. `/proc`, `/sys`, `/dev` and `/run` are virtual and generated by the kernel. Other disks are attached at mount points."

**The 60-second version (adds the why)**

> "The layout isn't random. It's organised by three questions: who supplies the file, does it change while running, and must it survive a reboot. Software from packages sits in `/usr`, which only changes on upgrade. Settings the administrator chose are in `/etc`, kept apart so upgrades don't overwrite them. Data that grows while the system runs goes in `/var`, with logs in `/var/log` and application state in `/var/lib`. `/tmp` is throwaway. `/proc`, `/sys`, `/dev` and `/run` are virtual: the kernel generates them live, which is the 'everything is a file' idea. There are no drive letters. Other disks are attached at mount points, so `/home` can be on a different disk. On modern Ubuntu, `/bin`, `/sbin` and `/lib` are just symlinks into `/usr`."

---

## 10. Self-test

<details>
<summary>1. What three questions explain the layout?</summary>

Who supplies the file (a package, the administrator, a person, the running system), does it change while running, and must it survive a reboot.
</details>

<details>
<summary>2. Where do configuration files live, and why apart from the software?</summary>

In /etc. Keeping settings apart from software means an upgrade can replace the programs without wiping your configuration.
</details>

<details>
<summary>3. What is the difference between /var/log and /var/lib?</summary>

Logs versus an application's persistent state data.
</details>

<details>
<summary>4. What are /, /root and the root user?</summary>

/ is the top of the whole tree. /root is the root user's home folder. "root" is also the name of the administrator account.
</details>

<details>
<summary>5. What are /proc and /sys, and where are they stored?</summary>

Virtual filesystems. They are not stored on a disk. The kernel generates the content when you read it.
</details>

<details>
<summary>6. What is a mount point, and does /mnt mean something is mounted?</summary>

A mount point is a directory where another filesystem is attached to the tree. /mnt is only a conventional place. Nothing is mounted until a mount happens.
</details>

<details>
<summary>7. Why can a hard link not cross a mount point?</summary>

A hard link is another name for the same inode, and inode numbers only mean something inside one filesystem. A symlink only stores a path, so it can cross.
</details>

<details>
<summary>8. I mounted a disk on a folder that already had files, and they vanished. What happened?</summary>

They are hidden under the mount, not deleted. They reappear after you unmount.
</details>

<details>
<summary>9. df shows / at 100%. Where do you look first, and why?</summary>

Changing data: /var/log, /var/lib (for example Docker), /var/cache and /home. Use du with -x one level at a time.
</details>

<details>
<summary>10. Why are /bin, /sbin and /lib symlinks on modern Ubuntu?</summary>

They point into /usr (the merged /usr). The old split existed so essential programs were available before /usr was mounted, and the initramfs now handles early boot, so it is no longer needed.
</details>

<details>
<summary>11. A program writes its PID file to <code>/run/myapp.pid</code>. After a reboot the file is gone. Bug or expected?</summary>

Expected. `/run` lives in memory (tmpfs) and is rebuilt empty at every boot, because its contents only describe the current boot. The program should create the file again when it starts.
</details>

<details>
<summary>12. You edit <code>/etc/nginx/nginx.conf</code>, then upgrade nginx with apt. Why do your changes survive?</summary>

The upgrade replaces the software in `/usr`, but configuration lives apart in `/etc`, and the package manager keeps files there that you changed (or asks you what to do). That separation is exactly why `/etc` exists.
</details>

<details>
<summary>13. <code>ls -l /proc/meminfo</code> shows a size of 0, yet <code>cat /proc/meminfo</code> prints many lines. How?</summary>

`/proc` is a virtual filesystem. Nothing is stored, so there is no size to report. The kernel generates the text at the moment you read the file.
</details>

---

## 11. Summary

There is **one tree** from `/`, with no drive letters. Directories are grouped by three questions: who supplies the file, does it change, and must it survive a reboot. **Software** is in `/usr`, **settings** in `/etc`, **changing data** in `/var` (logs in `/var/log`, state in `/var/lib`), **people** in `/home`, and **scratch** in `/tmp`. **`/proc`, `/sys`, `/dev` and `/run`** are virtual, generated by the kernel. **`/boot`** holds the kernel. Other disks attach at **mount points**, which is also why hard links cannot cross filesystems. Use the conventions to know where to look, then confirm in the application's own configuration.

**Connects to:** Lesson 1.2 (boot files, initramfs), Lesson 4.2 (links and inodes), Lesson 4.4 (disks and mounts), Lesson 5.2 (what `apt` installs where), Lesson 6.1 (systemd units in `/etc/systemd/system`).
