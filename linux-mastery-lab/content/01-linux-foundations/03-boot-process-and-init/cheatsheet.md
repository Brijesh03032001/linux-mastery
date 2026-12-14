# Cheat Sheet: Boot Process and Init

![Boot chain](diagrams/boot-chain.png)

**Big idea:** boot is a chain. Each stage is only clever enough to load the next, cleverer one.

## Order

Firmware (UEFI/BIOS) → Bootloader (GRUB) → Kernel → initramfs → real root → `/sbin/init` = **systemd (PID 1)** → default target → services.

| Stage           | Job                                                  | Limit (why the next stage exists)     |
| --------------- | ---------------------------------------------------- | ------------------------------------- |
| Firmware        | POST, find a boot device, load its first program     | Reads only simple things (FAT)        |
| GRUB            | Menu, load kernel + initramfs, pass the command line | Cannot run a system                   |
| Kernel          | Memory, scheduler, built-in drivers                  | May lack the driver for the root disk |
| initramfs       | Load drivers, RAID/LVM/decrypt, mount real root      | Temporary; discarded after the switch |
| systemd (PID 1) | Start services in dependency order, in parallel      | (last stage)                          |

## Key facts

- **Why initramfs:** the root disk may need drivers (RAID, LVM, encryption, NVMe, virtio) that are stored _on_ that disk. The initramfs carries them in RAM, mounts the real root, then is discarded. Rebuild: `sudo update-initramfs -u`.
- **GRUB**: `/boot/grub/grub.cfg` is generated. Edit `/etc/default/grub`, run `sudo update-grub`. `e` edits an entry for one boot. Older kernels: **Advanced options for Ubuntu**.
- **Installed vs running kernel**: installing puts files in `/boot`; `uname -r` = running. Changes only at reboot.
- **ESP**: small FAT partition at `/boot/efi`. **Secure Boot**: signed shim → GRUB → kernel, each checking the next.
- **PID 1** exits → kernel panic ("Attempted to kill init!").
- **Containers**: no boot. Start a process on the host kernel.

## Files

| Path                     | What                             |
| ------------------------ | -------------------------------- |
| `/boot/vmlinuz-<ver>`    | Compressed kernel                |
| `/boot/initrd.img-<ver>` | initramfs                        |
| `/lib/modules/<ver>`     | Kernel modules (drivers)         |
| `/boot/efi`              | EFI System Partition             |
| `/etc/default/grub`      | GRUB settings you edit           |
| `/proc/cmdline`          | Kernel command line of this boot |
| `/etc/fstab`             | Filesystems mounted at boot      |

## Kernel command line

| Setting                      | Means                                                    |
| ---------------------------- | -------------------------------------------------------- |
| `root=UUID=...`              | Which filesystem is the real root                        |
| `ro`                         | Mount root read-only first (remounted later per `fstab`) |
| `quiet splash`               | Hide messages, show a logo                               |
| `systemd.unit=rescue.target` | Boot to rescue mode (add once with `e` in GRUB)          |

## Debugging

| Command                                                | Shows                                                         |
| ------------------------------------------------------ | ------------------------------------------------------------- |
| `journalctl -b` / `-b -1`                              | Logs of this boot / the previous one                          |
| `journalctl -xb`                                       | This boot, with explanations (emergency mode advice)          |
| `dmesg`, `journalctl -k`                               | Kernel messages                                               |
| `systemd-analyze`                                      | Time per stage (on Ubuntu, initramfs time is inside "kernel") |
| `systemd-analyze blame` / `critical-chain`             | Slowest units / the chain that set the total                  |
| `systemctl get-default`                                | Default target                                                |
| `uname -r`, `cat /proc/cmdline`                        | Running kernel and its settings                               |
| `[ -d /sys/firmware/efi ] && echo UEFI \|\| echo BIOS` | How this machine booted                                       |
| `efibootmgr -v`                                        | UEFI boot entries                                             |

## Failure points (the last thing you see tells you the stage)

| Symptom                                    | Stage               | First move                               |
| ------------------------------------------ | ------------------- | ---------------------------------------- |
| No bootable device                         | Firmware            | Boot order, disk detected?               |
| `grub>` or `grub rescue>` prompt           | Bootloader          | Repair GRUB from a live USB              |
| Kernel panic, cannot mount root            | Kernel or initramfs | Older kernel, then `update-initramfs -u` |
| `(initramfs)` shell, device does not exist | initramfs           | Check `root=` UUID, driver, disk         |
| Emergency mode, a start job waiting        | systemd             | Often `/etc/fstab`; `journalctl -xb`     |

## Targets

`rescue.target` (minimal system, root shell), `emergency.target` (root shell only, root read-only), `multi-user.target` (text server), `graphical.target` (desktop).

## Do not say

"The kernel starts the bootloader." · "Containers boot." · "I installed the kernel, so it is running."
