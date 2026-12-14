---
name: sudo
category: Users and groups
summary: Run a single command as root, or as another user, if the sudoers policy allows it.
synopsis: sudo [-ABbEHnPS] [-C num] [-D directory] [-g group] [-h host] [-p prompt] [-R directory] [-r role] [-t type] [-T timeout] [-u user] [VAR=value] [-i | -s] [command]
package: sudo
level: beginner
related: su, id, whoami, tee, usermod
lessons: files-permissions-storage/users-groups-permissions-acls, processes-and-environment/environment-variables
tags: root, privileges, administration, security
---

## In one sentence

`sudo` ("substitute user, do") runs **one command** with another user's privileges, root by default,
after checking that the rules in `/etc/sudoers` allow it.

## How to think about it

Logging in as root for everyday work is dangerous: every typo runs with full power. `sudo` gives you
root's power **one command at a time**, and only when you ask:

1. You type `sudo apt update`.
2. `sudo` checks the **sudoers policy** (`/etc/sudoers` and `/etc/sudoers.d/`). On Ubuntu, members of the
   `sudo` group may run any command.
3. It asks for **your own** password (not root's), then remembers that you authenticated for 15 minutes
   in this terminal.
4. It runs the command as root, with a cleaned-up environment, and logs it (on Ubuntu, in
   `/var/log/auth.log` and the journal).

> **Key idea** `sudo` elevates the **command**, not your shell. Anything your shell does itself, such
> as `>` redirections and `cd`, still happens as you.

## Options you will actually use

| Option    | What it does                                                              |
| --------- | ------------------------------------------------------------------------- |
| `-u USER` | Run the command as `USER` instead of root                                 |
| `-i`      | Start a login shell as the target user (root by default); `exit` to leave |
| `-s`      | Start a shell as the target user without a full login                     |
| `-l`      | List what you are allowed to run on this machine                          |
| `-k`      | Forget the remembered password, so the next `sudo` asks again             |
| `-v`      | Refresh the remembered password without running a command                 |
| `-E`      | Ask to keep your environment variables (only if the policy allows it)     |
| `-e FILE` | Edit a file safely as root (the same as `sudoedit FILE`)                  |

## Examples

### Run one command as root

```bash
$ sudo apt update
```

The first time, `sudo` asks for your password; nothing is shown while you type.

### Run a command as another user

```bash
$ sudo -u www-data whoami
www-data
```

Useful for testing what a service account can see, for example `sudo -u postgres psql`.

### Write to a file only root may write

```bash
$ sudo echo 'vm.swappiness=10' > /etc/sysctl.d/99-swappiness.conf
bash: /etc/sysctl.d/99-swappiness.conf: Permission denied
$ echo 'vm.swappiness=10' | sudo tee /etc/sysctl.d/99-swappiness.conf
vm.swappiness=10
```

In the first line your shell opens the file, as you, before `sudo` starts. In the second, `tee` runs as
root and opens it itself.

### Open a root shell for a series of tasks

```bash
$ sudo -i
```

The prompt ends in `#` while you are root. Type `exit` as soon as you are done.

### Check what you may run

```bash
$ sudo -l
```

The last lines list your rules; on Ubuntu a member of `sudo` sees `(ALL : ALL) ALL`, meaning any
command as any user and group.

### Edit a system file safely

```bash
$ sudoedit /etc/hosts
```

Your editor runs as **you** on a temporary copy, and `sudo` copies the result back as root.

## Common mistakes

- **`sudo command > /root/file`.** The redirection is done by your shell, as you, so it fails with
  `Permission denied`. Use `command | sudo tee /root/file`, or run the whole line in a root shell with
  `sudo sh -c 'command > /root/file'`.
- **`sudo cd /root`.** `cd` is a shell builtin, not a program, so you get `sudo: cd: command not found`.
  Use `sudo -i`, or `sudo ls /root`.
- **Editing `/etc/sudoers` with a normal editor.** One syntax error can lock everyone out of `sudo`.
  Always use `sudo visudo`, which checks the file before saving.
- **Expecting a new `sudo` group membership to work at once.** After `usermod -aG sudo ana`, Ana must log
  in again.
- **A program in your own directory is "not found".** `sudo` uses its own safe `PATH`
  (`secure_path`), so `sudo mytool` can fail where `mytool` works. Give the full path.

> **Try it** In the [playground](/playground) (where `sudo` does not ask for a password), run `whoami`
> and `sudo whoami`, then `ls /root` (read the error) and `sudo ls /root`, then
> `sudo -u www-data whoami`.

## Good to know

- A user outside the sudoers policy who tries `sudo` gets a refusal, and the attempt is logged. On Ubuntu
  22.04 the message is `ana is not in the sudoers file.  This incident will be reported.`
- On Ubuntu the `root` account has no password by default, so `su -` does not work; `sudo -i` is the
  intended way to get a root shell.
- `sudo` resets most environment variables for safety (`env_reset`), which is why a variable you
  exported may be missing inside `sudo`.
