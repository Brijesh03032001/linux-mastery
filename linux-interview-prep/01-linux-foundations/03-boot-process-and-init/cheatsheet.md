# Cheat Sheet: Boot Process and Init

![Boot chain](diagrams/boot-chain.png)

**Big idea:** boot is a chain. Each stage is only clever enough to load the next, cleverer one.

## Order
Firmware (UEFI/BIOS) → Bootloader (GRUB) → Kernel → initramfs → real root → `/sbin/init` = **systemd (PID 1)** → default target → services.

## Key facts
- **Why initramfs:** the root disk may need drivers (RAID, LVM, encryption, NVMe, virtio) that are stored *on* that disk. The initramfs carries them in RAM, mounts the real root, then is discarded.
- **initramfs**: temporary root with drivers/tools (RAID, LVM, crypt, NVMe, virtio) to mount the real root. Rebuild: `update-initramfs -u`.
- **GRUB**: `/boot/grub/grub.cfg` is generated. Edit `/etc/default/grub`, run `update-grub`. `e` edits an entry once. Older kernels: **Advanced options for Ubuntu**.
- **Installed vs running kernel**: files in `/boot`. `uname -r` = running. Changes at reboot.
- **ESP**: FAT partition at `/boot/efi`. **Secure Boot**: signed shim, GRUB, kernel.
- **Containers**: no boot. Start a process on the host kernel.

## Debugging
`journalctl -b` · `dmesg` · `systemd-analyze` / `blame` / `critical-chain` · `systemctl get-default` · `cat /proc/cmdline`.

## Failure points (the last thing you see tells you the stage)

| Symptom | Stage |
|---|---|
| No bootable device | Firmware |
| `grub>` prompt | Bootloader |
| Kernel panic, cannot mount root | Kernel or initramfs |
| `(initramfs)` shell, device does not exist | initramfs |
| Emergency mode, a start job waiting | systemd |

## Targets
`rescue.target` (minimal), `emergency.target` (root shell only), `multi-user.target`, `graphical.target`.

## Do not say
"The kernel starts the bootloader." · "Containers boot."
