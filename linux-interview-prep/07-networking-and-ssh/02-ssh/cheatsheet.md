# Cheat Sheet: SSH (Q10)

## The answer in one line
**SSH is an encrypted, authenticated protocol (TCP 22) for remote login, commands, file transfer and tunnelling. Key exchange gives a shared secret, the server proves itself with its host key, then you log in, ideally with a public key.**

## The three phases

![Handshake](diagrams/handshake.png)

1. **Connect and agree** on algorithms.
2. **Key exchange** (Diffie-Hellman, usually elliptic-curve): same secret on both sides, never sent. Server **signs** with its **host key**. Client checks `known_hosts` (**TOFU**). Derive **symmetric** session keys. Everything is now encrypted and integrity-checked.
3. **User authentication**.

## Public-key authentication

![Pubkey auth](diagrams/pubkey-auth.png)

Server holds your **public** key (`authorized_keys`), challenges, you **sign** with the **private** key (never leaves your machine), server verifies.

## Authentication methods
Public key (preferred) · password · certificates · FIDO2 `sk-` keys · GSSAPI/Kerberos · keyboard-interactive (MFA).

## Files and permissions

| Path | Mode |
|---|---|
| `~/.ssh` | 700 |
| `id_ed25519` (private) | 600 |
| `id_ed25519.pub` | 644 |
| `authorized_keys` | 600 (not writable by others) |
| `known_hosts`, `config` | 644 / 600 |
| `/etc/ssh/sshd_config` | server config |
| `/etc/ssh/ssh_host_*_key` | server private host keys, root only |

`StrictModes yes` ignores keys if the home or `.ssh` is writable by others.

## Commands

| Command | Does |
|---|---|
| `ssh user@host` · `-i key` · `-p port` | Log in |
| `ssh-keygen -t ed25519` | New key pair |
| `ssh-copy-id user@host` | Install public key |
| `ssh-agent` / `ssh-add` | Hold key in memory |
| `scp`, `sftp`, `rsync -e ssh` | File transfer |
| `-L` local, `-R` remote, `-D` SOCKS | Port forwarding |
| `-J bastion` | Jump host |
| `ssh -v` | Debug |
| `ssh-keygen -R host` | Remove stale host key |
| `sshd -T` / `sshd -t` | Show / test config |
| `systemctl status ssh` | Ubuntu service name (`sshd` on RHEL) |

## Hardening (`sshd_config`)
`PasswordAuthentication no` · `PermitRootLogin no` · `AllowUsers` · `MaxAuthTries` · keep updated · `fail2ban`. Port change = noise only. Keep a session open when reloading.

## Errors

| Message | Meaning |
|---|---|
| `Connection refused` | Reached host, nothing listening (sshd down, wrong port) |
| `Connection timed out` | Packets dropped (firewall, security group, route) |
| `Permission denied (publickey)` | Key rejected: user, key, `authorized_keys`, permissions |
| `HOST IDENTIFICATION HAS CHANGED` | Host key mismatch: rebuilt server **or** attack |

## Facts
Replaced telnet, rsh, FTP (cleartext). Asymmetric = exchange + identity. Symmetric = bulk data. Passphrase only unlocks the private key locally. Ubuntu cloud images: user `ubuntu`, key via cloud-init, password login off.

## Three-beat narration
1. What it is, replaced telnet, port 22
2. Three steps: agree, key exchange + host key, authenticate
3. How you use and harden it

## Do not say
- "The private key is sent."
- "Changing the port secures it."
