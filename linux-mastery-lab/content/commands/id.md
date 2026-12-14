---
name: id
category: Users and groups
summary: Print a user's numeric user ID, primary group and every group they belong to.
synopsis: id [OPTION]... [USER]...
package: coreutils
level: beginner
related: whoami, groups, usermod, sudo, su
lessons: files-permissions-storage/users-groups-permissions-acls
tags: uid, gid, groups, identity
---

## In one sentence

`id` shows **who a process is** to the kernel: its user ID (UID), its primary group ID (GID) and all its
supplementary groups.

## How to think about it

The kernel never checks names. It checks **numbers**: a UID for the user and GIDs for the groups. Names
such as `ana` or `sudo` are labels that `/etc/passwd` and `/etc/group` attach to those numbers. `id`
prints both, number and name:

```text
uid=1000(ana) gid=1000(ana) groups=1000(ana),4(adm),27(sudo),1001(devs)
 │             │             └─ every group: primary first, then supplementary
 │             └─ primary group (new files get this group)
 └─ user ID
```

There are two different questions `id` can answer:

| Command  | Answers                                                           |
| -------- | ----------------------------------------------------------------- |
| `id`     | What does **this shell** carry right now? (groups fixed at login) |
| `id ana` | What does the **account database** say about `ana`?               |

> **Key idea** After `usermod -aG devs ana`, `id ana` shows `devs` at once, but plain `id` in Ana's
> old shell does not, until she logs in again. Comparing the two explains many "permission denied"
> puzzles.

## Options you will actually use

| Option | What it does                                                            |
| ------ | ----------------------------------------------------------------------- |
| `-u`   | Print only the user ID                                                  |
| `-g`   | Print only the primary group ID                                         |
| `-G`   | Print all group IDs                                                     |
| `-n`   | With `-u`, `-g` or `-G`: print names instead of numbers                 |
| `-r`   | With `-u`, `-g` or `-G`: print the real ID instead of the effective one |

## Examples

### See your own identity

```bash
$ id
uid=1000(ana) gid=1000(ana) groups=1000(ana),4(adm),24(cdrom),27(sudo)
```

Membership of `sudo` is what lets Ana use `sudo` on Ubuntu (your names and groups will differ).

### Get one value for a script

```bash
$ id -u
1000
$ id -un
ana
```

`-u` prints the number; adding `-n` prints the name.

### List group names only

```bash
$ id -Gn
ana adm cdrom sudo
```

The same list as [`groups`](/commands/groups) prints.

### Look up another account

```bash
$ id www-data
uid=33(www-data) gid=33(www-data) groups=33(www-data)
$ id bob
id: ‘bob’: no such user
```

The web server account on Ubuntu has UID 33. For an unknown name, `id` reports the error with curly
quotes.

### Check for root at the top of a script

```bash
$ if [ "$(id -u)" -ne 0 ]; then echo 'Please run with sudo' >&2; exit 1; fi
```

Root is always UID 0, whatever the account is called.

## Common mistakes

- **Expecting a new group to appear immediately.** Plain `id` shows the groups of your current login.
  Log out and back in, or start a new login shell, to pick up new memberships.
- **Comparing names instead of numbers.** Two names can share one UID, and a renamed account keeps its
  UID. Scripts that check for root should test `id -u` against 0.
- **Confusing the primary group with the only group.** `gid=` names only the primary group. Access
  checks use every group in the `groups=` list.

> **Try it** In the [playground](/playground), run `id`, `id -un`, `id root` and `id nosuchuser`, then
> `sudo useradd chen`, `id chen`, `sudo usermod -aG adm chen` and `id chen` again.

## Good to know

- Under `sudo`, `id` shows `uid=0(root)`: the command runs as root, which is the whole point.
- [`whoami`](/commands/whoami) is the same as `id -un`.
- On Ubuntu, regular users start at UID 1000; numbers below 1000 belong to the system and to service
  accounts.
