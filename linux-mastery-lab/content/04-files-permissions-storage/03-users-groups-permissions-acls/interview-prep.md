# Interview Prep: Users, Groups, Permissions and ACLs (supports Q7, Q10)

**Q. Explain Linux file permissions.**
Each file has an owner, a group and others, each with read (4), write (2) and execute (1). `ls -l` shows them as `rwxr-xr-x`. The kernel checks one class only: owner if you own it, else group, else others. Root bypasses the read and write checks (and needs only one x bit to execute).

**Q. What does `chmod 640` mean?**
Owner read and write, group read, others nothing.

**Q. What do r, w, x mean on a directory?**
List names, create/delete/rename entries (with x), and traverse. Deleting a file depends on the directory's write and execute, not the file's permissions.

**Q. Why can I delete a file I can't write to?**
Deleting modifies the directory entry. I have write and execute on the directory, so I can remove it (unless the sticky bit blocks me).

**Q. What is the sticky bit?**
On a directory such as `/tmp`, it restricts deletion and renaming to the entry's owner, the directory's owner and root.

**Q. What are setuid and setgid?**
setuid makes an executable run with its owner's privileges (`passwd`). setgid makes an executable run with the file's group, and on directories makes new files inherit the directory's group. Setuid is ignored on scripts.

**Q. What is umask?**
A mask of permission bits removed from newly created files (which start from 666) and directories (which start from 777). 022 gives 644 and 755. It removes bits rather than subtracting numbers.

**Q. Difference between `/etc/passwd` and `/etc/shadow`?**
`passwd` is world-readable account info (name, UID, GID, home, shell). `shadow` holds the password hashes and ageing rules and is readable only by root and the `shadow` group, so ordinary users cannot copy the hashes to crack them.

**Q. `useradd` vs `adduser`?**
On Debian/Ubuntu, `adduser` is an interactive, friendly frontend applying defaults. `useradd` is the low-level tool, and needs `-m` for a home and a separate `passwd`.

**Q. What does `usermod -aG` do and why `-a`?**
Appends a supplementary group. Without `-a`, `-G` replaces the existing list.

**Q. I added a user to a group but it doesn't work.**
Group lists are read at login. The user must log in again, or use `newgrp`. Check with `id`.

**Q. `sudo` vs `su -`?**
`sudo` runs one command with privileges according to sudoers, using your own password. `su -` starts a login shell as another user and needs their password.

**Q. What is a service account?**
A non-login account (nologin shell) that runs a daemon with just the access it needs, containing the damage of a compromise.

**Q. What is an ACL?**
Extra permission entries for specific users or groups beyond owner, group, others. Set with `setfacl`, read with `getfacl`.

**Q. What is the ACL mask?**
The upper limit on effective permissions for named users and groups and the owning group. Effective = entry AND mask.

**Q. Why did `chmod` break my ACL?**
On a file with an ACL, the group bits in `ls -l` represent the mask. `chmod g-w` lowers the mask, reducing every named entry's effective rights.

**Q. How do you give a team a shared directory where new files belong to the team?**
`chgrp team dir; chmod 2770 dir` (setgid). Add default ACLs for finer access.

**Q. Setgid directory vs default ACL?**
Setgid: new files inherit the group. Default ACL: new files inherit named user and group entries.

**Q. How do you see why access is denied along a path?**
`namei -l /full/path` shows permissions of each component.

## Traps

"Delete needs write on the file." · "chmod 777." · "Owner falls back to group." · "setuid on scripts."
