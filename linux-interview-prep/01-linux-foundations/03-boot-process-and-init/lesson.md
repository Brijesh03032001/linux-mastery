# Lesson 1.2: The Boot Process and Init

> **Syllabus topic (supports Q8 and Q14).** Firmware, bootloader, kernel, initramfs, init system. GRUB and older kernels. Installed vs booted kernel. Why containers do not boot like VMs.
> **Priority:** Medium. **Reading time:** about 20 minutes.

## What you will be able to do after this lesson

- Name and order the boot stages, and say what each does.
- Explain what `initramfs` is for.
- Explain GRUB and how to boot an older working kernel.
- Explain why having several kernels installed is different from running one.
- Explain why containers do not perform the same boot as a VM.

---

## 1. Start with starting a car on a cold morning

You turn the key. First a small electronic unit checks the battery and sensors (**firmware**). It hands over to the starter motor (**bootloader**), which turns the engine over until it fires (**kernel**). The engine briefly runs on a rough, fast-idle mixture until the oil is flowing (**initramfs**), and then it settles to normal running (**the real root filesystem**), after which the dashboard comes alive and all systems start (**systemd and services**).

Each stage exists only to get the next, more capable one running.

![The boot sequence](diagrams/boot-detail.png)

---

## 2. The stages

| # | Stage | What it does |
|---|---|---|
| 1 | **Firmware** (UEFI, or legacy BIOS) | Runs when power is applied. Tests hardware, picks a boot device. With UEFI it loads a bootloader from the **EFI System Partition** (mounted at `/boot/efi`). With Secure Boot, signed code is checked (on Ubuntu a signed `shim` loads GRUB) |
| 2 | **Bootloader** (GRUB 2 on Ubuntu) | Shows a menu (hold `Shift` on BIOS or press `Esc` on UEFI if it is hidden), loads the chosen **kernel** and **initramfs** into RAM, passes **kernel command-line parameters** |
| 3 | **Kernel** | Starts, initialises memory management, the scheduler and the drivers built into it. It then unpacks the initramfs as a temporary root |
| 4 | **initramfs** | A small compressed filesystem with tools and driver modules, used to reach the real root |
| 5 | **Switch to real root** | Once the real root filesystem is mounted, control moves to it, and the kernel runs `/sbin/init` |
| 6 | **init system** (**systemd**, PID 1) | Mounts the remaining filesystems, starts services in parallel, and reaches the **default target** |
| 7 | **User space ready** | Login prompt, SSH, your applications |

### What initramfs is for

The kernel needs to mount the root filesystem to continue, but that may sit on something that needs **drivers or tools not built into the kernel**: a RAID array, **LVM**, an **encrypted** volume (a passphrase must be asked for first), a network disk, or a **virtio/NVMe** controller in a VM or cloud instance. The initramfs carries those modules and scripts, brings the storage up, and mounts the real root. Then it steps aside. After changing storage or encryption configuration, regenerate it with `update-initramfs -u`.

### Init and PID 1

The kernel's last boot job is to start one user-space program, `/sbin/init`, which on Ubuntu is a link to **systemd**. It becomes **PID 1**, the ancestor of all processes. If PID 1 exits, the kernel panics. (Lesson 6.1.)

---

## 3. GRUB, and booting an older kernel

- GRUB reads `/boot/grub/grub.cfg`, which is **generated**. Do not edit it by hand. Change `/etc/default/grub` and the scripts in `/etc/grub.d/`, then run `sudo update-grub`.
- Ubuntu keeps previous kernels installed. At the GRUB menu, **Advanced options for Ubuntu** lists them. If a new kernel update breaks something (a driver, a boot failure), pick the **older working kernel** to get the system back, then remove or hold the faulty one.
- You can press `e` on a menu entry to **edit the kernel command line temporarily**, for example to add `systemd.unit=rescue.target` for a rescue shell.

### Installed kernels versus the running kernel

| Fact | Detail |
|---|---|
| Kernels are **files** in `/boot` | `vmlinuz-6.x.x-generic` and `initrd.img-6.x.x-generic`, with modules under `/lib/modules/<version>` |
| **Installing** a kernel package only copies files | It does **not** switch the running system |
| The kernel in use changes **only at the next boot** | The one you choose in GRUB (default: the newest) |
| `uname -r` | Shows the **running** kernel |
| Cleaning up | `apt autoremove` removes old unused kernels, usually keeping the current and one previous |

This answers "I updated the kernel but `uname -r` shows the old one": **you have not rebooted yet**. (Live patching can fix some security issues without reboot, but does not replace the kernel version.)

---

## 4. Why containers do not boot like VMs

| | VM | Container |
|---|---|---|
| Firmware, bootloader | **Yes** (virtual) | **No** |
| Own kernel and initramfs | **Yes** | **No**. Uses the host's already-running kernel |
| Init system | Full systemd boot | Usually just **one application process** as PID 1 |
| "Start-up" means | Boot an operating system | Start a process, in new namespaces |

So a container's "boot" is a process start, taking milliseconds. This is why a container image has `/boot` but nothing runs from it. (Lesson 8.1.)

---

## 5. Seeing and debugging boot

| Task | Command |
|---|---|
| Logs of the current boot | `journalctl -b` (previous: `-b -1`) |
| Kernel messages | `dmesg`, `journalctl -k` |
| How long did boot take, and what was slow? | `systemd-analyze`, `systemd-analyze blame`, `systemd-analyze critical-chain` |
| Which target is the default? | `systemctl get-default` |
| Which kernel is running, and how was it started? | `uname -r`, `cat /proc/cmdline` |

Where a failure can happen: **firmware** (no boot device), **bootloader** (GRUB error or `grub>` prompt), **kernel** (panic, cannot mount root), **initramfs** (drops to a `(initramfs)` shell, wrong root device or missing driver), **systemd** (a failed or timing-out unit, emergency mode).

---

## 6. Tell it like this (about 50 seconds)

> "On power-on the firmware, UEFI or BIOS, finds a boot device and starts the bootloader, GRUB on Ubuntu. GRUB loads the kernel and an initramfs into memory. The kernel initialises, and the initramfs, a small temporary filesystem, loads any drivers needed to reach the real root filesystem, such as RAID, LVM, encryption or virtio, and mounts it. Then the kernel starts `/sbin/init`, which is systemd, as PID 1, and it brings up services until it reaches the default target. If a new kernel breaks something, I can pick an older one from GRUB's advanced menu. And containers skip all of this, since they just start a process on the host's running kernel."

---

## 7. Self-test

<details>
<summary>1. Order the boot stages.</summary>

Firmware, bootloader, kernel, initramfs, switch to the real root, init (systemd, PID 1), services.
</details>

<details>
<summary>2. What does initramfs do?</summary>

Provides early user space with the drivers and tools needed to find and mount the real root filesystem (RAID, LVM, encryption, NVMe and so on).
</details>

<details>
<summary>3. How do you boot an older kernel?</summary>

At the GRUB menu choose Advanced options for Ubuntu and select the older kernel.
</details>

<details>
<summary>4. I installed a new kernel but <code>uname -r</code> shows the old one. Why?</summary>

Installing only places files in `/boot`. The new kernel runs after the next reboot.
</details>

<details>
<summary>5. Why do containers not boot?</summary>

They have no kernel or firmware of their own. They start a process on the host's kernel.
</details>

---

## 8. Summary

Firmware starts the bootloader (GRUB), which loads a kernel and an initramfs. The kernel uses the initramfs to reach the real root filesystem, then starts systemd as PID 1, which brings up the services. Several kernels can be installed, but only the one chosen at boot runs, so an older kernel is a fallback in GRUB. Containers do not boot. They start a process on the host's kernel.
