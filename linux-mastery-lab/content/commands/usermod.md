---
name: usermod
category: Users and groups
summary: Change an existing user account, such as its groups, shell, name, home or lock state.
synopsis: usermod [options] LOGIN
package: passwd
level: intermediate
related: useradd, passwd, id, groups, chgrp
lessons: files-permissions-storage/users-groups-permissions-acls
tags: users, groups, administration, accounts
---

## In one sentence

`usermod` ("modify user") edits an existing account; its most common job is adding a user to a group
with `-aG`.

## How to think about it

`usermod` rewrites the same records that `useradd` created (`/etc/passwd`, `/etc/shadow`, `/etc/group`).
It changes the **database**, not the sessions that are already running. A process receives its list of
groups when the user logs in, so a running shell keeps its old groups until the next login.

The most important pair of options:

| Command                  | Result for a user in `adm,sudo`                   |
| ------------------------ | ------------------------------------------------- |
| `usermod -aG docker ana` | **Appends**: `adm,sudo,docker`                    |
| `usermod -G docker ana`  | **Replaces**: only `docker` (Ana has lost `sudo`) |

> **Key idea** Always write `-aG` (append to groups). `-G` alone replaces the whole list of
> supplementary groups.

## Options you will actually use

| Option          | What it does                                                          |
| --------------- | --------------------------------------------------------------------- |
| `-aG GROUPS`    | Add the user to these supplementary groups, keeping the existing ones |
| `-G GROUPS`     | Set the complete list of supplementary groups (removes all others)    |
| `-s SHELL`      | Change the login shell                                                |
| `-L` / `-U`     | Lock / unlock the password                                            |
| `-l NEWNAME`    | Rename the login                                                      |
| `-d DIR -m`     | Set a new home directory and move the old contents there              |
| `-g GROUP`      | Change the primary group                                              |
| `-e YYYY-MM-DD` | Make the account expire on that date                                  |

## Examples

### Add a user to a group, the safe way

```bash
$ sudo usermod -aG docker ana
$ id ana
uid=1000(ana) gid=1000(ana) groups=1000(ana),4(adm),27(sudo),998(docker)
```

`id ana` reads the database, so `docker` appears at once (the numbers are examples). Ana's open shells
get it only after she logs in again.

### See the -G trap

```bash
$ sudo usermod -G docker ana
$ id ana
uid=1000(ana) gid=1000(ana) groups=1000(ana),998(docker)
```

Without `-a`, Ana's other groups, including `sudo`, are gone. Fix it with
`sudo usermod -aG adm,sudo ana`.

### Change a user's shell

```bash
$ sudo usermod -s /bin/bash chen
```

Takes effect at Chen's next login.

### Lock and unlock an account's password

```bash
$ sudo usermod -L chen
$ sudo usermod -U chen
```

`-L` puts a `!` in front of the password hash in `/etc/shadow`, so password logins fail; `-U` removes it.

### Rename a user and move the home directory

```bash
$ sudo usermod -l chenli -d /home/chenli -m chen
```

The login becomes `chenli` and the files move to `/home/chenli`. The user's group keeps its old name;
rename it with `sudo groupmod -n chenli chen` if you want them to match.

## Common mistakes

- **`-G` without `-a`.** It silently removes the user from every group not listed, including `sudo`.
- **`-a` without `-G`.** `usermod` stops with `usermod: -a flag is only allowed with the -G flag`.
- **Expecting the new group immediately.** Log out and back in (or `newgrp docker` in one shell). Check
  the difference between `id` (your session) and `id ana` (the database).
- **Changing a user who is logged in.** Renaming or changing the UID of a user with running processes is
  refused. Do it while the user is logged out.
- **Believing `-L` blocks every login.** It only locks the password; SSH keys still work. Also set an
  expiry (`-e 1`) or the shell `/usr/sbin/nologin` to block the account fully.

> **Try it** In the [playground](/playground), run `sudo useradd -m chen`, `sudo groupadd devs`,
> `sudo usermod -aG devs,adm chen` and `id chen`, then `sudo usermod -G devs chen` and `id chen` again:
> where did `adm` go?

## Good to know

- `gpasswd -a chen devs` and `gpasswd -d chen devs` add or remove one group membership without touching
  the others.
- Most `usermod` changes take effect at the next login, because the running session was built from the
  old records.
