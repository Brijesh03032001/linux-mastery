# Cheat Sheet: Boot Process and Init

![Boot](diagrams/boot-detail.png)

## Order
Firmware (UEFI/BIOS) → Bootloader (GRUB) → Kernel → initramfs → real root → `/sbin/init` = **systemd (PID 1)** → default target → services.

## Key facts
- **initramfs**: temporary root with drivers/tools (RAID, LVM, crypt, NVMe, virtio) to mount the real root. Rebuild: `update-initramfs -u`.
- **GRUB**: `/boot/grub/grub.cfg` is generated. Edit `/etc/default/grub`, run `update-grub`. `e` edits an entry once. Older kernels: **Advanced options for Ubuntu**.
- **Installed vs running kernel**: files in `/boot`. `uname -r` = running. Changes at reboot.
- **ESP**: FAT partition at `/boot/efi`. **Secure Boot**: signed shim, GRUB, kernel.
- **Containers**: no boot. Start a process on the host kernel.

## Debugging
`journalctl -b` · `dmesg` · `systemd-analyze` / `blame` / `critical-chain` · `systemctl get-default` · `cat /proc/cmdline`.

## Failure points
Firmware (no boot device) · GRUB prompt · kernel panic or cannot mount root · `(initramfs)` shell · systemd emergency mode.

## Targets
`rescue.target` (minimal), `emergency.target` (root shell only), `multi-user.target`, `graphical.target`.

## Do not say
"The kernel starts the bootloader." · "Containers boot."
