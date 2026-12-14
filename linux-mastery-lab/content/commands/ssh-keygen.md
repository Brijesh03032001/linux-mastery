---
name: ssh-keygen
category: Remote access
summary: Create, inspect and manage SSH key pairs and known-host entries.
synopsis: ssh-keygen [-q] [-a rounds] [-b bits] [-C comment] [-f output_keyfile] [-m format] [-N new_passphrase] [-O option] [-t dsa | ecdsa | ecdsa-sk | ed25519 | ed25519-sk | rsa] [-w provider] [-Z cipher]
package: openssh-client
level: beginner
related: ssh, scp, rsync, chmod, ls
lessons: networking-and-ssh/ssh
tags: ssh, keys, ed25519, fingerprint, security
---

## In one sentence

`ssh-keygen` creates the **key pair** you use to log in with SSH instead of a password, and also shows
fingerprints, changes passphrases and cleans up `known_hosts`.

## How to think about it

A key pair is two matching files:

| File            | Example                 | Who sees it                            | Permissions         |
| --------------- | ----------------------- | -------------------------------------- | ------------------- |
| **Private key** | `~/.ssh/id_ed25519`     | Only you. It never leaves your machine | `600` (`rw-------`) |
| **Public key**  | `~/.ssh/id_ed25519.pub` | Anyone. You copy it to servers         | `644`               |

The public key goes into `~/.ssh/authorized_keys` on each server. When you connect, the server asks
you to prove you hold the matching private key; the private key itself is never sent.

A **passphrase** encrypts the private key on disk, so a stolen laptop or backup does not give away your
logins. `ssh-agent` remembers the unlocked key for your session, so you type it once.

Choose the **Ed25519** type: short keys, fast and strong. Older OpenSSH versions (such as the one in
Ubuntu 22.04) create RSA keys when you give no `-t`; OpenSSH 9.5 and later default to Ed25519. Giving
`-t ed25519` makes the choice explicit everywhere.

> **Key idea** Share the `.pub` file freely. Never copy, email or commit the file without `.pub`.

## Options you will actually use

| Option          | What it does                                                                     |
| --------------- | -------------------------------------------------------------------------------- |
| `-t TYPE`       | Key type: `ed25519` (recommended), `rsa`, `ecdsa`                                |
| `-C COMMENT`    | A label stored in the public key, such as `ana@laptop`                           |
| `-f FILE`       | The file name for the private key (the public key gets `.pub` added)             |
| `-N PASSPHRASE` | Set the passphrase on the command line (`''` for none; avoid on shared machines) |
| `-l -f FILE`    | Show the fingerprint of a key                                                    |
| `-p -f FILE`    | Change the passphrase of an existing private key                                 |
| `-y -f FILE`    | Print the public key that belongs to a private key                               |
| `-R HOST`       | Remove a host's entries from `~/.ssh/known_hosts`                                |

## Examples

### Create a key pair

```bash
$ ssh-keygen -t ed25519 -C "ana@laptop"
```

`ssh-keygen` asks where to save the key (press Enter for `~/.ssh/id_ed25519`) and for a passphrase
twice, then prints the key's fingerprint and a small "randomart" picture.

### Put the public key on a server

```bash
$ ssh-copy-id -i ~/.ssh/id_ed25519.pub ana@203.0.113.10
```

It logs in once with your password and appends the key to the server's `authorized_keys`. (The address
is an example.)

### Show a key's fingerprint

```bash
$ ssh-keygen -l -f ~/.ssh/id_ed25519.pub
```

Prints the key size, the `SHA256:` fingerprint, the comment and the type, for example `(ED25519)`.
Compare fingerprints to check that two copies are the same key.

### A separate key for one purpose

```bash
$ ssh-keygen -t ed25519 -f ~/.ssh/deploy_github -C "deploy key"
```

Creates `deploy_github` and `deploy_github.pub`, leaving your main key untouched.

### Add or change a passphrase

```bash
$ ssh-keygen -p -f ~/.ssh/id_ed25519
```

### Forget a server's old host key

```bash
$ ssh-keygen -R 203.0.113.10
```

Do this only after confirming the server was genuinely rebuilt; a changed host key can also mean an
attack.

## Common mistakes

- **Overwriting your existing key.** Running `ssh-keygen` again with the default file name asks
  `Overwrite (y/n)?`. Answering `y` destroys the old key and locks you out of every server that
  trusted it. Use `-f` for a new file.
- **Copying the private key to the server.** Only the `.pub` file goes into `authorized_keys`.
- **Loose permissions.** `ssh` ignores a private key that others can read. Keep `~/.ssh` at `700` and
  the private key at `600`.
- **No passphrase on a laptop key.** Anyone who copies the file can log in as you. Use a passphrase
  plus `ssh-agent`.
- **Pasting a public key with line breaks.** Each key must be one single line in `authorized_keys`.

> **Try it** In the [playground](/playground), run `ssh-keygen -t ed25519 -C "lab key"` and press
> Enter at each prompt. Then run `ls -l ~/.ssh` (note the `600` private key) and
> `ssh-keygen -l -f ~/.ssh/id_ed25519.pub` to see the fingerprint.

## Good to know

- The server has key pairs of its own, the **host keys** in `/etc/ssh/ssh_host_*_key`; their
  fingerprints are what `ssh` asks you to confirm on first connection.
- Keys with the `-sk` types (`ed25519-sk`) live on a hardware security key, so the secret cannot be
  copied off the device.
