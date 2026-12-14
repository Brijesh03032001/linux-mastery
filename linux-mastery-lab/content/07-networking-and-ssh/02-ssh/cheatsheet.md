# Cheat Sheet: SSH (Q10)

## The answer in one line

**SSH is an encrypted, authenticated protocol (TCP 22) for remote login, commands, file transfer and tunnelling. Key exchange gives a shared secret, the server proves itself with its host key, then you log in, ideally with a public key.**

## Words

| Term          | Meaning                                                  |
| ------------- | -------------------------------------------------------- |
| Symmetric key | One shared key; fast; encrypts the session               |
| Key pair      | Public key (shareable) + private key (secret)            |
| Signature     | Made with a private key, checked with the public key     |
| Fingerprint   | Short hash of a public key, for humans to compare        |
| Host key      | Identifies the **server** to you (`known_hosts`)         |
| User key      | Identifies **you** to the server (`authorized_keys`)     |
| TOFU          | Trust on first use: accept the host key on first connect |

## The three phases

![Handshake](diagrams/handshake.png)

1. **Connect and agree** on algorithms.
2. **Key exchange** (Diffie-Hellman, usually elliptic-curve; newer OpenSSH adds post-quantum): same secret on both sides, never sent. Server **signs** with its **host key**. Client checks `known_hosts` (**TOFU**). Derive **symmetric** session keys. Everything is now encrypted and integrity-checked.
3. **User authentication**.

## Public-key authentication

![Pubkey auth](diagrams/pubkey-auth.png)

Server holds your **public** key (`authorized_keys`), challenges, you **sign** data including the session ID with the **private** key (never leaves your machine), server verifies. Recorded sessions cannot be replayed.

## Authentication methods

Public key (preferred) · password · certificates · FIDO2 `sk-` keys · GSSAPI/Kerberos · keyboard-interactive (MFA).

## Files and permissions

| Path                      | Mode                                                    |
| ------------------------- | ------------------------------------------------------- |
| `~/.ssh`                  | 700                                                     |
| `id_ed25519` (private)    | 600 (else "UNPROTECTED PRIVATE KEY FILE!", key ignored) |
| `id_ed25519.pub`          | 644                                                     |
| `authorized_keys`         | 600 (not writable by others)                            |
| `known_hosts` / `config`  | 644 / 600                                               |
| `/etc/ssh/sshd_config`    | Server config; `Include sshd_config.d/*.conf` at top    |
| `/etc/ssh/ssh_host_*_key` | Server private host keys, root only                     |

`StrictModes yes`: keys ignored if home, `.ssh` or `authorized_keys` writable by others. sshd keeps the **first** value it reads for each setting.

## Commands

| Command                                | Does                                                           |
| -------------------------------------- | -------------------------------------------------------------- |
| `ssh user@host` · `-i key` · `-p port` | Log in                                                         |
| `ssh host command`                     | Run one command                                                |
| `ssh-keygen -t ed25519 -C "c"`         | New key pair                                                   |
| `ssh-keygen -lf file.pub`              | Show a key's fingerprint                                       |
| `ssh-copy-id user@host`                | Install public key                                             |
| `ssh-agent` / `ssh-add`                | Hold unlocked key in memory                                    |
| `scp`, `sftp`, `rsync -e ssh`          | File transfer                                                  |
| `-L 5433:db:5432 bastion`              | Local forward (destination resolved on the server side)        |
| `-R 9000:localhost:3000 host`          | Remote forward                                                 |
| `-D 1080`                              | SOCKS proxy                                                    |
| `-J bastion`                           | Jump host                                                      |
| `ssh -v`                               | Debug (`Offering public key:`)                                 |
| `ssh-keygen -R host`                   | Remove stale host key                                          |
| `sudo sshd -t` / `sudo sshd -T`        | Test / show effective config                                   |
| `systemctl status ssh`                 | Ubuntu service name (`sshd` on RHEL); 22.10+ uses `ssh.socket` |

## Hardening (in `/etc/ssh/sshd_config.d/`)

`PasswordAuthentication no` · `PermitRootLogin no` · `AllowUsers` · `MaxAuthTries` · keep updated · `fail2ban`. Port change = noise only.
Safe change: edit → `sudo sshd -t` → `sudo systemctl reload ssh` → test in a **new** terminal, keep the old one open.

## Errors

| Message                           | Meaning                                                                      | Look at                                                                         |
| --------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `Connection refused`              | Reply said no: nothing listening (sshd down, wrong port) or firewall rejects | `systemctl status ssh`, `ss -tlnp`                                              |
| `Connection timed out`            | No reply: dropped (firewall, security group, route)                          | Network path                                                                    |
| `Permission denied (publickey)`   | Key rejected                                                                 | `ssh -v`; server `journalctl -u ssh`; user, key, `authorized_keys`, permissions |
| `HOST IDENTIFICATION HAS CHANGED` | Host key mismatch: rebuilt server **or** attack                              | Verify fingerprint, then `ssh-keygen -R`                                        |

## Facts

Replaced telnet, rsh, FTP (cleartext). Asymmetric = exchange + identity. Symmetric = bulk data. Passphrase only unlocks the private key locally. Ubuntu cloud images: user `ubuntu`, key via cloud-init, password login off. OpenSSH 9.0+ runs `scp` over SFTP.

## Three-beat narration

1. What it is, replaced telnet, port 22
2. Three steps: agree, key exchange + host key, authenticate
3. How you use and harden it

## Do not say

- "The private key is sent."
- "Changing the port secures it."
