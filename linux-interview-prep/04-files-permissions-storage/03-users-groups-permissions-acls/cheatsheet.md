# Cheat Sheet: Users, Groups, Permissions and ACLs

![Access decision](diagrams/acl-evaluation.png)

## Accounts
UID 0 = root. Regular UID ≥ 1000. Service accounts: low UID, `nologin`. Files: `/etc/passwd` (name:x:UID:GID:comment:home:shell), `/etc/shadow` (hashes, root only), `/etc/group`.

| Task | Command |
|---|---|
| Who | `whoami`, `id`, `groups`, `getent passwd u` |
| Add (friendly) | `adduser u` |
| Add (low-level) | `useradd -m -s /bin/bash u` |
| Password | `passwd u` |
| Add to group | `usermod -aG g u` (**`-a` appends**) |
| Delete | `userdel u`, `userdel -r u` (also home) |
| Switch | `su - u`, `sudo cmd` (`visudo`) |

New group needs **new login** (or `newgrp`).

## Permissions

| | File | Directory |
|---|---|---|
| r = 4 | read | list names |
| w = 2 | modify | create/delete/rename (**needs x**) |
| x = 1 | execute | traverse |

- **One class applied**: owner, else group, else others. No fall-through.
- **Delete** a file = **w + x on the parent directory**. **Traversal** = x on every parent.
- `chmod u+x`, `chmod 755`, `chown user:group`, `chgrp`.
- `755 rwxr-xr-x` · `644 rw-r--r--` · `640` · `600` · `700`.

## umask
Base 666 files, 777 dirs, minus umask. `022` → 644 / 755. `002` → 664 / 775.

## Special bits

| Bit | Value | Effect |
|---|---|---|
| setuid | 4000 | Run as file owner (`passwd`). Ignored on scripts |
| setgid | 2000 | Run as file group. On dirs: new files inherit group |
| sticky | 1000 | On dirs: only owner/dir owner/root may delete (`/tmp`) |

Shared dir: `chgrp team d; chmod 2770 d`.

## ACLs
`setfacl -m u:asha:r f` · `-m g:qa:rw` · `-x` · `-b` · `-d` (default, inherited) · `-R` · `getfacl f`. `+` in `ls -l`.
Entries: `user::` owner · `user:name:` named user · `group::` · `group:name:` · **`mask::`** · `other::`.
**Effective = entry AND mask.** `chmod` on group bits **changes the mask**.

## Do not say
"Deleting needs file write." · "chmod 777." · "Owner falls back to group."
