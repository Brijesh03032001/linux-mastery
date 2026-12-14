# Interview Prep: apt and dpkg (supports Q16)

**Q. What is the difference between `apt update` and `apt upgrade`?**
`update` refreshes the local package index from the repositories and installs nothing. `upgrade` installs newer versions of installed packages, based on that index.

**Q. `apt` vs `dpkg`?**
`apt` is high-level: it reads repositories, resolves and downloads dependencies, and calls `dpkg`. `dpkg` is low-level: it installs one `.deb`, runs maintainer scripts, records state, and does not fetch dependencies.

**Q. `apt` vs `apt-get`?**
`apt` is the friendlier interactive interface. `apt-get` has stable output and is preferred in scripts.

**Q. What's in a `.deb`?**
Files, control metadata (name, version, architecture, dependencies), and maintainer scripts (`preinst`, `postinst`, `prerm`, `postrm`). Inspect with `dpkg -I` and `dpkg -c`.

**Q. `remove` vs `purge`?**
Remove deletes the package files but keeps configuration. Purge deletes configuration too.

**Q. `upgrade` vs `full-upgrade`?**
`upgrade` never removes packages. `full-upgrade` can remove or install packages to resolve dependencies.

**Q. How do you find which package provides a file?**
`dpkg -S /path/to/file` (installed), `apt-file search` (not installed).

**Q. What are Ubuntu's repository components?**
main, universe, restricted, multiverse. And pockets: release, `-security`, `-updates`, `-backports`.

**Q. How does apt know packages are trustworthy?**
Repositories sign their index (the `InRelease` file) with a GPG key, and apt verifies it against keys already on the machine. The signed index lists checksums of the package lists, which list checksums of each `.deb`, so every download is checked.

**Q. What is a PPA?**
A Personal Package Archive: an extra repository on Launchpad. Convenient, but its packages can replace system packages and their install scripts run as root, so add one only if you trust its owner.

**Q. How do you stop a package being upgraded?**
`sudo apt-mark hold pkg`.

**Q. Dependencies are broken after a failed install. What do you do?**
`sudo apt -f install` and `sudo dpkg --configure -a`.

**Q. How do you keep servers patched automatically?**
`unattended-upgrades` for security updates, plus `needrestart` to restart services and a reboot for kernel updates.

## Traps

"update installs updates." · "dpkg resolves dependencies." · "remove deletes config."
