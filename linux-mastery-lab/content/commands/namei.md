---
name: namei
category: Navigating the filesystem
summary: Walk a path one component at a time and show the type, permissions and owner of each step.
synopsis: namei [options] pathname...
package: util-linux
level: intermediate
related: ls, stat, realpath, readlink, chmod
lessons: files-permissions-storage/users-groups-permissions-acls, processes-and-environment/script-permission-denied
tags: path, permissions, troubleshooting, symlink
---

## In one sentence

`namei` splits a path into its parts and lists **every directory on the way** to the file, so you can
see which step blocks access.

## How to think about it

To open `/srv/app/config/app.yml`, the kernel does not jump straight to the file. It starts at `/`,
looks up `srv`, then `app`, then `config`, then `app.yml`, and at each directory it checks that you
have **execute** (`x`, "search") permission. It also follows any symbolic link it meets on the way.
One directory without `x` for you blocks everything below it, and `ls -l` on the file alone will not
show you which one.

`namei` repeats that walk and prints one line per step:

```text
f: /srv/app/config/app.yml
drwxr-xr-x root root /
drwxr-xr-x root root srv
drwxr-x--- root devs app        <- others have no x here: blocked unless you are in devs
drwxr-xr-x root devs config
-rw-r--r-- root devs app.yml
```

> **Key idea** "Permission denied" on a file is often about a **directory above it**. `namei -l` shows
> the whole route in one command.

## Options you will actually use

| Option | What it does                                                                      |
| ------ | --------------------------------------------------------------------------------- |
| `-l`   | Long format: permissions, owner and group for every step (the same as `-m -o -v`) |
| `-m`   | Show the permission bits of each step                                             |
| `-o`   | Show the owner and group of each step                                             |
| `-n`   | Do not follow symbolic links; show them as they are                               |
| `-x`   | Mark mount points with a `D` instead of `d`                                       |

## Examples

### Check every directory on the way to a file

```bash
$ namei -l /home/ana/notes.txt
f: /home/ana/notes.txt
drwxr-xr-x root root /
drwxr-xr-x root root home
drwxr-x--- ana  ana  ana
-rw-r--r-- ana  ana  notes.txt
```

Another user, not in group `ana`, is stopped at `/home/ana`: its "others" bits are `---`, so they cannot
pass through it, whatever the file's own permissions say.

### Show only the permission bits

```bash
$ namei -m /etc/hostname
f: /etc/hostname
 drwxr-xr-x /
 drwxr-xr-x etc
 -rw-r--r-- hostname
```

The first character of each mode is the type: `d` for a directory, `-` for a regular file, `l` for a
symbolic link.

### Find out where a path stops

```bash
$ namei -l /root/.bashrc
```

As a normal user, the listing stops after `/root` (mode `drwx------`): the last line names `.bashrc`
followed by `Permission denied`, because nobody but root may search `/root`.

### Follow a path through symbolic links

```bash
$ namei /usr/bin/editor
```

Each link is shown as `l name -> target`, and the steps of the target are listed beneath it, indented,
until a real file is reached. It is a picture of what [`readlink -f`](/commands/readlink) computes.

## Common mistakes

- **Fixing the file when the directory is the problem.** Running `chmod 644 file` again and again does
  nothing if a parent directory lacks `x`. Read the `namei -l` output from the top down.
- **Giving a relative path and missing the parents.** `namei -l notes.txt` starts from the current
  directory and checks only that one step. Pass the absolute path, for example
  `namei -l "$PWD/notes.txt"`.
- **Forgetting other checks.** `namei` shows mode bits and owners. ACLs (a `+` in `ls -l`), a `noexec`
  mount or a security module can still refuse access; check those next.

> **Try it** In the [playground](/playground), run `namei -l /etc/ssh/sshd_config`, then
> `namei -l /root/.profile`, and point to the line where the second walk is refused.

## Good to know

- The name comes from the kernel function that turns a path into an inode, historically called
  _namei_ ("name to inode").
- `namei` is part of util-linux, so it is installed on practically every Linux system.
- The same check by hand would be `ls -ld /`, `ls -ld /home`, `ls -ld /home/ana` and so on; `namei -l`
  does it in one line.
