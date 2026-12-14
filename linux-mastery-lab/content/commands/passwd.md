---
name: passwd
category: Users and groups
summary: Change a user's password, or lock, unlock and expire it.
synopsis: passwd [options] [LOGIN]
package: passwd
level: beginner
related: useradd, usermod, su, sudo, id
lessons: files-permissions-storage/users-groups-permissions-acls
tags: password, accounts, shadow, security
---

## In one sentence

`passwd` sets a new password for your account, or, run by root, for any account, and manages password
locking and expiry.

## How to think about it

Passwords are not stored anywhere in readable form. `/etc/shadow` holds a **hash** of each password: a
one-way scrambled value that can be checked but not reversed. Only root can read or write
`/etc/shadow`, so how can an ordinary user change their own password?

The answer is the **setuid** bit. `/usr/bin/passwd` is owned by root and has mode `rwsr-xr-x`: the `s`
makes it run with root's privileges whoever starts it. The program itself then enforces the rules:
normal users must type their current password and may change only their own.

| Who runs it              | What happens                                          |
| ------------------------ | ----------------------------------------------------- |
| A user: `passwd`         | Asks for the current password, then the new one twice |
| root: `sudo passwd chen` | Sets Chen's password without asking for the old one   |

> **Key idea** Nothing appears on screen while you type a password, not even asterisks. That is normal:
> keep typing and press Enter.

## Options you will actually use

| Option      | What it does                                                                 |
| ----------- | ---------------------------------------------------------------------------- |
| (no option) | Change the password of `LOGIN`, or your own if no name is given              |
| `-l`        | Lock the password, so password logins fail                                   |
| `-u`        | Unlock a locked password                                                     |
| `-e`        | Expire the password: the user must choose a new one at the next login        |
| `-S`        | Show the password status of an account                                       |
| `-d`        | Delete the password (the account then needs no password; rarely a good idea) |
| `-x DAYS`   | Set the maximum number of days a password stays valid                        |

## Examples

### Change your own password

```bash
$ passwd
```

You are asked for your current password, then for the new one twice. If the two copies differ, or the
new password is judged too weak, nothing changes and you can try again.

### Set a password for another user

```bash
$ sudo passwd chen
```

As root, you set Chen's password directly. This is the step that makes an account created with
`useradd` usable.

### Force a new password at the next login

```bash
$ sudo passwd -e chen
```

Useful when you hand over a temporary password: Chen must replace it when logging in.

### Check an account's password status

```bash
$ sudo passwd -S chen
```

One line starts with the name and a status letter: `P` for a usable password, `L` for locked, `NP` for no
password, followed by the date of the last change and the ageing limits.

### Lock and unlock an account's password

```bash
$ sudo passwd -l chen
$ sudo passwd -u chen
```

Locking keeps the hash but makes it impossible to match, so it can be unlocked later with the same
password.

## Common mistakes

- **Thinking the keyboard is broken.** Password prompts show nothing while you type.
- **Expecting `passwd -l` to block SSH keys.** It locks only the password. A user with an authorised SSH
  key can still log in; also expire the account (`sudo usermod -e 1 chen`) to block it fully.
- **Running `passwd chen` without `sudo`.** Only root may change another user's password; a normal user
  is refused.
- **Setting a root password on Ubuntu "to fix sudo".** It is not needed; Ubuntu is designed to use
  `sudo` with your own password.

> **Try it** The [playground](/playground) does not include `passwd`, so practise on a real Linux machine
> or a virtual machine: create a test user with `sudo useradd -m testuser`, run `sudo passwd -S testuser`,
> set a password with `sudo passwd testuser`, check `-S` again, then lock it with `-l` and look once more.
> Remove the user afterwards with `sudo userdel -r testuser`.

## Good to know

- `ls -l /usr/bin/passwd` shows the setuid bit as `-rwsr-xr-x`, a classic example of setuid in action.
- `chage -l chen` shows the full password-ageing settings in readable form.
- The password rules (length, complexity) come from PAM, configured under `/etc/pam.d/`.
