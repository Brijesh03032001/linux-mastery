---
name: useradd
category: Users and groups
summary: Create a new user account at a low level, with exactly the settings you pass.
synopsis: useradd [options] LOGIN
package: passwd
level: intermediate
related: usermod, passwd, id, groups, sudo
lessons: files-permissions-storage/users-groups-permissions-acls
tags: users, accounts, administration, home directory
---

## In one sentence

`useradd` creates a user account by writing new lines into the account files, doing only what its
options and defaults say.

## How to think about it

A user account is a set of records:

| File                         | What `useradd` writes there                               |
| ---------------------------- | --------------------------------------------------------- |
| `/etc/passwd`                | `name:x:UID:GID:comment:home:shell`                       |
| `/etc/shadow`                | The password field, locked (`!`) until you set a password |
| `/etc/group`, `/etc/gshadow` | A new group with the same name as the user (on Ubuntu)    |
| `/home/NAME`                 | Only with `-m`: a home directory, filled from `/etc/skel` |

`useradd` is the **low-level** tool. Its defaults come from `/etc/default/useradd` and
`/etc/login.defs`, and on Ubuntu they are minimal: no home directory unless you add `-m`, and the shell
`/bin/sh` unless you add `-s`. Ubuntu also ships `adduser`, a friendly front end that asks questions,
creates the home directory and sets a password.

> **Key idea** On Ubuntu, a usable login account needs at least
> `sudo useradd -m -s /bin/bash NAME` followed by `sudo passwd NAME`.

## Options you will actually use

| Option      | What it does                                                             |
| ----------- | ------------------------------------------------------------------------ |
| `-m`        | Create the home directory and copy the files from `/etc/skel` into it    |
| `-s SHELL`  | Set the login shell, such as `/bin/bash` or `/usr/sbin/nologin`          |
| `-c TEXT`   | Set the comment field, usually the person's full name                    |
| `-G GROUPS` | Add the user to these supplementary groups (comma separated, no spaces)  |
| `-g GROUP`  | Use an existing group as the primary group                               |
| `-u UID`    | Choose the user ID instead of taking the next free one                   |
| `-r`        | Create a system account (UID below 1000, no ageing, no home unless `-m`) |
| `-d DIR`    | Use `DIR` as the home directory path                                     |

## Examples

### Create a normal login account

```bash
$ sudo useradd -m -s /bin/bash -c 'Chen Li' chen
$ sudo passwd chen
```

The first command creates the account and its home; the second sets a password so Chen can log in.

### Check what was created

```bash
$ getent passwd chen
chen:x:1001:1001:Chen Li:/home/chen:/bin/bash
$ ls -ld /home/chen
drwxr-x--- 2 chen chen 4096 Mar  3 12:30 /home/chen
```

UID and GID 1001 are the next free numbers here (yours may differ). Home directories are `750` on
Ubuntu 22.04 and later.

### Create an administrator

```bash
$ sudo useradd -m -s /bin/bash -G sudo chen
```

Membership of the `sudo` group lets Chen use `sudo` once a password is set.

### Create an account for a service

```bash
$ sudo useradd -r -s /usr/sbin/nologin -d /opt/myapp myapp
```

A system account with no login shell runs one service and nothing else. Without `-m`, the home
directory `/opt/myapp` is recorded but not created.

### Read the errors

```bash
$ useradd dana
useradd: Permission denied.
useradd: cannot lock /etc/passwd; try again later.
$ sudo useradd chen
useradd: user 'chen' already exists
```

Creating accounts needs root, and names must be unique (`chen` was created earlier on this page).

## Common mistakes

- **Forgetting `-m`.** The account works, but has no home directory: a login starts in `/` with
  warnings, and nothing can be saved in `~`.
- **Forgetting `-s`.** On Ubuntu the default shell is `/bin/sh` (dash), with no history or tab
  completion like bash.
- **Forgetting the password.** The account is locked until `sudo passwd NAME` (or an SSH key) is set up.
- **Spaces in the group list.** `-G sudo, docker` is wrong; write `-G sudo,docker`.
- **A group that does not exist.** `-G devs` fails with `useradd: group 'devs' does not exist`. Create it
  first with `sudo groupadd devs`.

> **Try it** In the [playground](/playground), run `sudo useradd -m -s /bin/bash chen`,
> `getent passwd chen`, `ls -ld /home/chen` and `id chen`, then try `sudo useradd chen` again and read
> the error.

## Good to know

- `useradd -D` prints the defaults it uses when you give no options.
- To remove an account, `sudo userdel chen` keeps the home directory; `sudo userdel -r chen` deletes it
  too.
- To change an existing account, use [`usermod`](/commands/usermod); to set or lock its password,
  [`passwd`](/commands/passwd).
