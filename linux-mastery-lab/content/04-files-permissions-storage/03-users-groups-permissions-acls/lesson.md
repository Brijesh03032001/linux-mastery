# Lesson 4.3: Users, Groups, Permissions and ACLs

> **Syllabus topics 7 and 8 (supports Q7, Q10).** UID/GID, primary and supplementary groups. Root and service accounts. `/etc/passwd` vs `/etc/shadow`. `useradd` vs `adduser`. `passwd`, `usermod -aG`, `userdel`, `userdel -r`. `sudo`, `su -`, `whoami`, `getent`. Why an existing session does not acquire new groups. Owner, group, others. File vs directory permissions. `chmod`, numeric permissions, `chown`, `chgrp`. Traversing parent directories. Why deleting depends on the parent directory. `umask`. ACL entries, named users, masks, effective permissions. Why an owner or named user cannot fall back to another category. How `chmod` affects an ACL's mask. Setgid directories vs default ACLs. Sticky bit and setuid.
> **Priority:** Medium (the syllabus marks permissions as having "extensive scenario practice"). **Reading time:** 45 minutes.

## What you will be able to do after this lesson

- Explain users, groups, UID/GID and where they are stored.
- Read and set permissions in symbolic and numeric form, for files **and** directories.
- Predict which set of permission bits the kernel uses for a given user.
- Explain umask, setuid, setgid and the sticky bit.
- Explain how ACLs extend permissions, and what the **mask** does.
- Solve typical "why can't user X do Y?" scenarios.

---

## 1. Start with an office building

Every employee has a **badge** (a user, with a number: the **UID**). Employees belong to **teams** (groups, with **GIDs**). Each room has a sign: "**the owner** may do this, **the owning team** may do that, **everyone else** may do the other." Corridors have rules too: you need permission to **walk through** each corridor to reach a room. The building's **master key holder** (root) can open almost anything.

> **Analogy** Where the building picture breaks: in an office, a person who is both the room's owner and a team member gets the best of both signs. Linux does the opposite. It picks **one** line of the sign for you, the first that describes you, and ignores the others (section 3).

---

## 2. Users and groups

Linux is a **multi-user** system: many people and many services share one machine. Before the kernel lets a program open a file, it must answer "who is asking?". Every **process** (a running program) carries the identity of the user who started it: a user number and a list of group numbers. Those numbers, not names, are what the kernel checks.

[`id`](/commands/id) shows your identity:

```bash
$ id
uid=1000(ana) gid=1000(ana) groups=1000(ana),4(adm),27(sudo)
```

Your user is UID 1000, named `ana`. Your **primary group** is GID 1000, also called `ana`. You are also in `adm` and `sudo`. (Your names, numbers and groups will differ.)

| Item                          | Detail                                                                                                                                                                                                                |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **UID / GID**                 | The kernel uses **numbers**, not names. Names are labels looked up in `/etc/passwd` and `/etc/group`                                                                                                                  |
| **root**                      | UID **0**. The kernel skips the read and write permission checks for it, and to execute a file it only needs **one** `x` bit set somewhere in the mode. Programs run by root still run in **user space** (Lesson 1.1) |
| **Regular users**             | UID 1000 and above on Ubuntu                                                                                                                                                                                          |
| **System / service accounts** | Low UIDs (below 1000), usually **no password and no login shell** (`/usr/sbin/nologin`). Each runs one service (`www-data`, `postgres`, `sshd`), so a compromise is contained: least privilege                        |
| **Primary group**             | The group given to new files you create. Its GID is stored in your line of `/etc/passwd`. On Ubuntu each user gets their own group with the same name                                                                 |
| **Supplementary groups**      | Extra memberships listed in `/etc/group`. They give access to shared resources (`sudo`, `docker`, `adm`)                                                                                                              |

### The account files

| File          | Contents                                                                                                | Readable by                                                          |
| ------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `/etc/passwd` | `name:x:UID:GID:comment:home:shell`, one line per account. The `x` means the password hash is in shadow | Everyone                                                             |
| `/etc/shadow` | `name:hash:last-change:min:max:warn:...`, the **password hashes** and ageing rules                      | **root** and the `shadow` group only (mode 640, owner `root:shadow`) |
| `/etc/group`  | `group:x:GID:member1,member2`                                                                           | Everyone                                                             |

The first line of `/etc/passwd` on any Ubuntu system is root's:

```text
root:x:0:0:root:/root:/bin/bash
```

Read it field by field: name `root`, password in shadow (`x`), UID `0`, GID `0`, comment `root`, home `/root`, login shell `/bin/bash`.

Why split passwd and shadow? `/etc/passwd` must be world-readable, because many programs need to turn UIDs into names (that is how `ls -l` shows `ana` instead of `1000`). Putting the hashes there would let anyone copy them and try to crack them offline. **Shadow** keeps them out of reach.

### Commands

| Task                                 | Command                                                                                                                                 |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Who am I?                            | [`whoami`](/commands/whoami), [`id`](/commands/id) (UID, GID, all groups), [`groups`](/commands/groups)                                 |
| Look up an account                   | `getent passwd name`, `getent group name` (asks every configured source, including LDAP, not only local files)                          |
| Add a user (friendly, Debian/Ubuntu) | `sudo adduser asha` (asks for a password, creates the home directory and group)                                                         |
| Add a user (low-level)               | `sudo` [`useradd`](/commands/useradd) `-m -s /bin/bash asha` (on Ubuntu: no home unless `-m`, and no password)                          |
| Set a password                       | `sudo` [`passwd`](/commands/passwd) `asha`                                                                                              |
| Add to a group                       | `sudo` [`usermod`](/commands/usermod) `-aG docker asha` (**`-a` appends**. Without it, `-G` **replaces** all supplementary groups)      |
| Remove a user                        | `sudo userdel asha` (keeps the home). `userdel -r` also removes the home and mail spool                                                 |
| Lock an account                      | `sudo usermod -L asha` or `sudo passwd -l asha`                                                                                         |
| Become another user                  | [`su`](/commands/su) `- asha` (a login shell as asha; needs asha's password)                                                            |
| Run one command as root              | [`sudo`](/commands/sudo) `command` (asks for **your** password). Rules live in `/etc/sudoers` and `/etc/sudoers.d` (edit with `visudo`) |

**`adduser` vs `useradd`:** on Debian/Ubuntu, `adduser` is a **friendly, interactive frontend** that applies the system defaults. `useradd` is the **low-level** tool whose behaviour depends on its flags and on `/etc/login.defs`. Other distributions may not have `adduser` as a frontend; on Fedora and RHEL, `adduser` is simply another name for `useradd`.

> **Common mistake** `usermod -G docker asha` (without `-a`) **removes** asha from every other supplementary group, including `sudo`. Always type `-aG`.

### Why a new group does not take effect in a running session

A process gets its **group list when it starts**, and passes it on to every program it launches. Your login shell received its list at login. `usermod -aG docker asha` changes the **file** `/etc/group`, not the processes already running.

```mermaid title="Why a new group needs a new login"
sequenceDiagram
  participant Admin
  participant G as /etc/group
  participant Old as Asha's current shell
  participant New as Asha's next login
  Admin->>G: usermod -aG docker asha
  Note over Old: group list fixed at login, no docker
  Old->>Old: docker command fails, permission denied
  New->>G: reads her groups at login
  Note over New: list now includes docker
```

Asha must **log out and in again** (or run `newgrp docker`, or `su - asha`) so that new processes carry the group. This is the classic "I added myself to the group but it still says permission denied".

> **Try it** In the [playground](/playground), run `id`, then `sudo useradd -m asha`, `sudo groupadd devs`, `sudo usermod -aG devs asha` and `id asha`. Then `getent group devs` shows the membership recorded in `/etc/group`.

---

## 3. File permissions

### Reading `ls -l`

```text
-rwxr-x---  1  asha  devs  4096  Dec 11 09:30  deploy.sh
│└┬┘└┬┘└┬┘
│ │  │  └─ others: no access
│ │  └──── group (devs): read and execute
│ └─────── owner (asha): read, write, execute
└───────── type: - is a regular file
```

| Position        | Meaning                                                                          |
| --------------- | -------------------------------------------------------------------------------- |
| First character | Type: `-` file, `d` directory, `l` symlink, `c`/`b` device, `s` socket, `p` pipe |
| Next 9          | **Owner** `rwx`, **group** `rwx`, **others** `rwx`                               |
| Then            | Link count, owner, group, size, date, name                                       |

### What r, w and x mean

|           | On a **file**        | On a **directory**                                          |
| --------- | -------------------- | ----------------------------------------------------------- |
| **r** (4) | Read contents        | **List** the names inside                                   |
| **w** (2) | Modify contents      | **Create, delete, rename entries** inside (**needs x too**) |
| **x** (1) | Execute as a program | **Traverse**: enter it and reach things inside by name      |

The directory column makes sense once you remember Lesson 4.2: a directory is a **list of names**. `r` lets you read the list. `w` lets you change the list. `x` lets you **use** a name in the list to get to the file behind it.

**Directory subtleties** (a favourite scenario area):

- **r without x**: you can list the names, but cannot open the files or see their details.
- **x without r**: you can open a file **if you know its name**, but cannot list the directory.
- **Traversal:** to reach `/a/b/c/file`, you need **x on `/`, `/a`, `/a/b` and `/a/b/c`**. One missing x blocks everything below it. `namei -l /a/b/c/file` shows the permissions of every step.
- **Deleting a file depends on the parent directory**, not the file: you need **w and x on the directory**. A read-only file in a directory you can write **can be deleted**. A writable file in a directory you cannot write **cannot** be.
- **Sticky bit** on a directory (`t`, as on `/tmp`) restricts deletion: only the **file's owner, the directory's owner or root** may delete or rename an entry, even if the directory is writable by everyone.

> **Try it** See directory permissions for yourself in the [playground](/playground):
>
> 1. `mkdir box`, `echo hi > box/f`
> 2. `chmod u-r box`, then `ls box` (refused: you cannot read the list) and `cat box/f` (works: x lets you use a name you already know)
> 3. `chmod u+r,u-x box`, then `ls box` (the name `f` is listed), `ls -l box` (its details cannot be shown) and `cat box/f` (Permission denied)
> 4. `chmod u+x box` to put things back

### Checking order (no fall-through)

The kernel picks **one** class and uses only that:

```mermaid title="Which permission bits apply to you"
flowchart TD
  S["a process opens a file"] --> R{"is it root?"}
  R -->|"yes"| OK["read and write allowed"]
  R -->|"no"| O{"process UID = file owner?"}
  O -->|"yes"| UO["use the owner bits only"]
  O -->|"no"| G{"file's group among its groups?"}
  G -->|"yes"| UG["use the group bits only"]
  G -->|"no"| UT["use the others bits"]
```

Access is granted only if the chosen class has the bit you need. If you are the owner and the owner bits say `---`, you are **denied**, even if the group or others bits would allow it. (This "no fallback" rule also holds for ACL named entries, section 4.)

> **Key idea** Linux does not look for the most generous rule. It finds the **first** class that describes you (owner, then group, then others) and uses only that one.

### Changing permissions and ownership

| Task            | Command                                                                                                                                       |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Symbolic        | [`chmod`](/commands/chmod) `u+x f`, `chmod g-w f`, `chmod o= f`, `chmod a+r f` (`u` owner, `g` group, `o` others, `a` all)                    |
| Numeric         | `chmod 755 f` (`rwxr-xr-x`), `640` (`rw-r-----`), `600`, `700`, `644`                                                                         |
| Recursive       | `chmod -R`, `chown -R`. **Be careful**: a blanket `chmod -R 755` makes data files executable. Use `find ... -type d` and `-type f` separately |
| Owner and group | `sudo` [`chown`](/commands/chown) `asha:devs f`, `sudo chown asha f`, [`chgrp`](/commands/chgrp) `devs f`                                     |

In numeric form, each digit is the sum of **4** (read), **2** (write) and **1** (execute), one digit each for owner, group and others. So `640` is owner `6` = 4+2 = `rw-`, group `4` = `r--`, others `0` = `---`.

Only root can **change the owner** of a file. The owner can change the group, but only to a group they belong to. The owner (or root) can always run `chmod`, whatever the current bits say.

### umask: default permissions for new files

When a program creates a file, it usually asks for **666** (`rw-rw-rw-`); for a directory, **777**. The **umask** is a mask of bits to **remove** from that request.

1. umask `022` removes write for group and others. Files get **644**, directories **755**.
2. umask `002` removes only write for others. Files get **664**, directories **775** (group-writable). This is the usual default for regular users on Ubuntu, where each user has a private group.
3. umask `027` removes group write and all access for others. Files get **640**, directories **750**.

[`umask`](/commands/umask) shows the current value, and `umask 027` changes it for the current shell. Because files start from 666, a new file is **never executable**, which is why you `chmod +x` a new script ([Lesson 3.4](../../03-processes-and-environment/04-script-permission-denied/lesson.md)).

> **Common mistake** Subtracting the umask like an ordinary number. It removes **bits**. With umask `033`, a new file gets `644` (`rw-r--r--`), not `633`: there was no execute bit to remove in the first place.

> **Try it** In the [playground](/playground), run `umask`, then `touch f1` and `mkdir d1`, and `ls -ld f1 d1`. Now run `umask 027`, create `f2` and `d2`, and compare. (The playground starts with `0022`; a real Ubuntu login usually shows `0002`.)

### Special bits

| Bit               | On a file                                                                                                                   | On a directory                                                             | Shown as                           |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------- |
| **setuid** (4000) | Runs with the **file owner's** privileges (for example `passwd` runs as root to edit `/etc/shadow`). **Ignored on scripts** | Ignored on Linux                                                           | `s` in the owner execute position  |
| **setgid** (2000) | Runs with the **file's group**                                                                                              | **New files inherit the directory's group**, ideal for shared team folders | `s` in the group execute position  |
| **sticky** (1000) | Ignored                                                                                                                     | Only owners (and root) can delete or rename entries                        | `t` in the others execute position |

You can see them on any Ubuntu system: `ls -l /usr/bin/passwd` starts with `-rwsr-xr-x`, and `ls -ld /tmp` starts with `drwxrwxrwt`. A **capital** `S` or `T` means the special bit is set but the execute bit under it is not, which is usually a mistake.

In numeric form the special bits form a fourth digit in front: `chmod 4755` (setuid), `chmod 2775` (setgid), `chmod 1777` (sticky).

Example of a shared project directory: `chgrp devs /srv/proj && chmod 2775 /srv/proj` makes new files belong to `devs`, and a umask of `002` makes them group-writable.

---

## 4. ACLs: when owner, group, others is not enough

The classic model has **one owner, one group, everyone else**. What if **Asha** (not the owner, not in the group) needs read access, and **Ravi** needs write? **POSIX ACLs (access control lists)** add extra entries for named users and groups.

| Command                                           | Does                                                             |
| ------------------------------------------------- | ---------------------------------------------------------------- |
| [`setfacl`](/commands/setfacl) `-m u:asha:r file` | Give user asha read access                                       |
| `setfacl -m g:qa:rw file`                         | Give group qa read and write                                     |
| `setfacl -x u:asha file`                          | Remove an entry                                                  |
| `setfacl -b file`                                 | Remove all extra entries                                         |
| [`getfacl`](/commands/getfacl) `file`             | Show them                                                        |
| `setfacl -d -m g:qa:rwx dir`                      | **Default ACL**: inherited by files created inside the directory |
| `setfacl -R -m ... dir`                           | Recursive                                                        |

A `+` at the end of the permission string in `ls -l` (`-rw-r-----+`) tells you an ACL exists. On Ubuntu the tools come from the `acl` package (`sudo apt install acl` if they are missing).

### A worked example

`report.txt` belongs to `ana`, group `devs`, mode `640`. Ana gives Asha read and write:

```bash
$ setfacl -m u:asha:rw report.txt
$ getfacl report.txt
# file: report.txt
# owner: ana
# group: devs
user::rw-
user:asha:rw-
group::r--
mask::rw-
other::---
```

| Entry           | Meaning                                                                                |
| --------------- | -------------------------------------------------------------------------------------- |
| `user::rw-`     | The owner                                                                              |
| `user:asha:rw-` | A **named user**                                                                       |
| `group::r--`    | The owning group                                                                       |
| `group:qa:rw-`  | A **named group** (none in this example)                                               |
| `mask::rw-`     | The **maximum permissions** allowed for named users, named groups and the owning group |
| `other::---`    | Everyone else                                                                          |

`setfacl` recalculated the mask to `rw-` so that Asha's new entry can take effect.

**Effective permission = the entry's permission AND the mask.** If the entry says `user:asha:rw-` but the mask is `r--`, Asha's **effective** permission is only `r--`, and `getfacl` marks the line with `#effective:r--`.

### chmod and the mask (a classic trap)

On a file with an ACL, the **group bits in `ls -l` show the mask**, not the owning group's entry. So `chmod g-w file` (or `chmod 640`) **changes the mask**, and **silently reduces the effective permissions of every named user and group**. Continuing the example:

```bash
$ chmod g-w report.txt
$ getfacl report.txt
...
user:asha:rw-        #effective:r--
group::r--
mask::r--
...
```

Asha's entry still says `rw-`, but she can no longer write. After setting ACLs, avoid blanket `chmod`, or set the mask back (`setfacl -m m::rw file`).

### Setgid directories vs default ACLs

|                           | Setgid directory (`2775`)          | Default ACL (`setfacl -d`)                                                                                                                                            |
| ------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Effect on new files       | They get the **directory's group** | They inherit the **ACL entries** (named users and groups, with the permissions given)                                                                                 |
| Gives named users access? | No                                 | **Yes**                                                                                                                                                               |
| Uses the creator's umask? | Yes, as usual                      | **No**. The umask is ignored; permissions come from the default ACL, limited by the mode the program asked for (usually 666 for files, so files still do not get `x`) |

Use setgid for "everyone on the team shares one group". Use **default ACLs** when specific named users or groups must automatically get access to future files.

### No fall-through for owner and named entries

With an ACL, the check order becomes: owner, then **named users**, then the owning group and **named groups**, then others.

![How access is decided, with ACLs](diagrams/acl-evaluation.png)

If you are the **owner**, only the owner entry applies. If a **named user** entry matches you, only it (limited by the mask) applies, with no fallback to the group or others. A denied owner stays denied, even if "others" would permit.

> **Try it** On a real Linux machine with the `acl` package: create a file, run `setfacl -m u:nobody:rw file`, then `ls -l file` (note the `+`) and `getfacl file`. Run `chmod g-w file` and look at `getfacl file` again to watch the mask change.

---

## 5. Worked scenarios

**Scenario 1. Added to a group, still "permission denied".**
`usermod -aG docker asha` was run, but her existing shell lacks the group. Fix: log out and in, or `newgrp docker`. Confirm with `id`: the new group must appear in its output.

**Scenario 2. Can read the file, cannot delete it.**
Deletion needs write and execute on the **directory**, not on the file. Check `ls -ld dir`. Also check for the sticky bit (`t`): only the file's owner, the directory's owner or root can delete.

**Scenario 3. Can delete a file I cannot read.**
Possible: the directory is writable by me. Deletion is a directory operation; the file's own bits are never checked.

**Scenario 4. ACL gives asha `rw-` but she cannot write.**
Check `getfacl`: the mask is probably `r--` (perhaps after a later `chmod`), and the line shows `#effective:r--`. Fix with `setfacl -m m::rw file`.

**Scenario 5. Owner has `r--`, the group has `rwx`, and the owner (a group member) cannot write.**
The kernel uses only the owner class for the owner, so write is denied. The owner can `chmod u+w` the file to fix it.

**Scenario 6. A shared team directory.**
`mkdir /srv/team; chgrp devs /srv/team; chmod 2770 /srv/team`. Members of `devs` can create files, which inherit the `devs` group. For per-user control, add default ACLs.

**Scenario 7. Everything under `/data` is denied except for root.**
Check x on every parent: `namei -l /data/a/b/file`. One directory without x blocks everything below.

---

## 6. Tell it like this (about 60 seconds)

> "Linux identifies users by UID and groups by GID, stored in `/etc/passwd` and `/etc/group`, with password hashes in `/etc/shadow`, which ordinary users cannot read. Every file has an owner, a group and permissions for owner, group and others, each with read, write and execute, and the kernel applies only the first matching class. For directories, read means list, write means create and delete entries, and execute means traverse, so deleting a file depends on the parent directory. The umask sets default permissions, and setuid, setgid and the sticky bit handle special cases. When that isn't enough, ACLs add named users and groups, limited by a mask, and `chmod` on a file with an ACL changes that mask. And a new group membership only applies after a fresh login."

---

## 7. Self-test

<details>
<summary>1. What is UID 0? What stores password hashes?</summary>

UID 0 is root. The hashes are in `/etc/shadow`, readable only by root and the `shadow` group.
</details>

<details>
<summary>2. <code>usermod -G</code> vs <code>usermod -aG</code>?</summary>

`-G` replaces the whole list of supplementary groups. `-aG` appends the new group and keeps the others.
</details>

<details>
<summary>3. What does x mean on a directory?</summary>

Permission to traverse it: to enter it and reach entries inside by name.
</details>

<details>
<summary>4. What do you need to delete a file?</summary>

Write and execute on the parent directory (and no sticky-bit restriction). The file's own permissions do not matter.
</details>

<details>
<summary>5. umask 022 gives what for new files and directories?</summary>

644 for files and 755 for directories.
</details>

<details>
<summary>6. What is the sticky bit for?</summary>

On a shared directory such as `/tmp`, only a file's owner, the directory's owner or root can delete or rename it, even though everyone can write to the directory.
</details>

<details>
<summary>7. What is the ACL mask?</summary>

The maximum permission for named users, named groups and the owning group. Effective permission is the entry AND the mask. `chmod` on the group bits changes it.
</details>

<details>
<summary>8. Setgid directory vs default ACL?</summary>

Setgid makes new files inherit the directory's group. A default ACL makes new files inherit specific named entries, and replaces the umask for files created there.
</details>

<details>
<summary>9. Why does a new group membership not work in my current shell?</summary>

A process gets its group list when it starts, and your shell started at login. Log in again or use `newgrp`.
</details>

<details>
<summary>10. A file owned by ana has mode <code>----r--r--</code>. Can ana read it? Can bob, who is not in its group?</summary>

Ana cannot: she is the owner, so only the owner bits (`---`) apply, with no fallback to the others bits. Bob can: he falls into "others", which has `r`. (Ana can still `chmod` the file, because she owns it.)
</details>

<details>
<summary>11. With umask 027, what permissions do a new file and a new directory get?</summary>

The file gets 640 (`rw-r-----`) and the directory 750 (`rwxr-x---`): group write and all access for others are removed.
</details>

<details>
<summary>12. <code>ls -l</code> shows <code>-rwSr--r--</code>. What does the capital S mean?</summary>

The setuid bit is set, but the owner execute bit under it is not. Here nobody has execute permission, so the setuid bit does nothing. A lowercase `s` means both bits are set.
</details>

## 8. Summary

Accounts are numbers (UID, GID) described in `/etc/passwd` and `/etc/group`, with password hashes in the protected `/etc/shadow`, and a process's group list is fixed when it starts, so new groups need a new login. Permissions are owner, group and others times r, w and x, and the kernel applies only the first class that matches you. On directories, r lists, x traverses, and w plus x on the parent controls deletion. umask removes bits from new files' defaults, and setuid, setgid and the sticky bit add special behaviour. ACLs add named users and groups, capped by a mask that `chmod` on the group bits also changes.
