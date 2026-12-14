# Cheat Sheet: Users, Groups, Permissions and ACLs

![Access decision](diagrams/acl-evaluation.png)

## Accounts

| Item                 | Meaning                                                            |
| -------------------- | ------------------------------------------------------------------ |
| UID 0                | root: skips read/write checks; execute needs one `x` bit somewhere |
| UID ≥ 1000           | Regular users (Ubuntu)                                             |
| Low UID + `nologin`  | Service accounts (`www-data`, `sshd`): least privilege             |
| Primary group        | GID in `/etc/passwd`; given to new files                           |
| Supplementary groups | Extra memberships in `/etc/group`                                  |
| `/etc/passwd`        | `name:x:UID:GID:comment:home:shell`, world-readable                |
| `/etc/shadow`        | Password hashes and ageing; root and `shadow` group only (640)     |
| `/etc/group`         | `group:x:GID:member1,member2`                                      |

| Task            | Command                                                                         |
| --------------- | ------------------------------------------------------------------------------- |
| Who             | `whoami`, `id`, `groups`, `getent passwd u`                                     |
| Add (friendly)  | `adduser u`                                                                     |
| Add (low-level) | `useradd -m -s /bin/bash u` (then `passwd u`)                                   |
| Password / lock | `passwd u` / `usermod -L u`, `passwd -l u`                                      |
| Add to group    | `usermod -aG g u` (**`-a` appends**; `-G` alone replaces)                       |
| Delete          | `userdel u`, `userdel -r u` (also home)                                         |
| Switch          | `su - u` (their password), `sudo cmd` (your password; edit rules with `visudo`) |

New group needs a **new login** (or `newgrp g`). Check with `id`.

## Permissions

|       | File    | Directory                          |
| ----- | ------- | ---------------------------------- |
| r = 4 | read    | list names                         |
| w = 2 | modify  | create/delete/rename (**needs x**) |
| x = 1 | execute | traverse (reach names inside)      |

| Rule                  | Meaning                                                 |
| --------------------- | ------------------------------------------------------- |
| **One class applied** | Owner, else group, else others. **No fall-through**     |
| Delete a file         | **w + x on the parent directory**; file bits irrelevant |
| Traversal             | x on **every** parent (`namei -l path` to check)        |
| r without x (dir)     | Names only, no access                                   |
| x without r (dir)     | Access by known name, no listing                        |
| `chown`               | Root only. Owner may `chgrp` to own groups              |

| Octal         | Bits                      | Typical use                      |
| ------------- | ------------------------- | -------------------------------- |
| `755`         | `rwxr-xr-x`               | Programs, directories            |
| `644`         | `rw-r--r--`               | Ordinary files                   |
| `640`         | `rw-r-----`               | Group-readable config            |
| `600` / `700` | `rw-------` / `rwx------` | Private file / private directory |

`chmod u+x f` · `chmod g-w f` · `chmod o= f` · `chmod 640 f` · `chown user:group f` · `chgrp g f`.

## umask

| umask                | New file (from 666) | New dir (from 777) |
| -------------------- | ------------------- | ------------------ |
| `022`                | 644                 | 755                |
| `002` (Ubuntu users) | 664                 | 775                |
| `027`                | 640                 | 750                |
| `077`                | 600                 | 700                |

umask **removes bits**, it is not subtraction (`033` → files 644). New files are never executable.

## Special bits

| Bit    | Value | Effect                                                          | `ls -l`        |
| ------ | ----- | --------------------------------------------------------------- | -------------- |
| setuid | 4000  | Run as file owner (`passwd`). Ignored on scripts                | `rws` in owner |
| setgid | 2000  | Run as file group. On dirs: new files inherit the group         | `rws` in group |
| sticky | 1000  | On dirs: only file owner / dir owner / root may delete (`/tmp`) | `t` in others  |

Capital `S`/`T` = special bit set without the `x` under it. Shared dir: `chgrp team d; chmod 2770 d`.

## ACLs

| Command / entry                          | Meaning                                                   |
| ---------------------------------------- | --------------------------------------------------------- |
| `setfacl -m u:asha:r f` · `-m g:qa:rw f` | Add named user / named group                              |
| `-x u:asha` · `-b` · `-R`                | Remove one entry · remove all · recursive                 |
| `setfacl -d -m g:qa:rwx dir`             | Default ACL: inherited by new files (umask ignored there) |
| `getfacl f`                              | Show entries; `#effective:` marks entries cut by the mask |
| `+` in `ls -l`                           | File has an ACL                                           |
| `user::` · `user:name:`                  | Owner · named user                                        |
| `group::` · `group:name:`                | Owning group · named group                                |
| **`mask::`**                             | Ceiling for named users, owning group, named groups       |
| `other::`                                | Everyone else                                             |

**Effective = entry AND mask.** `chmod` on group bits **changes the mask** (fix: `setfacl -m m::rw f`).
Order: owner → named users → owning/named groups → others, no fall-through.

## Do not say

"Deleting needs file write." · "chmod 777." · "Owner falls back to group." · "umask is subtracted."
