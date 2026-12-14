# Interview Prep: SSH (Q10)

## The question, word for word

> "What is SSH, and roughly how does it work?"

**Type:** "What is X?" with "roughly how". Define it, then give the three-step shape. Do not recite cipher names.

**What the interviewer is listening for:** encrypted remote access, replaced telnet, key exchange, host key verification, and public-key authentication where the private key stays local.

---

## The 30-second answer

> "SSH is a protocol for securely logging in to a remote machine and running commands, transferring files and tunnelling traffic, over an encrypted connection, normally on port 22. It works in three steps: the client and server negotiate and do a key exchange to create shared session keys without sending them; the server proves its identity with its host key, which the client checks against `known_hosts`; and then the user authenticates, ideally with a public key, where the server challenges and the client signs with a private key that never leaves its machine."

---

## The narrated answer (about 85 seconds)

| Beat                | Say                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Delivery                                                                                    |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| **1. What it is**   | "SSH, Secure Shell, is a protocol for securely logging in to a remote machine and running commands, transferring files and tunnelling traffic over an untrusted network. It replaced telnet and rsh, which sent everything, including passwords, in clear text. It listens on TCP port 22, and OpenSSH is the standard implementation."                                                                                                                                                                                                                                                                                                                                                             | Clear and brief.                                                                            |
| **2. How it works** | "Roughly, it happens in three steps. First the client connects and they agree on algorithms. Second, they do a key exchange, usually elliptic-curve Diffie-Hellman, so both sides derive the same shared secret without ever sending it. The server proves its identity by signing with its host key, and the client checks it against `known_hosts`, which is trust on first use, with a warning if it ever changes. From then on traffic is encrypted and integrity-checked with fast symmetric keys. Third, the user authenticates, ideally with a public key: the server has my public key in `authorized_keys`, challenges me, and I sign with my private key, which never leaves my machine." | Count "first, second, third" with a visible rhythm. Slow down on "never leaves my machine". |
| **3. Practice**     | "Day to day I use `ssh-keygen` to make a key, `ssh-copy-id` to install it, and for hardening I disable password login and root login in `sshd_config`. It also does file transfer with `scp` or `sftp`, and port forwarding through `-L` and `-R`."                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Light. Shows you use it.                                                                    |

---

## Follow-up questions and answers

**Q. What is the difference between the host key and my user key?**
The host key identifies the **server** to you (checked against `known_hosts`). Your user key identifies **you** to the server (listed in `authorized_keys`).

**Q. What is `known_hosts` and what is trust on first use?**
A file of server host keys you have accepted. The first time you connect, SSH shows the fingerprint and asks you to trust it. After that it warns loudly if the key changes. The risk is accepting a fake key at first contact, so verify fingerprints for important hosts.

**Q. How does the key exchange work, simply?**
Each side makes a private value and sends a derived public value. Combining the other's public value with its own private value gives both the same secret. Someone watching sees only the public values and cannot compute the secret.

**Q. Why use both asymmetric and symmetric cryptography?**
Asymmetric methods solve key agreement and identity proof but are slow. Symmetric ciphers are fast, so they encrypt the bulk traffic once a key is agreed.

**Q. How does public-key authentication work?**
The server has your public key. It challenges you to sign data that includes the session ID. You sign with your private key, and the server verifies with the public key. Nothing reusable crosses the network, and the private key never leaves your machine.

**Q. Is public-key login better than a password?**
Yes. It cannot be guessed by brute force, nothing secret is transmitted, and it can be protected by a passphrase or hardware key.

**Q. What does the passphrase on a private key do?**
It encrypts the private key file on your disk. It is used locally to unlock the key. It is never sent to the server.

**Q. What is `ssh-agent`?**
A process that holds decrypted keys in memory so you type the passphrase once per session. Agent forwarding can pass it to a remote host, which is convenient but risky on untrusted servers.

**Q. What is port forwarding?**
Tunnelling a TCP port through the SSH connection. `-L` (local) makes a local port reach a remote destination. `-R` (remote) makes a remote port reach back to you. `-D` creates a SOCKS proxy.

**Q. What is a bastion or jump host?**
A hardened server that is the only machine exposed to the internet. You SSH through it (`ssh -J bastion target`) to reach private machines.

**Q. How do you harden an SSH server?**
Disable password authentication and root login, use keys, restrict users with `AllowUsers`, limit attempts, keep OpenSSH updated, rate-limit with a firewall or `fail2ban`. Changing the port only reduces log noise.

**Q. "Permission denied (publickey)". How do you debug?**
Run `ssh -v` to see which keys were offered. Check the username, that the right key is used (`-i`), the public key is in the server's `authorized_keys`, and permissions: `~/.ssh` 700, `authorized_keys` 600, home not writable by others. Check the server's `sshd_config` and logs (`journalctl -u ssh`).

**Q. "Connection refused" or "timed out"?**
Refused: reached the host, nothing is listening on the port, so check `sshd` and the port. Timed out: packets are dropped, so check the firewall, security group, routing and the IP.

**Q. What does "REMOTE HOST IDENTIFICATION HAS CHANGED" mean?**
The server's host key no longer matches `known_hosts`. Either it was reinstalled or its keys regenerated (remove the old entry with `ssh-keygen -R host`), or someone is intercepting. Confirm through another channel first.

**Q. What is the difference between `scp` and `sftp`?**
Both use SSH. `scp` copies files non-interactively. `sftp` is an interactive, richer file-transfer protocol. `rsync -e ssh` adds efficient synchronisation.

**Q. What is SSH used for beyond login?**
File transfer, tunnelling, port forwarding, Git over SSH, remote commands in automation (Ansible), and X11 forwarding.

---

## Traps to avoid

| Trap                                       | Say this instead                                              |
| ------------------------------------------ | ------------------------------------------------------------- |
| "SSH encrypts the password."               | "Everything is encrypted, and with keys no password is sent." |
| "The private key is sent to the server."   | "Only a signature is sent."                                   |
| Naming ciphers without explaining the flow | Give the three steps first                                    |
| "Change the port to secure it."            | "Keys and no passwords. The port only reduces noise."         |
| Skipping host key verification             | Mention `known_hosts` and trust on first use                  |

## If you blank out

> "SSH is an encrypted way to log in to remote machines. The client and server agree on a secret key, the server proves who it is, and then I log in with a key pair so my private key never leaves my machine."

## Delivery notes

- "Roughly" means three steps. Resist the urge to name every algorithm.
- Keep the failure-mode errors (`refused`, `timed out`, `publickey`) ready. They are the common follow-ups.
