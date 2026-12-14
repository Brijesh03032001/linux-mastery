---
name: su
category: Users and groups
summary: Start a shell, or run one command, as another user, using that user's password.
synopsis: su [options] [-] [user [argument...]]
package: util-linux
level: intermediate
related: sudo, whoami, id, passwd, env
lessons: files-permissions-storage/users-groups-permissions-acls, processes-and-environment/environment-variables
tags: switch user, login shell, root, environment
---

## In one sentence

`su` ("switch user" or "substitute user") starts a new shell running as another account, root if you
name none, after asking for **that account's** password.

## How to think about it

`su` does not change your current shell. It starts a **new shell process** as the other user, on top of
yours. When you type `exit`, that shell ends and you are back where you were, as yourself.

The single most important detail is the dash:

| Command     | Environment you get                                                                          |
| ----------- | -------------------------------------------------------------------------------------------- |
| `su chen`   | Chen's identity, but **your** environment: your current directory and most of your variables |
| `su - chen` | A full **login** as Chen: Chen's home directory, `PATH`, shell startup files                 |

|                | `su`                          | `sudo`                               |
| -------------- | ----------------------------- | ------------------------------------ |
| Password asked | The **target** user's         | **Your** own                         |
| Scope          | A whole shell                 | One command (unless `-i` or `-s`)    |
| Control        | Anyone who knows the password | Fine-grained rules in `/etc/sudoers` |

> **Key idea** Prefer `su -` (with the dash). Without it, you run as the other user inside your own
> environment, which leads to confusing results.

## Options you will actually use

| Option       | What it does                                                                |
| ------------ | --------------------------------------------------------------------------- |
| `-`, `-l`    | Start a login shell: clean environment, the target's home and startup files |
| `-c COMMAND` | Run one command as the user and return                                      |
| `-s SHELL`   | Use `SHELL` instead of the user's login shell                               |
| `-m`, `-p`   | Keep your environment variables (the opposite of `-`)                       |

## Examples

### Become another user with a full login

```bash
$ su - chen
```

Enter Chen's password. Your prompt now shows `chen`, and `pwd` shows Chen's home directory. Type `exit`
to return.

### Run a single command as another user

```bash
$ su - chen -c 'ls -la'
```

The command runs as Chen in Chen's home directory, then `su` returns to your shell.

### Why `su -` fails for root on Ubuntu

```bash
$ su -
Password:
su: Authentication failure
```

Ubuntu installs root with no usable password, so no password works. Use `sudo -i` for a root shell.

### Open a shell as a service account

```bash
$ sudo su - www-data
This account is currently not available.
$ sudo su -s /bin/bash - www-data
```

Service accounts have the login shell `/usr/sbin/nologin`, which refuses politely. `-s` chooses another
shell for this one session; through `sudo`, no password is needed.

## Common mistakes

- **Leaving out the dash.** `su chen` keeps your directory and environment, so `PATH`, `HOME`-based
  settings and the prompt can be surprising. Use `su - chen`.
- **Typing your own password.** `su` wants the **target** user's password; `sudo` wants yours.
- **Forgetting where you are.** Each `su` stacks a new shell on top of the old one. Check with
  `whoami`, and `exit` once per level.
- **Using `sudo su` out of habit.** `sudo -i` does the same job directly and is easier to audit.

> **Try it** In the [playground](/playground) (where `su` does not ask for a password), run
> `sudo useradd -m -s /bin/bash chen`, `su - chen`, then `whoami` and `pwd`, and finally `exit` and
> `whoami` again.

## Good to know

- `su` keeps no list of who may switch: anyone with the target's password can. That is one reason
  teams prefer [`sudo`](/commands/sudo), which logs each command under the real user's name.
- On Ubuntu `su` comes from util-linux and authenticates through PAM, like a normal login.
- `exit` or Ctrl+D ends the `su` shell.
