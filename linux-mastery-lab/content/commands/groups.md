---
name: groups
category: Users and groups
summary: Print the groups a user belongs to.
synopsis: groups [OPTION]... [USERNAME]...
package: coreutils
level: beginner
related: id, usermod, chgrp, whoami
lessons: files-permissions-storage/users-groups-permissions-acls
tags: groups, membership, permissions
---

## In one sentence

`groups` lists the **group names** a user belongs to, primary group first.

## How to think about it

A **group** is a named set of users that can share access to files and devices. Each user has one
**primary group** (stored in `/etc/passwd`, and given to new files) and any number of **supplementary
groups** (listed in `/etc/group`), such as `sudo` for administrators or `docker` for container users.

`groups` asks one of two questions, depending on whether you name a user:

| Command      | Source                                | Example answer            |
| ------------ | ------------------------------------- | ------------------------- |
| `groups`     | Your current shell, as fixed at login | `ana adm sudo`            |
| `groups ana` | The account database, right now       | `ana : ana adm sudo devs` |

When you name a user, the answer starts with the name and a colon. The two answers differ when
membership changed after you logged in.

> **Key idea** Group changes reach a session only at login. If `groups ana` shows a group that plain
> `groups` does not, log out and back in.

## Options you will actually use

| Option        | What it does                                                   |
| ------------- | -------------------------------------------------------------- |
| (none)        | Print the groups of the current process                        |
| `USERNAME...` | Print the groups of each named user, from the account database |
| `--help`      | Show a short usage message                                     |
| `--version`   | Show the version                                               |

`groups` has no other options. For numbers as well as names, use [`id`](/commands/id).

## Examples

### See your own groups

```bash
$ groups
ana adm cdrom sudo dip plugdev lxd
```

On Ubuntu the first user created at installation joins several groups, `sudo` among them (your list
will differ).

### Look up another user

```bash
$ groups www-data
www-data : www-data
```

The service account for the web server belongs only to its own group.

### Several users at once

```bash
$ groups root chen
root : root
chen : chen devs
```

One line per user, each starting with the user's name.

### Catch the "not yet logged in again" case

```bash
$ sudo usermod -aG devs ana
$ groups
ana adm cdrom sudo dip plugdev lxd
$ groups ana
ana : ana adm cdrom sudo dip plugdev lxd devs
```

The database already lists `devs`, but this shell started before the change, so it does not have it.

## Common mistakes

- **Expecting the current shell to update.** A new login (or `newgrp devs` for one shell) is needed.
- **Thinking the first name is a group you joined.** In `ana : ana adm`, the first `ana` is the user
  and the second is the primary group of the same name.
- **Assuming a group exists because a user is listed in it.** Check the group itself with
  `getent group devs`.

> **Try it** In the [playground](/playground), run `groups` and `groups root`, then
> `sudo groupadd devs`, `sudo usermod -aG devs $(whoami)`, and compare `groups` with
> `groups $(whoami)`.

## Good to know

- `groups` with no name gives the same list as `id -Gn`.
- An unknown name gives `groups: ‘bob’: no such user`, with curly quotes in a UTF-8 terminal.
- The groups that matter for a file are its group (see [`chgrp`](/commands/chgrp)) and whether you are
  in it.
