---
name: ssh
category: Remote access
summary: Open an encrypted shell on a remote machine, or run a single command there.
synopsis: ssh [-46AaCfGgKkMNnqsTtVvXxYy] [-B bind_interface] [-b bind_address] [-c cipher_spec] [-D [bind_address:]port] [-E log_file] [-e escape_char] [-F configfile] [-I pkcs11] [-i identity_file] [-J destination] [-L address] [-l login_name] [-m mac_spec] [-O ctl_cmd] [-o option] [-p port] [-Q query_option] [-R address] [-S ctl_path] [-W host:port] [-w local_tun[:remote_tun]] destination [command [argument ...]]
package: openssh-client
level: beginner
related: ssh-keygen, scp, rsync, ss, systemctl
lessons: networking-and-ssh/ssh
tags: ssh, remote, encryption, keys, security
---

## In one sentence

`ssh` ("secure shell") logs you in to another machine over an **encrypted** connection and gives you a
shell there, or runs one command and returns its output.

## How to think about it

Everything you type travels across networks you do not control. SSH wraps the whole conversation in
encryption, and it checks **two identities** before you get a prompt:

| Who is checked | How                                                                                  | Where it is remembered                                    |
| -------------- | ------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| The **server** | Its **host key**. The first time, you are shown its fingerprint and asked to confirm | `~/.ssh/known_hosts` on your machine                      |
| **You**        | A **password**, or better, a **key pair**                                            | Your public key in `~/.ssh/authorized_keys` on the server |

**Keys versus passwords.** A key pair is two files made by [`ssh-keygen`](/commands/ssh-keygen): a
**private key** that never leaves your computer, and a **public key** you copy to servers. The server
challenges you to prove you hold the private key; nothing secret crosses the network, and there is no
password to guess. That is why servers are often set to accept keys only.

The server side is the `sshd` daemon, which listens on TCP port 22 (on Ubuntu its service is `ssh`).

> **Key idea** The private key is your identity: keep it private (permissions `600`) and protect it with
> a passphrase. The public key is safe to share.

## Options you will actually use

| Option                | What it does                                                               |
| --------------------- | -------------------------------------------------------------------------- |
| `user@host`           | Log in to `host` as `user` (without `user@`, your local user name is used) |
| `-p PORT`             | Connect to a port other than 22                                            |
| `-i KEYFILE`          | Use this private key                                                       |
| `-J JUMPHOST`         | Connect through a jump host (bastion) first                                |
| `-L LPORT:HOST:RPORT` | Forward a local port through the server to `HOST:RPORT`                    |
| `-N`                  | Run no remote command (for port forwarding only)                           |
| `-t`                  | Force a terminal, needed for interactive commands such as `sudo` or `top`  |
| `-v`                  | Verbose debugging output (`-vvv` for more)                                 |

## Examples

### Log in to a server

```bash
$ ssh ana@203.0.113.10
```

The first time, `ssh` shows the server's key fingerprint and asks whether to continue. Check it
against a trusted source before typing `yes`. (The address is an example.)

### Run one command remotely

```bash
$ ssh ana@203.0.113.10 'df -h /'
```

The command runs on the server, the output appears here, and the connection closes.

### Use a key and a non-standard port

```bash
$ ssh -i ~/.ssh/id_ed25519 -p 2222 ana@203.0.113.10
```

### Save the details in ~/.ssh/config

```bash
$ cat ~/.ssh/config
Host web
    HostName 203.0.113.10
    User ana
    Port 2222
    IdentityFile ~/.ssh/id_ed25519
$ ssh web
```

After writing this file, `ssh web` is all you type; `scp` and `rsync` use the same alias.

### Reach a private server through a bastion

```bash
$ ssh -J ana@bastion.example.com ana@app01
```

`ssh` first connects to the bastion, then on to `app01`, a name that only needs to resolve on the
bastion's side.

### Reach a remote web interface through a tunnel

```bash
$ ssh -N -L 8080:localhost:80 ana@203.0.113.10
```

While this runs, `http://localhost:8080` on your machine reaches port 80 on the server.

## Common mistakes

- **Private key permissions too open.** `ssh` refuses the key with `WARNING: UNPROTECTED PRIVATE KEY
FILE!` and a line saying the permissions are "too open". Fix with `chmod 600 ~/.ssh/id_ed25519`.
- **`Permission denied (publickey)`.** Usually the wrong user, the wrong key, the public key missing
  from `~/.ssh/authorized_keys`, or that file or `~/.ssh` writable by others on the server. `ssh -v`
  shows which keys were offered.
- **Typing `yes` past `REMOTE HOST IDENTIFICATION HAS CHANGED!`.** It can mean an attacker in the
  middle. Confirm the server was really rebuilt, then remove the old key with `ssh-keygen -R HOST`.
- **Unquoted remote commands.** In `ssh host ls *.log`, your **local** shell expands `*.log` first.
  Quote it: `ssh host 'ls *.log'`.
- **Locking yourself out.** Before setting `PasswordAuthentication no` on a server, test key login in a
  second terminal while the first session is still open.

> **Try it** The [playground](/playground) cannot open real connections, but it does simulate
> `ssh-keygen`. On two real Linux machines (or a VM), create a key with `ssh-keygen -t ed25519`, copy it
> with `ssh-copy-id user@host`, and log in with `ssh -v user@host` to watch the key being accepted.

## Good to know

- `ssh-copy-id user@host` appends your public key to the server's `authorized_keys` with the right
  permissions.
- `ssh-agent` and `ssh-add` hold your decrypted key in memory, so you type the passphrase once per
  session.
- Typing `~.` at the start of a line closes a frozen SSH session.
