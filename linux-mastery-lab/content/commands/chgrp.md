---
name: chgrp
category: Permissions and ownership
summary: Change the group that owns a file or directory.
synopsis: chgrp [OPTION]... GROUP FILE...
package: coreutils
level: intermediate
related: chown, chmod, groups, id, ls
lessons: files-permissions-storage/users-groups-permissions-acls
tags: group, ownership, permissions, shared directory
---

## In one sentence

`chgrp` ("change group") sets which **group** owns a file, which decides who gets the group's
permission bits.

## How to think about it

A file has one owner and one group. The middle three permission bits (`r-x` in `rwxr-x---`) apply to
members of that group. `chgrp` changes the group, which is how you share a file with a team without
giving it to anyone else.

Unlike changing the owner, changing the group does **not** always need root. The file's owner may
change its group to any group the owner belongs to.

| Who you are      | You may `chgrp` the file to        |
| ---------------- | ---------------------------------- |
| root             | Any group                          |
| The file's owner | A group you are a member of        |
| Anyone else      | Nothing: `Operation not permitted` |

> **Key idea** `chgrp` sets the group; [`chmod`](/commands/chmod) sets what that group may do. Sharing
> usually needs both.

## Options you will actually use

| Option              | What it does                                               |
| ------------------- | ---------------------------------------------------------- |
| `-R`                | Change a directory and everything inside it, recursively   |
| `-v`                | Print a line for every file processed                      |
| `-c`                | Like `-v`, but only for files whose group actually changed |
| `-h`                | Change a symbolic link itself instead of its target        |
| `--reference=RFILE` | Use the group of `RFILE`                                   |

## Examples

### Share a file with your team

```bash
$ chgrp devs report.txt
$ chmod g+r report.txt
$ ls -l report.txt
-rw-r----- 1 ana devs 512 Mar  3 12:15 report.txt
```

As the owner and a member of `devs`, no `sudo` is needed. Members of `devs` can now read the file.

### See the change reported

```bash
$ chgrp -v devs notes.txt
changed group of 'notes.txt' from ana to devs
```

### Set up a shared team directory

```bash
$ sudo mkdir /srv/team
$ sudo chgrp devs /srv/team
$ sudo chmod 2775 /srv/team
```

The `2` in `2775` is the setgid bit: files created inside will belong to `devs` automatically.

### Change a whole tree

```bash
$ sudo chgrp -R devs /srv/team
```

Fixes existing files that were created before the setgid bit was set.

### Try a group you are not in

```bash
$ chgrp root notes.txt
chgrp: changing group of 'notes.txt': Operation not permitted
```

You can only choose groups you belong to (check with [`groups`](/commands/groups)).

## Common mistakes

- **Recently added to the group, still refused.** Group membership is loaded at login. After
  `usermod -aG devs ana`, `chgrp devs file` fails until Ana logs in again (or runs `newgrp devs`).
- **Changing the group without the permission bits.** If the group bits are `---`, the new group still
  cannot read anything. Follow with `chmod g+r` or `g+rw`.
- **Expecting future files to inherit the group.** New files get the creator's primary group unless the
  directory has the setgid bit (`chmod g+s dir`).
- **A misspelt group.** `chgrp devz file` stops with `chgrp: invalid group: ‘devz’`.

> **Try it** In the [playground](/playground), run `touch f`, `ls -l f` and `groups`, then
> `chgrp adm f` (does it work for you?), `chgrp root f` (read the error) and `sudo chgrp root f`.

## Good to know

- `chgrp devs file` and `chown :devs file` do exactly the same thing.
- Changing the group of an executable file clears its setuid and setgid bits, for the same safety
  reason as with [`chown`](/commands/chown).
