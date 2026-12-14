---
name: whoami
category: Users and groups
summary: Print the user name that the current command runs as.
synopsis: whoami [OPTION]...
package: coreutils
level: beginner
related: id, groups, sudo, su
lessons: files-permissions-storage/users-groups-permissions-acls
tags: user, identity, effective user
---

## In one sentence

`whoami` prints the name of the **effective user**: the account whose permissions the command is
running with right now.

## How to think about it

Every process runs as some user. Usually that is you, but `sudo` and `su` start processes as someone
else. `whoami` looks up the **effective user ID** of its own process and prints the matching name. It
answers "if I run a command here, whose permissions will it have?".

Several commands answer similar but different questions:

| Command        | Answers                                                                                                           |
| -------------- | ----------------------------------------------------------------------------------------------------------------- |
| `whoami`       | The effective user of this command (same as `id -un`)                                                             |
| `id`           | The effective user **and** all groups, with numbers                                                               |
| `echo "$USER"` | A variable set at login; it can be stale or changed by hand                                                       |
| `who am i`     | Who logged in on this terminal originally, even after `su` (needs a login record, as SSH and console logins have) |

> **Key idea** Under `sudo`, `whoami` prints `root`. That is the quickest proof that a command really
> runs with root's permissions.

## Options you will actually use

| Option      | What it does                  |
| ----------- | ----------------------------- |
| (none)      | Print the effective user name |
| `--help`    | Show a short usage message    |
| `--version` | Show the version              |

`whoami` has no other options; for more detail use [`id`](/commands/id).

## Examples

### Ask who you are

```bash
$ whoami
ana
```

Your own user name will appear.

### Confirm what sudo does

```bash
$ sudo whoami
root
```

The command runs as root, so `whoami` prints `root`.

### Run a command as a service account

```bash
$ sudo -u www-data whoami
www-data
```

Handy for testing whether the web server's user can reach a file: replace `whoami` with
`cat /var/www/site/config.php`.

### Refuse to run a script as root

```bash
$ if [ "$(whoami)" = root ]; then echo 'Do not run this as root' >&2; exit 1; fi
```

A guard at the top of a script that should run as a normal user. Testing `id -u` against 0 is
equivalent and does not depend on the name.

## Common mistakes

- **Trusting `$USER` instead.** `$USER` is only a variable; it can be changed, and after `su` without
  `-` it may still hold your original name. `whoami` asks the system.
- **Confusing `whoami` with `who am i`.** `who am i` (three words) reports the login on your terminal,
  which stays your original user even inside a `su` session.
- **Reading `whoami` as "which machine".** It prints the user, not the host. Use `hostname` for the
  machine's name.

> **Try it** In the [playground](/playground), run `whoami`, `sudo whoami`, `id -un` and
> `sudo -u www-data whoami`, and explain why the answers differ.

## Good to know

- `whoami` is part of coreutils and prints an error if the UID has no name in the account database,
  which can happen inside some containers.
- The shell prompt on Ubuntu (`ana@web1:~$`) shows the user and host as well, and switches to `#` at the
  end for root.
