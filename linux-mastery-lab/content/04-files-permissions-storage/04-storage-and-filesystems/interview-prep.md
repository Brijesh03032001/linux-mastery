# Interview Prep: Storage and Filesystems (supports Q3, Q11)

**Q. You attach a new volume to a server. What do you do?**
`lsblk` to find it. Check whether it has a filesystem (`lsblk -f`, `file -s`). If empty, `mkfs`. If it has data, skip `mkfs`. Create a mount point, `mount`, then add a UUID entry to `/etc/fstab` and test with `mount -a`.

**Q. Why mount and not format a volume that has data?**
It already has a filesystem. `mkfs` creates a new empty one and destroys access to the data.

**Q. Why use UUID in fstab?**
`/dev/sdX` or NVMe names can change between boots. The UUID identifies the filesystem stably.

**Q. What does `nofail` do?**
Lets the system boot even if that disk is missing or fails to mount.

**Q. How do you check disk usage?**
`df -h` for filesystems, `du -sh` and `du -h --max-depth=1` for directories, `lsblk` for devices, `df -i` for inodes.

**Q. `df` says disk is full but `du` doesn't add up. Why?**
A deleted file is still open in a process (`lsof +L1`), or data is hidden beneath a mount point, or filesystem overhead and reserved blocks.

**Q. "No space left on device" but `df -h` shows space.**
Out of inodes. `df -i`. Too many small files.

**Q. How do you free space held by a deleted open file?**
Find it with `sudo lsof +L1`, then restart the process holding it, or empty it in place with `sudo truncate -s 0 /proc/PID/fd/N`.

**Q. What is LVM and why use it?**
Logical Volume Manager: PVs join into a VG, carved into LVs holding filesystems. It allows online resizing, spanning disks, snapshots and moving data.

**Q. ext4 vs xfs?**
ext4: default on Ubuntu, can grow and shrink offline. xfs: great for large files and parallel I/O, can grow but not shrink.

**Q. How do you grow a filesystem after enlarging an EBS volume?**
After resizing the volume in AWS: `growpart` for the partition if there is one, then `resize2fs` on the device (ext4) or `xfs_growfs` on the mount point (xfs).

**Q. EBS vs instance store?**
EBS persists independently of the instance. Instance store is ephemeral local disk: it survives a reboot but is lost when the instance stops, terminates or its hardware fails.

**Q. What is a journal?**
A log where the filesystem records changes (by default on ext4, the metadata changes) before making them, so after a crash it replays the log instead of checking the whole disk.

**Q. What are disk quotas?**
Per-user or per-group limits on space or file count, with soft (grace period) and hard limits. Needs `usrquota`/`grpquota` mount options and `edquota`.

**Q. What does "target is busy" on umount mean?**
A process has files open or its working directory there. Find with `lsof` or `fuser -vm`.

**Q. What is a bind mount?**
Mounting an existing directory at another path, used heavily with containers.

## Traps

"Format it first." · "Use /dev/sdb1 in fstab." · "du and df must match." · "Reboot to test fstab."
