---
name: umask
category: Permissions and ownership
summary: Show or set the mask that removes permission bits from every new file and directory.
synopsis: umask [-p] [-S] [mode]
package: bash builtin
level: intermediate
related: chmod, touch, mkdir, ls
lessons: files-permissions-storage/users-groups-permissions-acls, processes-and-environment/script-permission-denied
tags: permissions, default, mask, new files
---

## In one sentence

`umask` ("user file-creation mask") decides which permission bits are **taken away** from every new
file and directory your shell and its programs create.

## How to think about it

When a program creates something, it asks for generous permissions: usually `666` (`rw-rw-rw-`) for a
file and `777` (`rwxrwxrwx`) for a directory. The kernel then **clears** every bit that is set in the
process's umask. The umask never adds a bit; it only removes.

| umask | New file (from 666) | New directory (from 777) | Typical use                     |
| ----- | ------------------- | ------------------------ | ------------------------------- |
| `022` | `644` `rw-r--r--`   | `755` `rwxr-xr-x`        | Others may read; only you write |
| `002` | `664` `rw-rw-r--`   | `775` `rwxrwxr-x`        | Your group may write too        |
| `027` | `640` `rw-r-----`   | `750` `rwxr-x---`        | Others get nothing              |
| `077` | `600` `rw-------`   | `700` `rwx------`        | Private: only you               |

This is also why a new script is never executable: files start from `666`, which has no `x` to keep.

The umask belongs to each **process** and is inherited by its children. That is why `umask` is a shell
builtin: a separate program could only change its own copy.

> **Key idea** Read each umask digit as "bits to remove": 2 removes write, 7 removes everything, 0
> removes nothing.

## Options you will actually use

| Option        | What it does                                                                  |
| ------------- | ----------------------------------------------------------------------------- |
| (no argument) | Print the current mask in octal, such as `0002`                               |
| `-S`          | Print the mask as the permissions that remain, such as `u=rwx,g=rwx,o=rx`     |
| `MODE`        | Set the mask, in octal (`umask 027`) or symbolic form (`umask u=rwx,g=rx,o=`) |
| `-p`          | Print the mask as a `umask` command that can be pasted back into a shell      |

## Examples

### See your current mask

```bash
$ umask
0002
$ umask -S
u=rwx,g=rwx,o=rx
```

On Ubuntu a regular user usually has `0002` and root `0022`. The leading `0` is for the special bits
and can be ignored.

### Watch a stricter mask at work

```bash
$ umask 027
$ touch secret.txt
$ mkdir private
$ ls -ld private secret.txt
drwxr-x--- 2 ana ana 4096 Mar  3 12:00 private
-rw-r----- 1 ana ana    0 Mar  3 12:00 secret.txt
```

With `027` the group loses write, and others lose everything (the dates are examples).

### Change the mask for one command only

```bash
$ (umask 077; touch key.pem)
```

The parentheses run a subshell, so the stricter mask applies to `touch` and disappears afterwards.

### Make your choice permanent

```bash
$ echo 'umask 027' >> ~/.bashrc
```

Every new interactive shell reads `~/.bashrc` and sets the mask again. Shells that are already open keep
their current value.

## Common mistakes

- **Doing subtraction instead of removing bits.** `666` with umask `033` is not `633`. The umask clears
  write and execute for group and others, leaving `644`.
- **Expecting `umask` to fix existing files.** It affects only files created afterwards. Use
  [`chmod`](/commands/chmod) for files that already exist.
- **Expecting a service to use your shell's umask.** A systemd service starts from systemd, not from your
  shell; set `UMask=` in its unit file instead.
- **Setting it in one terminal and expecting others to follow.** Each shell process has its own umask.

> **Try it** In the [playground](/playground), run `umask` and `umask -S`, then `umask 077`,
> `touch t1`, `mkdir d1` and `ls -ld t1 d1`, then `umask 022`, `touch t2` and `ls -l t2`, and explain
> every difference.

## Good to know

- Programs may ask for fewer bits than `666`: an SSH key is created as `600` whatever your umask.
- `mkdir -m MODE` and `install -m MODE` set an exact mode and are not affected by the umask.
- A directory's **default ACL**, when present, takes the umask's place for new files inside it (see
  [`setfacl`](/commands/setfacl)).
