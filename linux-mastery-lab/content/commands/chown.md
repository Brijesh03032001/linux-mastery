---
name: chown
category: Permissions and ownership
summary: Change the user and/or group that own a file or directory.
synopsis: chown [OPTION]... [OWNER][:[GROUP]] FILE...
package: coreutils
level: intermediate
related: chgrp, chmod, ls, id, sudo
lessons: files-permissions-storage/users-groups-permissions-acls
tags: ownership, owner, group, permissions
---

## In one sentence

`chown` ("change owner") sets which **user** owns a file, and optionally which **group**, in one
command.

## How to think about it

Every file stores two numbers in its inode: an owner **UID** and a group **GID**. Permission checks
start from them: if you are the owner, the owner bits apply; if you are in the group, the group bits
apply; otherwise the "others" bits. `chown` rewrites those two numbers.

The first argument says what to change:

| You write             | Owner becomes | Group becomes                          |
| --------------------- | ------------- | -------------------------------------- |
| `chown ana file`      | `ana`         | unchanged                              |
| `chown ana:devs file` | `ana`         | `devs`                                 |
| `chown ana: file`     | `ana`         | `ana`'s login group                    |
| `chown :devs file`    | unchanged     | `devs` (the same as `chgrp devs file`) |

> **Key idea** Only root can give a file to another user, even a file you own. In practice `chown`
> almost always runs with `sudo`.

## Options you will actually use

| Option              | What it does                                                                |
| ------------------- | --------------------------------------------------------------------------- |
| `-R`                | Change a directory and everything inside it, recursively                    |
| `-v`                | Print a line for every file processed                                       |
| `-c`                | Like `-v`, but only for files whose owner actually changed                  |
| `-h`                | Change a symbolic link itself instead of the file it points to              |
| `--reference=RFILE` | Copy the owner and group of `RFILE`                                         |
| `--from=CURRENT`    | Change only files currently owned by `CURRENT` (such as `--from=root:root`) |

## Examples

### Hand a file to another user

```bash
$ sudo chown chen report.txt
$ ls -l report.txt
-rw-r--r-- 1 chen ana 512 Mar  3 12:10 report.txt
```

Only the owner changed; the group is still `ana` (the size and date are examples).

### Set owner and group together

```bash
$ sudo chown -v ana:devs report.txt
changed ownership of 'report.txt' from chen:ana to ana:devs
```

`-v` reports the old and new owners, which is a useful record when you fix permissions on a server.

### Give a web application its files

```bash
$ sudo chown -R www-data:www-data /var/www/site/uploads
```

`-R` changes the directory and everything below it, so the web server (running as `www-data`) can
write uploads there.

### Take ownership of a directory you created with sudo

```bash
$ sudo mkdir /opt/tools
$ sudo chown ana: /opt/tools
```

`ana:` with a trailing colon sets the group to `ana`'s login group as well.

### See what happens without sudo

```bash
$ chown chen notes.txt
chown: changing ownership of 'notes.txt': Operation not permitted
```

A normal user may not give files away, even their own.

## Common mistakes

- **Forgetting `sudo`.** Changing the owner always needs root, so you get `Operation not permitted`.
- **A recursive change on the wrong path.** `sudo chown -R ana /` (a stray `/` or an empty variable) can
  break the whole system, because services rely on their files' owners. Check the path with `ls -ld`
  first.
- **A user or group that does not exist.** `chown bob file` fails with
  `chown: invalid user: ‘bob’` (`chown` uses curly quotes here). Check the name with `id bob` or
  `getent group devs`.
- **Expecting new files to follow.** `chown` changes existing files only. New files belong to whoever
  creates them; use a setgid directory or a default ACL for shared folders.

> **Try it** In the [playground](/playground), run `touch f`, `ls -l f`, `chown root f` (read the
> error), then `sudo chown root:adm f` and `ls -l f` again.

## Good to know

- Changing the owner of an executable file clears its setuid and setgid bits, so nobody can plant a
  privileged program by giving it away.
- `chown -R` does not follow symbolic links it meets inside the tree; it changes the links' targets only
  if you ask with `-L`.
- To change only the group, [`chgrp`](/commands/chgrp) is the same as `chown :GROUP` and does not need
  root if you own the file and are a member of that group.
