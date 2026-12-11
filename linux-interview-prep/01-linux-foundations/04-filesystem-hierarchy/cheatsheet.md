# Cheat Sheet: Filesystem Hierarchy

![Tree](diagrams/fhs-tree.png)

| Path | Purpose |
|---|---|
| `/` | Root of the tree |
| `/etc` | System configuration |
| `/usr` | Installed software (`bin`, `sbin`, `lib`, `share`) |
| `/bin /sbin /lib` | Symlinks to `/usr/...` on modern Ubuntu |
| `/usr/local` | Hand-installed software |
| `/opt` | Add-on applications |
| `/var` | Changing data |
| `/var/log` | Logs |
| `/var/lib` | Persistent application state |
| `/home`, `/root` | Users' files, root user's home |
| `/srv` | Data served by this machine |
| `/tmp` | Temporary (sticky bit, never durable) |
| `/run` | Runtime state (memory-backed) |
| `/boot` | Kernels, initramfs, GRUB |
| `/dev` | Devices (virtual) |
| `/proc` | Kernel and process info (virtual) |
| `/sys` | Devices and kernel settings (virtual) |
| `/mnt`, `/media` | Conventional mount points |

**Where to look:** config `/etc` · logs `journalctl` and `/var/log` · state `/var/lib` · software `/usr` · users `/home` · commands `type -a`.
**Tools:** `findmnt`, `df -h`, `mount`, `ls -ld`.
