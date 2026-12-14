# Lesson 1.2: The Boot Process and Init

> **Where this fits.** This is a **supporting topic**, not one of your 20 real questions. It is **Medium priority**: it is the background behind **Q8** ("What is systemd?", because systemd is the last step of booting) and **Q14** ("container vs VM", because a VM boots and a container does not). It is also a classic follow-up. **Reading time:** about 25 minutes.
>
> **The question in plain words:** _"What happens between pressing the power button and seeing a login prompt?"_

## What you will be able to do after this lesson

- Tell the whole story of booting, in order, and say **why each stage exists**.
- Explain the "chicken-and-egg" problem that `initramfs` solves.
- Explain GRUB, and how to boot an older kernel when a new one breaks something.
- Explain the difference between an **installed** kernel and the **running** kernel.
- Explain why a container does not boot, and why a VM does.
- Work out **which stage** failed from the symptom on the screen.

---

## 1. The one big idea: a computer wakes up with amnesia

The word **boot** is short for **bootstrap**, from the old saying "to pull yourself up by your own bootstraps". It describes something that sounds impossible, and a computer really does face an impossible-sounding problem when you press the power button.

At that moment:

- The **RAM is empty**. There is no operating system in it.
- The CPU can run instructions, but it does not know what a disk, a file or a network is.
- The operating system you want is **sitting on the disk**, and the CPU cannot read the disk yet.

So how does a machine load software it cannot yet read? Like this:

> **It does not do it in one jump. It does it in a chain. Each stage is only clever enough to load the next, cleverer stage.**

The CPU knows exactly **one** thing: at power-on, start running the code at a fixed place, where a small chip on the motherboard is wired in. The program stored in that chip is called the **firmware**. That tiny program is clever enough to find a slightly bigger program on the disk. That one is clever enough to find the kernel. And so on, each handover making the machine more capable, until the whole system is alive.

![The boot chain](diagrams/boot-chain.png)

_Click the picture to enlarge it._

Read the boxes left to right. Every box has a **JOB** (what it does) and a **LIMIT** (why it needs the next one).

> **Key idea** Each stage has a job and a limit, and the limit is the reason the next stage exists. If you remember only one thing from this lesson, remember that pattern.

---

## 2. The story: opening a big restaurant in an empty building

Picture a big restaurant building, empty and dark at 5 a.m. The first person in has **total amnesia**. They can follow written instructions, but they know nothing about this place.

| In the story                                                                                                                                                                                                                                    | In the computer                                                                                                                                          |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The lights switch on, and the only person there can read **one laminated card on the wall**                                                                                                                                                     | **Power on.** The CPU runs the code in the firmware chip                                                                                                 |
| The card says: "Check the equipment. Then open the envelope in the drawer." The person reads **plain paper only**                                                                                                                               | **Firmware** (UEFI or BIOS) tests the hardware, then loads a small program from the disk. It can read only very simple files                             |
| The envelope holds a **supervisor with a menu**: "Which general manager do you want today? The new one, or the older one that worked?"                                                                                                          | **Bootloader** (GRUB) shows the kernel menu                                                                                                              |
| The supervisor fetches the chosen **general manager** and a **toolbox** from the storeroom, puts both in the building, and leaves                                                                                                               | GRUB loads the **kernel** and the **initramfs** into RAM, then hands over control                                                                        |
| The general manager takes charge of the whole building: rooms, staff schedules, equipment. But the **rulebook** for running the restaurant is locked in a **safe in the basement**, and the safe's key and instructions are **inside the safe** | The **kernel** controls memory, CPU and devices, but it cannot yet reach the **real root filesystem**, and the driver needed to reach it is stored on it |
| The **toolbox** holds a copy of the key and the tools. The manager opens the safe, takes out the rulebook, and puts the toolbox away                                                                                                            | **initramfs** loads the drivers, unlocks the disk, mounts the real root, and is then thrown away                                                         |
| The **opening-crew chief** reads the rulebook and opens station after station in the right order: water and gas first, then the kitchen, then the dining room, many at the same time                                                            | **systemd** (PID 1) starts the services in dependency order until it reaches the default target                                                          |
| The sign on the door flips to **OPEN**                                                                                                                                                                                                          | Login prompt, SSH, your applications                                                                                                                     |

If you can retell that story, you already know the boot process. The rest of the lesson fills in each row.

---

## 3. Stage by stage

### Stage 0: Power on

The CPU begins at a fixed address, where the **firmware** chip is connected. Nothing from your disk has been touched yet.

### Stage 1: Firmware (UEFI, or the older BIOS)

**Job:** wake up the hardware and find something to boot.

1. **POST**, the power-on self-test: it checks that the CPU, the memory and the basic devices respond.
2. It picks a **boot device**, using a saved boot order.
3. It loads the first program from that device. How it does that depends on the type:

A _partition_ is a section of a disk that is treated as a separate unit, and a _filesystem_ is the way files are laid out inside it (FAT, ext4 and so on).

|               | Legacy **BIOS**                                         | Modern **UEFI**                                                                            |
| ------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| What it reads | The first 512-byte sector of the disk (the boot sector) | A **file** on a small special partition                                                    |
| Where         | Fixed position on the disk                              | The **EFI System Partition (ESP)**, a small FAT partition. Ubuntu mounts it at `/boot/efi` |
| Boot entries  | Disk order                                              | Stored in the firmware's own memory, viewable with `efibootmgr`                            |

**Secure Boot** (a UEFI feature) only runs **signed** code: code carrying a cryptographic signature that proves who built it and that nobody changed it. On Ubuntu the first file is a signed program called **shim**, which starts GRUB, which starts a signed kernel. Each link checks the signature of the next, so it is a **chain of trust**.

```mermaid title="Secure Boot: each link checks the next"
flowchart LR
  A[UEFI firmware] -->|checks signature| B[shim]
  B -->|checks signature| C[GRUB]
  C -->|checks signature| D[Linux kernel]
```

**The limit:** firmware understands only simple things such as the FAT filesystem. It cannot read most Linux filesystems, work with LVM or encryption, or show a friendly choice of kernels. So it hands over to something smarter.

> **Try it** In the [playground](/playground), run `findmnt /boot/efi`. The `FSTYPE` column says `vfat`: the ESP really is a small FAT partition, the one filesystem the firmware can read.

### Stage 2: The bootloader (GRUB 2 on Ubuntu)

**Job:** let you choose a kernel, load it into RAM, and start it.

- GRUB understands many filesystems, so it can read the kernel from the disk.
- It loads **two files** from `/boot`: the **kernel** (`vmlinuz-<version>`, where the "z" means it is compressed) and the **initramfs** (`initrd.img-<version>`).
- It passes the kernel a **command line**, a list of settings. Example: `root=UUID=... ro quiet splash`. (More on this in section 5.)
- Then it jumps into the kernel and is gone.

You can reach the menu by holding **Shift** at start-up (BIOS) or pressing **Esc** (UEFI), if it is hidden. At the menu, **`e`** edits an entry for one boot only.

**The limit:** GRUB has no idea how to run services, manage memory or handle users. It is only a loader.

> **Try it** In the [playground](/playground), run `ls -l /boot`. You will see a `vmlinuz-<version>` file and an `initrd.img-<version>` file with the same version, plus the short names `vmlinuz` and `initrd.img`, which are symbolic links (shortcuts) to the newest pair.

### Stage 3: The kernel

**Job:** take control of the machine.

The kernel unpacks itself, then sets up **memory management**, the **scheduler** (who gets the CPU) and the **drivers built into it**. From here on, the kernel is the privileged core that manages the hardware (Lesson 1.1).

It then unpacks the **initramfs** into RAM and uses it as a **temporary root filesystem**.

**The limit:** the kernel now needs to mount the **real root filesystem** (the disk with your system on it). That is not always easy. See the next stage.

### Stage 4: initramfs, the toolbox that breaks a chicken-and-egg loop

This is the stage people find confusing, so take it slowly.

![The initramfs problem and fix](diagrams/initramfs-problem.png)

_Click the picture to enlarge it._

**The problem.** The root filesystem might sit on:

- a **RAID** array (several disks combined),
- **LVM** (flexible volumes),
- an **encrypted** disk (someone must type a passphrase first),
- a fast **NVMe** drive, or a **virtio** disk in a cloud VM, or a network disk.

Reading each of these needs a **driver** or **tool**. But the drivers are normally files stored **on the root filesystem**. The kernel needs the driver to read the disk, and needs to read the disk to get the driver. It is stuck in a loop.

**The fix.** Put a small **toolbox** into RAM _before_ the kernel starts, containing exactly the drivers and scripts needed. That toolbox is the **initramfs**: "initial RAM filesystem". (You will also see **initrd**. It is the older name, and the file is still called `initrd.img-*`.)

What happens inside it:

1. The kernel runs a small script, `/init`, from the initramfs.
2. The script **loads the drivers** (storage controller, RAID, device-mapper).
3. It **assembles RAID**, **activates LVM**, and **asks for the passphrase** if the disk is encrypted.
4. It finds the real root using the `root=` setting from the kernel command line, and **mounts** it (attaches it so its files become reachable).
5. It **switches over** to the real root (this step is often called `switch_root`) and starts `/sbin/init`.
6. The initramfs is **discarded**. Its memory is freed.

When you change something about storage or encryption, you rebuild the toolbox with `sudo update-initramfs -u`. To peek inside: `lsinitramfs /boot/initrd.img-$(uname -r) | head`.

**The limit:** it is temporary, and it only gets the root disk mounted. It does not run your system.

> **Key idea** The initramfs exists because the driver needed to read the root disk is stored on the root disk. Carrying a copy in RAM breaks the loop.

### Stage 5: systemd, PID 1

The last thing the kernel does is start **one program** from the real root: `/sbin/init`. On Ubuntu that is a link to **systemd**. It becomes **PID 1**, the first process, and **every other process descends from it**. If PID 1 ever exits, the kernel panics (the message includes "Attempted to kill init!"), because nothing would be left to manage the system.

**Job:** bring the machine from "bare kernel" to "ready for use".

- systemd reads its **default target** (`systemctl get-default`). A **target** is a named goal, a milestone made of many services. `multi-user.target` is a text-mode server. `graphical.target` is a desktop.
- It works out the **dependencies** ("the web server needs the network, the network needs the drivers") and starts services **in parallel** wherever it can. That is why modern systems boot in seconds.
- It mounts the other filesystems (from `/etc/fstab`), starts networking, SSH, logging and your services.
- When the default target is reached, the system is up.

This is exactly where **Q8** begins. The answer "systemd is PID 1, the init system and service manager" is the last step of the boot story. (Lesson 6.1.)

> **Try it** In the [playground](/playground), run `ps -ef | head -3`. The process with PID 1 is listed as `/sbin/init`, which on Ubuntu is systemd, and its parent (PPID) is 0: nothing in user space started it, the kernel did. Then run [`systemctl`](/commands/systemctl) `get-default` to see the target this machine boots towards.

### Stage 6: Ready for use

A login prompt on the console, **sshd** listening on port 22, a graphical login screen on a desktop. On a cloud VM, **cloud-init** also runs at the first boot to apply your settings (Lesson 8.3).

---

## 4. A concrete example with numbers

systemd can tell you how long each part took. On a real Ubuntu machine booted through UEFI, `systemd-analyze` prints a line like this (the numbers here are **illustrative**, not from a real machine):

```text
Startup finished in 2.1s (firmware) + 3.4s (loader) + 6.3s (kernel) + 9.7s (userspace) = 21.5s
```

Match each part to the story:

| Part      | Stage                                                                        |
| --------- | ---------------------------------------------------------------------------- |
| firmware  | Stage 1: POST and finding the boot disk                                      |
| loader    | Stage 2: GRUB and its menu timeout                                           |
| kernel    | Stages 3 and 4: kernel start-up **and** the initramfs mounting the real root |
| userspace | Stage 5: systemd starting services                                           |

Why is the initramfs inside "kernel"? On Ubuntu 22.04 and 24.04 the initramfs is a set of shell scripts, not systemd, so systemd cannot time it separately. Distributions whose initramfs runs systemd (Fedora, for example) show an extra `(initrd)` part. Many virtual machines do not report firmware and loader times, so you may see only kernel and userspace.

To find out what was slow in the last part, use `systemd-analyze blame` (slowest units first) and `systemd-analyze critical-chain` (the chain that actually set the total time).

---

## 5. The kernel command line

GRUB hands the kernel a list of settings. You can read the ones used for this boot with [`cat`](/commands/cat) `/proc/cmdline`. (`/proc` is not a folder on disk: the kernel generates its files on the fly when you read them.) A typical result (illustrative):

```text
BOOT_IMAGE=/boot/vmlinuz-6.8.0-45-generic root=UUID=... ro quiet splash
```

| Setting          | Meaning                                                                                                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `BOOT_IMAGE=...` | Which kernel file GRUB loaded                                                                                                                                                   |
| `root=UUID=...`  | **Which disk holds the real root.** A _UUID_ is a long unique ID written into each filesystem, so the right disk is found even if disks are renamed. The initramfs looks for it |
| `ro`             | Mount the root **read-only** at first, so it can be checked before changes are made                                                                                             |
| `quiet splash`   | Hide the boot messages and show a logo                                                                                                                                          |

Because this line decides what the kernel does, pressing **`e`** at the GRUB menu to change it for one boot is a powerful recovery trick. For example, adding `systemd.unit=rescue.target` boots into a minimal rescue shell.

> **Try it** In the [playground](/playground), run `cat /proc/cmdline`. Find `BOOT_IMAGE=` (the kernel file) and `root=` (the root disk). This machine has no `quiet splash` because it is a server with no boot logo.

---

## 6. Several kernels, and the difference between installed and running

Ubuntu keeps your **previous kernels** installed. At the GRUB menu, **Advanced options for Ubuntu** lists them. If a new kernel breaks something (a driver stops working, or it will not boot), pick the **older kernel that worked** and you have your system back. Then remove or hold the faulty one.

The part that surprises people:

| Fact                                                | Detail                                                                                              |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| A kernel is only **files**                          | `/boot/vmlinuz-<version>`, `/boot/initrd.img-<version>`, and modules under `/lib/modules/<version>` |
| **Installing** a kernel only copies those files     | It does **not** change the system that is running right now                                         |
| The kernel in use changes **only at the next boot** | Whichever one GRUB starts (by default the newest)                                                   |
| [`uname`](/commands/uname) `-r`                     | Shows the **running** kernel                                                                        |
| [`apt`](/commands/apt) `autoremove`                 | Cleans up old kernels, usually keeping the running one and a previous one as a fallback             |

> **Common mistake** "I updated the kernel but `uname -r` still shows the old version, so the update failed." It did not fail: **you have not rebooted yet.** (Livepatch can fix some security problems without a reboot, but it does not replace the kernel version.)

> **Try it** In the [playground](/playground), compare `uname -r` (the running kernel) with `ls /boot` (the installed kernel files). Here they match. After a kernel update on a real machine, `/boot` would gain a newer version while `uname -r` stays the same until the reboot.

GRUB's menu file `/boot/grub/grub.cfg` is **generated**. Do not edit it by hand. Change `/etc/default/grub` or the scripts in `/etc/grub.d/`, then run `sudo update-grub`.

---

## 7. Why a container does not boot (and a VM does)

A **VM** pretends to be a whole computer, so it goes through the same chain: virtual firmware, a bootloader, **its own kernel**, an initramfs, and systemd. A **cloud instance** is a VM, so it boots this way too.

A **container** is a **process** on the host's already-running kernel, placed in its own _namespaces_ (a kernel feature that gives a process a private view of processes, files and network). There is nothing to boot.

|                          | VM (and a cloud instance)   | Container                                |
| ------------------------ | --------------------------- | ---------------------------------------- |
| Firmware and bootloader  | **Yes** (virtual)           | **No**                                   |
| Own kernel and initramfs | **Yes**                     | **No**, it uses the host's kernel        |
| Init system              | A full systemd boot         | Usually **one application** as PID 1     |
| "Starting" means         | Booting an operating system | **Starting a process** in new namespaces |
| Time                     | Seconds to tens of seconds  | Milliseconds                             |

This answers Q14's follow-up "why are containers so much faster to start?": they skip every stage of this lesson. (Lesson 8.1.)

---

## 8. When boot breaks: find the stage from the symptom

Because boot is a chain, the **last thing you see** tells you **which link broke**. The wording varies between versions, so treat these as typical.

```mermaid title="Which stage broke? Read the last thing on screen"
flowchart TD
  A[Last thing on screen] --> B["No bootable device"]
  A --> C["grub> prompt"]
  A --> D["Kernel panic: cannot mount root"]
  A --> E["(initramfs) prompt"]
  A --> F["Emergency mode or long start job"]
  B --> B2["Firmware: boot order, disk"]
  C --> C2["GRUB: files or config"]
  D --> D2["Kernel or initramfs: driver, root="]
  E --> E2["initramfs: root disk not found"]
  F --> F2["systemd: often /etc/fstab"]
```

| What you see                                                                   | Stage          | Usual cause                                                                     | First move                                                    |
| ------------------------------------------------------------------------------ | -------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| Nothing, or "No bootable device"                                               | 1. Firmware    | Wrong boot order, disk not detected                                             | Check the boot order in firmware setup                        |
| A `grub>` or `grub rescue>` prompt                                             | 2. Bootloader  | GRUB cannot find its files or config                                            | Boot a live USB and reinstall or repair GRUB                  |
| `Kernel panic - not syncing: VFS: Unable to mount root fs`                     | 3 to 4. Kernel | The initramfs lacks a driver, or `root=` is wrong                               | Boot an older kernel, then rebuild with `update-initramfs -u` |
| An `(initramfs)` prompt with "ALERT! ... does not exist. Dropping to a shell!" | 4. initramfs   | It could not find the root disk (wrong UUID, missing driver, disk not detected) | Check the `root=` UUID and the disk                           |
| "A start job is running for ..." (waits about 90 seconds)                      | 5. systemd     | A unit is waiting, often a missing disk in `/etc/fstab`                         | Fix the `fstab` entry                                         |
| "You are in emergency mode"                                                    | 5. systemd     | A required unit failed, often a bad `fstab` line                                | Run `journalctl -xb`                                          |
| Boots, but slowly                                                              | 5. systemd     | Some units are slow                                                             | `systemd-analyze blame`                                       |

**Tools to look at a boot:**

| Task                                 | Command                                                       |
| ------------------------------------ | ------------------------------------------------------------- |
| Logs of this boot (and the previous) | [`journalctl`](/commands/journalctl) `-b` (previous: `-b -1`) |
| Kernel messages                      | [`dmesg`](/commands/dmesg) or `journalctl -k`                 |
| Timing                               | `systemd-analyze`, `blame`, `critical-chain`                  |
| Default target                       | `systemctl get-default`                                       |
| Which kernel, and its settings       | `uname -r`, `cat /proc/cmdline`                               |
| Booted via UEFI or BIOS?             | `[ -d /sys/firmware/efi ] && echo UEFI \|\| echo BIOS`        |
| UEFI boot entries                    | `efibootmgr -v`                                               |

**Two special systemd modes** for trouble: **rescue** (`rescue.target`) gives a minimal system with a root shell, and **emergency** (`emergency.target`) gives only a root shell with the root filesystem read-only.

---

## 9. Common misconceptions

| People say                                      | Correct                                                                                          |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| "The kernel starts the bootloader."             | **The bootloader starts the kernel.**                                                            |
| "BIOS is the operating system."                 | Firmware only finds and starts the next stage.                                                   |
| "I installed a new kernel, so I am running it." | Only after a **reboot**. `uname -r` shows the truth.                                             |
| "initramfs is my real filesystem."              | It is a **temporary** toolbox in RAM, discarded after the real root is mounted.                  |
| "systemd is the kernel."                        | systemd is an ordinary program, the **first user-space process** (PID 1), started by the kernel. |
| "Containers boot quickly."                      | They **do not boot**. They start a process on the host's kernel.                                 |

---

## 10. Tell it like this

**The 30-second version**

> "At power-on the firmware tests the hardware and starts the bootloader, GRUB on Ubuntu. GRUB loads the kernel and an initramfs into memory. The kernel starts, and the initramfs, a small temporary filesystem, loads the drivers needed to mount the real root disk. Then the kernel starts systemd as PID 1, which brings up the services until it reaches the default target."

**The 60-second version (adds the why)**

> "Boot is a chain, and each stage is only smart enough to load the next one. Firmware is simple, so it just finds GRUB. GRUB understands filesystems, so it loads the kernel and an initramfs. The kernel takes over the hardware, but it has a chicken-and-egg problem: the real root disk may need drivers that live on that disk, such as RAID, LVM or encryption. The initramfs solves that, because it carries those drivers in memory, mounts the real root, and then is discarded. After that the kernel starts systemd as PID 1, which starts services in parallel until the default target is reached. If a kernel update breaks something, I can pick an older kernel from GRUB's advanced menu. And containers skip all of this, because they are just processes on the host's running kernel."

**Hook to Q8:** end with "...which starts systemd as PID 1", so the interviewer's natural next question is "What is systemd?"

---

## 11. Self-test

<details>
<summary>1. Why does boot happen in a chain of stages, and not all at once?</summary>

At power-on the CPU can only run the firmware. Each stage is clever enough to load only the next, more capable one, so the machine "pulls itself up" step by step.
</details>

<details>
<summary>2. Order the stages.</summary>

Firmware, bootloader (GRUB), kernel, initramfs, switch to the real root, systemd (PID 1), default target and services.
</details>

<details>
<summary>3. What problem does initramfs solve?</summary>

The kernel needs drivers or tools (RAID, LVM, encryption, NVMe, virtio) to mount the real root, but those are stored on the root itself. The initramfs carries them in RAM, breaking the loop.
</details>

<details>
<summary>4. What does the root= setting on the kernel command line do?</summary>

It tells the kernel and the initramfs which disk holds the real root filesystem.
</details>

<details>
<summary>5. I installed a new kernel, but uname -r shows the old one. Why?</summary>

Installing only places files in /boot. The new kernel runs after the next reboot.
</details>

<details>
<summary>6. A kernel update broke the system. What do you do?</summary>

Reboot, open GRUB's Advanced options for Ubuntu, boot an older working kernel, then remove or hold the faulty one.
</details>

<details>
<summary>7. You see an (initramfs) prompt saying a device does not exist. Which stage failed?</summary>

The initramfs stage. It could not find or open the root disk, so check the root= UUID, the driver and whether the disk is detected.
</details>

<details>
<summary>8. Why do containers not boot?</summary>

They have no firmware, bootloader or kernel of their own. A container is a process on the host's running kernel.
</details>

<details>
<summary>9. Why does the kernel panic if PID 1 exits?</summary>

PID 1 is the ancestor of every process and adopts orphans. With it gone, nothing could manage the system.
</details>

<details>
<summary>10. You encrypted the root disk but forgot to rebuild the initramfs. Where would the next boot stop, and why?</summary>

In the initramfs stage. The old initramfs has no tools to ask for the passphrase and unlock the disk, so it cannot find or mount the real root and drops you to an `(initramfs)` prompt. Rebuilding with `sudo update-initramfs -u` puts those tools in the toolbox.
</details>

<details>
<summary>11. <code>systemd-analyze</code> reports 2 seconds in the kernel and 40 seconds in userspace. Where do you look next?</summary>

Userspace is systemd starting services, so the time went there, not into firmware or the kernel. Run `systemd-analyze blame` to see the slowest units and `systemd-analyze critical-chain` to see which chain actually held up the boot.
</details>

<details>
<summary>12. The kernel command line says <code>ro</code>, yet the system writes files all day. Why is that not a contradiction?</summary>

`ro` applies only to the first mount of the root filesystem, so it can be checked before anything changes it. Later in the boot, systemd remounts the root with the options in `/etc/fstab`, normally read-write.
</details>

---

## 12. Summary

Boot is a **chain of handovers**. Firmware finds GRUB. GRUB loads a kernel and an initramfs. The kernel takes control, and the initramfs, a temporary toolbox in RAM, loads the drivers needed to mount the real root. The kernel then starts systemd as PID 1, which starts services in parallel until the default target is reached. Several kernels can be installed, but only the one chosen at boot is running, so an older kernel is a fallback in GRUB. Containers do not boot. They start a process on the host's kernel.

**Connects to:** Lesson 1.1 (kernel vs shell), Lesson 3.1 (PID 1, processes), Lesson 6.1 (systemd), Lesson 8.1 (containers vs VMs), Lesson 8.3 (cloud-init).
