# Lesson 7.2: SSH

> **Interview question (Q10):** "What is SSH, and roughly how does it work?"
> **Priority:** High. **Reading time:** about 30 minutes.
> **Builds on:** Lesson 4.3 (permissions), Lesson 3.2 (environment), networking basics (Lesson 7.1: ports, TCP, DNS).
> **Note "roughly":** the interviewer wants the shape of the protocol, not every cipher name.

## What you will be able to do after this lesson

- Define SSH and say what it replaced and why.
- Explain the three phases: connect and agree, secure the channel and verify the server, authenticate the user.
- Explain host keys, `known_hosts` and the "trust on first use" model.
- Explain public-key authentication, and why the private key never travels.
- Name the files, commands, and common features (port forwarding, `scp`, `sftp`, jump hosts).
- Diagnose the three classic errors.

---

## 1. Start with a sealed diplomatic bag

You need to send instructions to a remote office. The postal system is public: anyone along the way can read, copy or alter a postcard. Before SSH, tools like **telnet**, **rsh** and plain **FTP** were postcards: your **password and every command crossed the network in plain text**.

SSH is like this arrangement:
1. **Check the office is real.** You compare the seal on the door with one you recorded the first time (the **host key**).
2. **Agree a secret code, in public, without ever saying it.** The two of you do a mathematical trick so that both end up with the same secret key although nobody listening can work it out (the **key exchange**).
3. **From then on, everything goes in a locked, tamper-evident bag** (encryption plus integrity checks).
4. **Prove who you are.** Not by sending a password, but by signing a challenge with a key only you hold (**public-key authentication**).

> **SSH (Secure Shell) is a network protocol for securely logging in to and running commands on a remote machine, and for transferring files and tunnelling traffic, over an encrypted, authenticated connection. It normally listens on TCP port 22.**

The standard implementation is **OpenSSH**, which provides `ssh` (the client), `sshd` (the server), `ssh-keygen`, `ssh-agent`, `ssh-add`, `scp` and `sftp`.

---

## 2. What it protects against

| Threat | How SSH defends |
|---|---|
| **Eavesdropping** (reading your password or commands) | The channel is **encrypted** |
| **Tampering** (changing data in transit) | Every packet has an **integrity check** (a MAC or authenticated encryption) |
| **Impersonating the server** (a man-in-the-middle) | The **host key** is verified against the one you saw before |
| **Impersonating you** | **Public-key authentication** (or another strong method) |
| **Replay** | Session-specific keys and sequence numbers |

---

## 3. How it works, in three phases

### Phase 1: Connect and agree

The client opens a TCP connection to the server on port 22. Both sides send a hello with the protocol version and lists of algorithms they support (key exchange, host key type, cipher, integrity). They choose the best ones they have in common.

### Phase 2: Secure the channel and verify the server

![The handshake](diagrams/handshake.png)

1. **Key exchange.** The two sides use **Diffie-Hellman** (today usually **elliptic-curve**, such as `curve25519`). Each sends a public value. Each combines the other's public value with its own private value, and both arrive at the **same shared secret**, which was **never sent** over the network. An eavesdropper sees only the public values, and cannot compute the secret.
2. **Server authentication.** The server sends its **host public key**, and **signs** the exchange with its **host private key**. This proves it is the real server and not an impostor.
3. **The client checks the host key** against `~/.ssh/known_hosts`:
   - **Seen before and matches:** continue silently.
   - **Never seen:** SSH shows the key's fingerprint and asks whether to trust it. If you accept, it is saved. This is **trust on first use (TOFU)**.
   - **Changed:** SSH stops with a loud warning, `WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!`, because either the server was rebuilt or someone is intercepting the connection.
4. **Session keys.** From the shared secret, both sides derive **symmetric** keys. All further traffic is encrypted and integrity-protected with a fast symmetric cipher (for example ChaCha20-Poly1305 or AES-GCM).

**Why both asymmetric and symmetric?** Asymmetric cryptography (key exchange, signatures) solves the "agree a secret over an open network" and "prove identity" problems, but is slow. Symmetric encryption is fast, so it carries the bulk data once a key is agreed.

### Phase 3: Authenticate the user

The encrypted channel exists, but the server does not yet know who you are. The common methods:

| Method | How it works | Notes |
|---|---|---|
| **Public key** | You prove you hold a private key matching a public key the server has on file | **Preferred.** Strong, no secret crosses the network |
| **Password** | You send the password through the encrypted channel | Works, but guessable. Often disabled |
| **Certificates** | A trusted CA signs user or host keys | Scales well in large organisations |
| **Hardware keys / FIDO2** (`sk-` key types) | Private key lives on a security key | Strong, phishing-resistant |
| **GSSAPI / Kerberos, keyboard-interactive (MFA)** | Enterprise single sign-on, one-time codes | Common in corporate settings |

### Public-key authentication in detail

![Public-key authentication](diagrams/pubkey-auth.png)

- You generate a **key pair** with `ssh-keygen -t ed25519`. The **private key** stays on your machine (`~/.ssh/id_ed25519`, mode `600`, optionally protected by a passphrase). The **public key** (`id_ed25519.pub`) is safe to share.
- You put the public key on the server, in `~/.ssh/authorized_keys` of the account you will log in as (`ssh-copy-id user@host` does this).
- At login, the server checks that your public key is listed, then **challenges** you: sign this data (which includes the session identifier) with your private key.
- You sign it. The server verifies the signature with the public key.
- **The private key never leaves your machine, and no reusable secret is sent.** An attacker who records the whole session cannot log in later.

### After login

SSH multiplexes several **channels** over the one encrypted connection:
- an interactive **shell** (with a pseudo-terminal),
- a single **command** (`ssh host uptime`),
- **file transfer** (`scp`, `sftp`, `rsync -e ssh`),
- **port forwarding** and **tunnels**,
- **X11 or agent forwarding** (use sparingly).

---

## 4. Files and commands

| Path | Purpose | Correct permission |
|---|---|---|
| `~/.ssh/id_ed25519` | Your private key | `600` (SSH refuses keys others can read) |
| `~/.ssh/id_ed25519.pub` | Your public key | `644` |
| `~/.ssh/authorized_keys` | Public keys allowed to log in as you | `600` (or `644`), not writable by others |
| `~/.ssh/known_hosts` | Host keys of servers you trust | `644` |
| `~/.ssh/config` | Per-host client settings (user, key, port, jump host) | `600` |
| `/etc/ssh/sshd_config` | **Server** configuration | `644` |
| `/etc/ssh/ssh_host_*_key` | The **server's** private host keys | `600`, root only |

`~/.ssh` itself should be `700`. With `StrictModes yes` (the default), `sshd` ignores `authorized_keys` if the home directory or `.ssh` is writable by others.

| Command | Does |
|---|---|
| `ssh user@host` | Log in |
| `ssh -i key -p 2222 user@host` | Choose a key and port |
| `ssh host command` | Run one command |
| `ssh-keygen -t ed25519 -C "comment"` | Create a key pair |
| `ssh-copy-id user@host` | Install your public key on the server |
| `ssh-agent`, `ssh-add` | Keep a decrypted key in memory for the session |
| `scp file user@host:path` | Copy a file (use `sftp` or `rsync` for more) |
| `sftp user@host` | Interactive file transfer |
| `ssh -L 8080:localhost:80 host` | **Local** forward: your port 8080 leads to the remote side's port 80 |
| `ssh -R 9000:localhost:3000 host` | **Remote** forward: the server's port 9000 leads back to your port 3000 |
| `ssh -D 1080 host` | A **SOCKS proxy** through the server |
| `ssh -J jump host` | Connect **through a jump host (bastion)** |
| `ssh -v host` | Verbose output for debugging (`-vvv` for more) |
| `ssh-keygen -R host` | Remove a stale `known_hosts` entry |
| `sudo sshd -T` | Show the server's effective configuration |
| `systemctl status ssh` | On Ubuntu the service is **`ssh`** (on RHEL-family it is `sshd`) |

---

## 5. Hardening a server (good practice)

In `/etc/ssh/sshd_config`:

| Setting | Why |
|---|---|
| `PasswordAuthentication no` | Removes password guessing. Use keys only |
| `PermitRootLogin no` (or `prohibit-password`) | Do not allow direct root logins. Use a normal user plus `sudo` |
| `PubkeyAuthentication yes` | Default, ensure it stays on |
| `AllowUsers` or `AllowGroups` | Restrict who can log in |
| `MaxAuthTries`, `LoginGraceTime` | Limit attempts |
| Keep OpenSSH updated | Patches vulnerabilities |
| Rate limiting (`fail2ban`, firewall) | Slow brute-force attempts |

Changing the port from 22 reduces log noise but is **not** a real security control. After editing the configuration, validate with `sudo sshd -t` and reload the service, **keeping an existing session open** so you do not lock yourself out.

On **Ubuntu cloud images** the default account is `ubuntu`, your public key is installed by **cloud-init**, and password login is disabled by default.

---

## 6. The three classic errors

| Message | Meaning | Check |
|---|---|---|
| `Connection refused` | Nothing is listening on that port: `sshd` is not running, or the wrong port | `systemctl status ssh`, `ss -tlnp` on the server |
| `Connection timed out` | Packets are being dropped: a firewall, security group, wrong IP, or no route | Firewall and cloud security-group rules, network path |
| `Permission denied (publickey)` | The server rejected your key | Wrong user, wrong key (`ssh -i`), public key missing from `authorized_keys`, or wrong permissions on `~/.ssh` or the home directory. Run `ssh -v` to see which keys were tried |
| `WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!` | The host key differs from `known_hosts` | A rebuilt server (remove with `ssh-keygen -R host`), **or** an attacker. Verify before trusting |

Remember the distinction: **refused** means reached but nobody home. **Timed out** means never reached.

---

## 7. Related ideas

- **SSH tunnelling** makes a secure path to something else, for example reaching a database port that is not exposed publicly.
- **Bastion (jump) host:** one hardened machine is the only one exposed, and you hop through it.
- **`scp` vs `sftp`:** both use SSH. `sftp` is a proper file-transfer protocol subsystem. Newer OpenSSH versions run `scp` over the SFTP protocol.
- **Telnet and rsh** are insecure predecessors that sent everything in cleartext.
- **Host keys vs user keys:** host keys identify the **server** to you. User keys identify **you** to the server.
- **Certificates** avoid managing thousands of `authorized_keys` files and trusting new host keys by hand.

---

## 8. Common misconceptions

| What people say | What is true |
|---|---|
| "SSH just encrypts the password." | It encrypts the whole session, and public-key login sends no password at all. |
| "The private key is sent to the server to log in." | It never leaves your machine. Only a signature is sent. |
| "The first-time fingerprint prompt is a formality." | It is the moment you trust the server. Verify it for important hosts. |
| "Changing the port secures SSH." | It only reduces noise. Use keys and disable passwords. |
| "SSH uses only public-key cryptography." | Public-key cryptography is for key exchange and authentication. The data uses fast symmetric encryption. |
| "`Connection refused` and `timed out` are the same." | Refused: reached but nothing listening. Timed out: never reached. |
| "A passphrase on the key is the same as a password for login." | It only unlocks the private key locally. |

---

## 9. Tell it like this

**Step 1. What it is (15 seconds).**
> "SSH, Secure Shell, is a protocol for securely logging in to a remote machine and running commands, transferring files and tunnelling traffic over an untrusted network. It replaced telnet and rsh, which sent everything, including passwords, in clear text. It listens on TCP port 22, and OpenSSH is the standard implementation."

**Step 2. How it works (45 seconds).**
> "Roughly, it happens in three steps. First the client connects and they agree on algorithms. Second, they do a key exchange, usually elliptic-curve Diffie-Hellman, so both sides derive the same shared secret without ever sending it. The server proves its identity by signing with its host key, and the client checks it against `known_hosts`, which is trust on first use, with a warning if it ever changes. From then on traffic is encrypted and integrity-checked with fast symmetric keys. Third, the user authenticates, ideally with a public key: the server has my public key in `authorized_keys`, challenges me, and I sign with my private key, which never leaves my machine."

**Step 3. How I use it (20 seconds).**
> "Day to day I use `ssh-keygen` to make a key, `ssh-copy-id` to install it, and for hardening I disable password login and root login in `sshd_config`. It also does file transfer with `scp` or `sftp`, and port forwarding through `-L` and `-R`."

Total: about 85 seconds.

---

## 10. Self-test

<details>
<summary>1. What is SSH, and which port does it use?</summary>

A protocol for secure remote login, command execution, file transfer and tunnelling over an encrypted, authenticated connection. TCP port 22 by default.
</details>

<details>
<summary>2. How do the client and server get a shared key without sending it?</summary>

Diffie-Hellman (usually elliptic-curve) key exchange: each side combines its private value with the other's public value and arrives at the same secret.
</details>

<details>
<summary>3. How does the client know it is talking to the right server?</summary>

The server signs the exchange with its host private key. The client checks the host public key against `~/.ssh/known_hosts` (trust on first use).
</details>

<details>
<summary>4. How does public-key authentication work?</summary>

The server holds your public key in `authorized_keys`, challenges you, and you sign with your private key. The server verifies the signature. The private key is never sent.
</details>

<details>
<summary>5. Why does SSH use both asymmetric and symmetric cryptography?</summary>

Asymmetric for key exchange and authentication, symmetric for fast encryption of the bulk data.
</details>

<details>
<summary>6. What does "REMOTE HOST IDENTIFICATION HAS CHANGED" mean?</summary>

The server's host key differs from the one recorded. The server may have been rebuilt, or someone may be intercepting. Verify before removing the old entry.
</details>

<details>
<summary>7. "Connection refused" vs "Connection timed out"?</summary>

Refused: the host replied that nothing listens on that port. Timed out: packets were dropped or never reached the host (firewall, routing).
</details>

<details>
<summary>8. Which permissions matter for key login?</summary>

`~/.ssh` 700, private key 600, `authorized_keys` not writable by others, and the home directory not writable by others.
</details>

---

## 11. One-paragraph summary

SSH is an encrypted, authenticated protocol, on TCP port 22, for remote login, command execution, file transfer and tunnelling, which replaced cleartext tools like telnet. The client and server agree on algorithms, perform a Diffie-Hellman key exchange to derive a shared secret, and the server proves its identity with its host key, which the client checks against `known_hosts`. Traffic is then encrypted with symmetric keys, and the user authenticates, preferably with a public key: the server challenges, the client signs with a private key that never leaves it. Harden servers by disabling password and root login, and diagnose problems with `ssh -v` and the error text.

**Next:** `interview-prep.md` and `cheatsheet.md`, then Lesson 9.1 (open-source licenses).
