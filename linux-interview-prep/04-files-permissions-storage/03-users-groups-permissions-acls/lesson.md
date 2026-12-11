# Lesson 4.3: Users, Groups, Permissions and ACLs

> **Syllabus topics 7 and 8 (supports Q7, Q10).** UID/GID, primary and supplementary groups. Root and service accounts. `/etc/passwd` vs `/etc/shadow`. `useradd` vs `adduser`. `passwd`, `usermod -aG`, `userdel`, `userdel -r`. `sudo`, `su -`, `whoami`, `getent`. Why an existing session does not acquire new groups. Owner, group, others. File vs directory permissions. `chmod`, numeric permissions, `chown`, `chgrp`. Traversing parent directories. Why deleting depends on the parent directory. `umask`. ACL entries, named users, masks, effective permissions. Why an owner or named user cannot fall back to another category. How `chmod` affects an ACL's mask. Setgid directories vs default ACLs. Sticky bit and setuid.
> **Priority:** Medium (the syllabus marks permissions as having "extensive scenario practice"). **Reading time:** 40 minutes.

## What you will be able to do after this lesson

- Explain users, groups, UID/GID and where they are stored.
- Read and set permissions in symbolic and numeric form, for files **and** directories.
- Explain umask, setuid, setgid and the sticky bit.
- Explain how ACLs extend permissions, and what the **mask** does.
- Solve typical "why can't user X do Y?" scenarios.

---

## 1. Start with an office building

Every employee has a **badge** (a user, with a number: the **UID**). Employees belong to **teams** (groups, with **GIDs**). Each room has a sign: "**owner** may do this, **the owning team** may do that, **everyone else** may do the other." Corridors have rules too, since you need permission to **walk through** each corridor to reach a room. The building's **master key holder** (root) can open almost anything.

---

## 2. Users and groups

| Item | Detail |
|---|---|
| **UID / GID** | The kernel uses **numbers**, not names. Names are labels from `/etc/passwd` and `/etc/group` |
| **root** | UID **0**. The kernel's permission checks are skipped (or nearly) for it. Programs run by root still run in **user space** (Lesson 1.1) |
| **Regular users** | UID 1000 and above on Ubuntu |
| **System / service accounts** | Low UIDs (below 1000), usually **no password and no login shell** (`/usr/sbin/nologin`). Run one service each (`www-data`, `postgres`, `sshd`), so a compromise is contained: least privilege |
| **Primary group** | The group given to new files you create. Stored in `/etc/passwd`. On Ubuntu each user gets their own group with the same name |
| **Supplementary groups** | Extra memberships listed in `/etc/group`. Give access to shared resources (`sudo`, `docker`, `adm`) |

### The account files

| File | Contents | Readable by |
|---|---|---|
| `/etc/passwd` | `name:x:UID:GID:comment:home:shell` one line per account. The `x` means the password hash is in shadow | Everyone |
| `/etc/shadow` | `name:hash:last-change:min:max:warn:...` the **password hashes** and ageing | **root only** (mode 640 root:shadow) |
| `/etc/group` | `group:x:GID:member1,member2` | Everyone |

Why split passwd and shadow? `/etc/passwd` must be world-readable (programs map UIDs to names). Putting hashes there would let anyone copy them for offline cracking. **Shadow** keeps them root-only.

### Commands

| Task | Command |
|---|---|
| Who am I? | `whoami`, `id` (UID, GID, all groups), `groups` |
| Look up an account | `getent passwd name`, `getent group name` (asks all configured sources, including LDAP, not only local files) |
| Add a user (friendly, Debian/Ubuntu) | `sudo adduser asha` (asks for a password, creates the home and group) |
| Add a user (low-level) | `sudo useradd -m -s /bin/bash asha` (no home unless `-m`, no password) |
| Set a password | `sudo passwd asha` |
| Add to a group | `sudo usermod -aG docker asha` (**`-a` appends**. Without it, `-G` **replaces** all supplementary groups) |
| Remove a user | `sudo userdel asha` (keeps the home). `userdel -r` also removes home and mail spool |
| Lock an account | `sudo usermod -L asha` or `passwd -l` |
| Become another user | `su - asha` (login shell, needs that user's password) |
| Run one command as root | `sudo command`. Rules live in `/etc/sudoers` and `/etc/sudoers.d` (edit with `visudo`) |

**`adduser` vs `useradd`:** on Debian/Ubuntu, `adduser` is a **friendly, interactive frontend** applying system defaults. `useradd` is the **low-level** tool whose behaviour depends on flags and config. Other distributions may not have `adduser` as a frontend.

### Why a new group does not take effect in a running session

A process gets its **group list when it starts** (at login). `usermod -aG docker asha` changes the files, not the sessions already running. Asha must **log out and in again** (or `newgrp docker`, or `su - asha`) for new processes to carry the group. This is a classic "I added myself to the group but it still says permission denied".

---

## 3. File permissions

`ls -l` shows: `-rwxr-x---  1  asha  devs  4096 Dec 11 file`.

| Position | Meaning |
|---|---|
| First character | Type: `-` file, `d` directory, `l` symlink, `c`/`b` device, `s` socket, `p` pipe |
| Next 9 | **Owner** `rwx`, **group** `rwx`, **others** `rwx` |
| Numbers | Link count, owner, group, size, date, name |

### What r, w and x mean

| | On a **file** | On a **directory** |
|---|---|---|
| **r** (4) | Read contents | **List** the names inside |
| **w** (2) | Modify contents | **Create, delete, rename entries** inside (**needs x too**) |
| **x** (1) | Execute as a program | **Traverse**: enter it and reach things inside by name |

**Directory subtleties** (a favourite scenario area):
- **r without x** on a directory: you can list names, but cannot open the files or see their details.
- **x without r**: you can open a file **if you know its name**, but cannot list.
- **Traversal:** to reach `/a/b/c/file`, you need **x on `/`, `/a`, `/a/b`, `/a/b/c`**. One missing x blocks everything below.
- **Deleting a file depends on the parent directory**, not the file: you need **w + x on the directory**. A read-only file in a directory you can write **can be deleted**. A writable file in a directory you cannot write **cannot** be.
- **Sticky bit** on a directory (`t`, like `/tmp`) restricts deletion: only the **file's owner, the directory's owner or root** may delete or rename an entry, even if the directory is writable to all.

### Checking order (no fall-through)

The kernel picks **one** category and uses only that: **owner** if you are the owner, else **group** if you are in the group, else **others**. If you are the owner and the owner bits say `---`, you are **denied**, even if the group or others bits would allow it. (This "no fallback" rule also holds for ACL named entries.)

![How access is decided, with ACLs](diagrams/acl-evaluation.png)

### Changing permissions and ownership

| Task | Command |
|---|---|
| Symbolic | `chmod u+x f`, `chmod g-w f`, `chmod o= f`, `chmod a+r f` (`u` owner, `g` group, `o` others, `a` all) |
| Numeric | `chmod 755 f` (`rwxr-xr-x`), `640` (`rw-r-----`), `600`, `700`, `644` |
| Recursive | `chmod -R`, `chown -R`. **Be careful**: a blanket `chmod -R 755` makes data files executable. Use `find ... -type d` and `-type f` separately |
| Owner / group | `sudo chown asha:devs f`, `sudo chown asha f`, `chgrp devs f` |
| Only root can **change the owner**. An owner can change the group to one they belong to | |

### umask: default permissions for new files

New files start from **666** (files) or **777** (directories). The **umask** removes bits. With umask `022`: files **644**, directories **755**. With `002`: files **664**, directories **775** (group-writable, common with per-user groups on Ubuntu). `umask` shows it, and `umask 027` changes it for the shell. This is why new files are **not executable** (Lesson 3.4).

### Special bits

| Bit | On a file | On a directory | Shown as |
|---|---|---|---|
| **setuid** (4000) | Runs with the **file owner's** privileges (for example `passwd` runs as root to edit `/etc/shadow`). **Ignored on scripts** | Ignored on Linux | `s` in the owner execute position |
| **setgid** (2000) | Runs with the **file's group** | **New files inherit the directory's group**, ideal for shared team folders | `s` in the group execute position |
| **sticky** (1000) | Ignored | Only owners (and root) can delete or rename entries | `t` in the others execute position |

Example of a shared project directory: `chgrp devs /srv/proj && chmod 2775 /srv/proj` makes new files belong to `devs`, with group write by umask.

---

## 4. ACLs: when owner, group, others is not enough

The classic model has **one owner, one group, everyone else**. What if **Asha** (not the owner, not in the group) needs read access, and **Ravi** needs write? **POSIX ACLs (access control lists)** add extra entries.

| Command | Does |
|---|---|
| `setfacl -m u:asha:r file` | Give user asha read access |
| `setfacl -m g:qa:rw file` | Give group qa read and write |
| `setfacl -x u:asha file` | Remove an entry |
| `setfacl -b file` | Remove all ACLs |
| `getfacl file` | Show them |
| `setfacl -d -m g:qa:rwx dir` | **Default ACL**: inherited by files created inside the directory |
| `setfacl -R -m ... dir` | Recursive |

A `+` at the end of the permission string in `ls -l` (`-rw-r-----+`) tells you an ACL exists.

### Entries and the mask

| Entry | Meaning |
|---|---|
| `user::rw-` | The owner |
| `user:asha:r--` | A **named user** |
| `group::r--` | The owning group |
| `group:qa:rw-` | A **named group** |
| `mask::rw-` | The **maximum permissions** allowed for named users, named groups and the owning group |
| `other::---` | Everyone else |

**Effective permission = the entry's permission AND the mask.** If `user:asha:rw-` but `mask::r--`, Asha's **effective** permission is only `r--`. `getfacl` shows `#effective:r--`.

### chmod and the mask (a classic trap)

On a file with an ACL, the **group bits in `ls -l` show the mask**, not the owning group's entry. So `chmod g-w file` (or `chmod 640`) **changes the mask**, and **silently reduces the effective permissions of every named user and group**. After setting ACLs, avoid blanket `chmod`, or re-set the ACL (`setfacl -m m::rw file`).

### Setgid directories vs default ACLs

| | Setgid directory (`2775`) | Default ACL (`setfacl -d`) |
|---|---|---|
| Effect on new files | They get the **directory's group** | They inherit the **ACL entries** (named users and groups, with the permissions given) |
| Gives named users access? | No | **Yes** |
| Overrides the creator's umask? | No | Default ACL permissions still pass through the file creation mode and mask rules |

Use setgid for "everyone on the team shares one group". Use **default ACLs** when specific named users or groups must automatically get access to future files.

### No fall-through for owner and named entries

If you are the **owner**, only the owner entry applies. If a **named user** entry matches you, only it (limited by the mask) applies, with no fallback to the group or others. A denied owner stays denied, even if "others" would permit.

---

## 5. Worked scenarios

**Scenario 1. Added to a group, still "permission denied".**
`usermod -aG docker asha` was run, but her existing shell lacks the group. Fix: log out and in, or `newgrp docker`. Confirm with `id`.

**Scenario 2. Can read the file, cannot delete it.**
Deletion needs write and execute on the **directory**, not on the file. Check `ls -ld dir`. Also check for the sticky bit (`t`): only the file's owner or directory owner can delete.

**Scenario 3. Can delete a file I cannot read.**
Possible: the directory is writable by me. Deletion is a directory operation.

**Scenario 4. ACL gives asha `rw-` but she cannot write.**
Check `getfacl`: the mask is probably `r--` (perhaps a later `chmod`). Fix with `setfacl -m m::rw file`.

**Scenario 5. Owner has `r--`, the group has `rwx`, and the owner (a group member) cannot write.**
The kernel uses only the owner class for the owner, so write is denied. The owner can `chmod` the file to fix it.

**Scenario 6. A shared team directory.**
`mkdir /srv/team; chgrp devs /srv/team; chmod 2770 /srv/team`. Members of `devs` can create files, which inherit the `devs` group. For per-user control add default ACLs.

**Scenario 7. Everything under `/data` is denied except for root.**
Check x on every parent: `namei -l /data/a/b/file`. One directory without x blocks everything below.

---

## 6. Tell it like this (about 60 seconds)

> "Linux identifies users by UID and groups by GID, stored in `/etc/passwd` and `/etc/group`, with password hashes in the root-only `/etc/shadow`. Every file has an owner, a group and permissions for owner, group and others, each with read, write and execute, and the kernel applies only the first matching class. For directories, read means list, write means create and delete entries, and execute means traverse, so deleting a file depends on the parent directory. The umask sets default permissions, and setuid, setgid and sticky bit handle special cases. When that isn't enough, ACLs add named users and groups, limited by a mask, and `chmod` on a file with an ACL changes that mask. And a new group membership only applies after a fresh login."

---

## 7. Self-test

<details><summary>1. What is UID 0? What stores password hashes?</summary>Root. `/etc/shadow`, readable only by root.</details>
<details><summary>2. <code>usermod -G</code> vs <code>usermod -aG</code>?</summary>`-G` replaces the supplementary groups. `-aG` appends.</details>
<details><summary>3. What does x mean on a directory?</summary>Permission to traverse it and reach entries by name.</details>
<details><summary>4. What do you need to delete a file?</summary>Write and execute on the parent directory (and no sticky-bit restriction). File permissions do not matter.</details>
<details><summary>5. umask 022 gives what for new files and directories?</summary>644 for files and 755 for directories.</details>
<details><summary>6. What is the sticky bit for?</summary>On a shared directory such as `/tmp`, only a file's owner, the directory's owner or root can delete or rename it.</details>
<details><summary>7. What is the ACL mask?</summary>The maximum permission for named users, named groups and the owning group. Effective permission is the entry AND the mask. `chmod` on the group bits changes it.</details>
<details><summary>8. Setgid directory vs default ACL?</summary>Setgid makes new files inherit the directory's group. A default ACL makes new files inherit specific named entries.</details>
<details><summary>9. Why does a new group membership not work in my current shell?</summary>Groups are loaded at login. Log in again or use `newgrp`.</details>

## 8. Summary

Accounts are numeric (UID, GID) and described in `/etc/passwd`, `/etc/group` and `/etc/shadow`. Permissions are owner, group, others times r, w, x, with only one class applied. On directories, x is traversal and w plus x on the parent controls deletion. umask sets defaults, setuid, setgid and sticky give special behaviour. ACLs add named users and groups, capped by a mask that `chmod` also changes. New groups need a new login.
