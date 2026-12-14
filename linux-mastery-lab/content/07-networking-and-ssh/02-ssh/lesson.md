# Lesson 7.2: SSH

> **Interview question (Q10):** "What is SSH, and roughly how does it work?"
> **Priority:** High. **Reading time:** about 40 minutes.
> **Builds on:** Lesson 4.3 (permissions), Lesson 3.2 (environment), networking basics (Lesson 7.1: ports, TCP, DNS).
> **Note "roughly":** the interviewer wants the shape of the protocol, not every cipher name.

## What you will be able to do after this lesson

- Define SSH and say what it replaced and why.
- Explain the three phases: connect and agree, secure the channel and verify the server, authenticate the user.
- Explain host keys, `known_hosts` and the "trust on first use" model.
- Explain public-key authentication, and why the private key never travels.
- Name the files, commands, and common features (port forwarding, `scp`, `sftp`, jump hosts).
- Diagnose the classic errors.

---

## 1. The problem: working on a machine you reach through strangers

You need to log in to a server in a data centre. Between your laptop and that server sit your Wi-Fi, your provider's routers, and a dozen networks you do not control. Anyone along the way could read, copy or alter what passes.

Before SSH, tools like **telnet**, **rsh** and plain **FTP** sent everything as it was typed: your **password and every command crossed the network in plain text**. A secure replacement must give you three things:

1. **Secrecy**: nobody in between can read the traffic.
2. **Integrity**: nobody in between can change it without being detected.
3. **Identity, both ways**: you know you reached the real server, and the server knows it is really you.

### A sealed diplomatic bag

You need to send instructions to a remote office over a public postal system. SSH is like this arrangement:

1. **Check the office is real.** You compare the seal on the door with one you recorded the first time (the **host key**).
2. **Agree a secret code, in public, without ever saying it.** The two of you do a mathematical trick so that both end up with the same secret key, although nobody listening can work it out (the **key exchange**).
3. **From then on, everything goes in a locked, tamper-evident bag** (encryption plus integrity checks).
4. **Prove who you are.** Not by sending a password, but by signing a challenge with a key only you hold (**public-key authentication**).

Where the picture breaks: no real envoy can agree a secret by shouting in a crowded room, but the mathematics of step 2 really allows it. And step 1 is only as good as your first visit: if you recorded a forger's seal that day, the check protects the forger.

> **SSH (Secure Shell) is a network protocol for securely logging in to and running commands on a remote machine, and for transferring files and tunnelling traffic, over an encrypted, authenticated connection. It normally listens on TCP port 22.**

The standard implementation is **OpenSSH**, which provides [`ssh`](/commands/ssh) (the client), `sshd` (the server), [`ssh-keygen`](/commands/ssh-keygen), `ssh-agent`, `ssh-add`, [`scp`](/commands/scp) and `sftp`.

> **Key idea** SSH first builds an encrypted, tamper-proof channel and checks the server's identity, and only then checks yours. With keys, no reusable secret ever crosses the network.

---

## 2. What it protects against

| Threat                                                | How SSH defends                                                             |
| ----------------------------------------------------- | --------------------------------------------------------------------------- |
| **Eavesdropping** (reading your password or commands) | The channel is **encrypted**                                                |
| **Tampering** (changing data in transit)              | Every packet has an **integrity check** (a MAC or authenticated encryption) |
| **Impersonating the server** (a man-in-the-middle)    | The **host key** is verified against the one you saw before                 |
| **Impersonating you**                                 | **Public-key authentication** (or another strong method)                    |
| **Replay** (re-sending recorded traffic)              | Session-specific keys and sequence numbers                                  |

---

## 3. How it works, in three phases

Four terms first:

- **Symmetric encryption** uses **one shared key** to lock and unlock data. It is fast. The problem is getting the same key to both ends safely.
- **Asymmetric (public-key) cryptography** uses a **key pair**. The **public key** can be shown to anyone. The **private key** is kept secret. It is much slower than symmetric encryption.
- A **signature** is a value only the private key can produce, and anyone with the public key can check.
- A **fingerprint** is a short summary (a hash) of a public key, so a person can compare keys at a glance.

### Phase 1: Connect and agree

The client opens a TCP connection to the server on port 22. Both sides send a greeting with the protocol version and lists of algorithms they support (key exchange, host key type, cipher, integrity). They choose the best ones they have in common.

### Phase 2: Secure the channel and verify the server

![The handshake](diagrams/handshake.png)

1. **Key exchange.** The two sides use **Diffie-Hellman**, today usually **elliptic-curve** (such as `curve25519`); recent OpenSSH versions combine it with a post-quantum algorithm. Each side sends a public value. Each combines the other's public value with its own private value, and both arrive at the **same shared secret**, which was **never sent** over the network. An eavesdropper sees only the public values and cannot compute the secret.
2. **Server authentication.** The server sends its **host public key**, and **signs** the exchange with its **host private key**. This proves it holds that key, so it is the server you met before and not an impostor.
3. **The client checks the host key** against `~/.ssh/known_hosts`:
   - **Seen before and matches:** continue silently.
   - **Never seen:** SSH shows the key's fingerprint and asks whether to trust it. If you accept, it is saved. This is **trust on first use (TOFU)**.
   - **Changed:** SSH stops with a loud warning, `WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!`, because either the server was rebuilt or someone is intercepting the connection.
4. **Session keys.** From the shared secret, both sides derive **symmetric** keys. All further traffic is encrypted and integrity-protected with a fast symmetric cipher (for example ChaCha20-Poly1305 or AES-GCM).

**Why both asymmetric and symmetric?** Asymmetric cryptography solves the "agree a secret over an open network" and "prove identity" problems, but is slow. Symmetric encryption is fast, so it carries the bulk data once a key is agreed.

### What trust on first use looks like

The first time you connect to a server, OpenSSH 8.9 (Ubuntu 22.04) asks:

```bash
$ ssh asha@web1
The authenticity of host 'web1 (203.0.113.10)' can't be established.
ED25519 key fingerprint is SHA256:mF3Qx0kPZ7c2YJm1hL9aT4uWv8sN6eR5dB0gH2iK3jE.
This key is not known by any other names
Are you sure you want to continue connecting (yes/no/[fingerprint])? yes
Warning: Permanently added 'web1' (ED25519) to the list of known hosts.
```

(Your host name, address and fingerprint will differ.)

1. SSH has never seen this server, so it cannot know whether the key is genuine.
2. It shows the key's **fingerprint**, so you can compare it with the real one.
3. You answer `yes` (or paste the expected fingerprint, and SSH compares it for you).
4. The key is saved in `~/.ssh/known_hosts`. From now on, any different key triggers the loud warning.

To get the real fingerprint, ask the server's administrator, or read it on the server itself through a trusted route (a cloud console, for example) with `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`.

> **Try it** In the [playground](/playground), run `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`. The output is the key size (`256`), the `SHA256:` fingerprint, the key's comment, and `(ED25519)`: exactly what a client connecting to this machine would be asked to check.

### Phase 3: Authenticate the user

The encrypted channel exists, but the server does not yet know who you are. The common methods:

| Method                                            | How it works                                                                  | Notes                                                |
| ------------------------------------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------- |
| **Public key**                                    | You prove you hold a private key matching a public key the server has on file | **Preferred.** Strong, no secret crosses the network |
| **Password**                                      | You send the password through the encrypted channel                           | Works, but guessable. Often disabled                 |
| **Certificates**                                  | A trusted certificate authority (CA) signs user or host keys                  | Scales well in large organisations                   |
| **Hardware keys / FIDO2** (`sk-` key types)       | The private key lives on a security key                                       | Strong, phishing-resistant                           |
| **GSSAPI / Kerberos, keyboard-interactive (MFA)** | Enterprise single sign-on, one-time codes                                     | Common in corporate settings                         |

### Public-key authentication in detail

![Public-key authentication](diagrams/pubkey-auth.png)

- You generate a **key pair** with `ssh-keygen -t ed25519`. The **private key** stays on your machine (`~/.ssh/id_ed25519`, mode `600`, optionally protected by a **passphrase**). The **public key** (`id_ed25519.pub`) is safe to share.
- You put the public key on the server, in `~/.ssh/authorized_keys` of the account you will log in as (`ssh-copy-id user@host` does this for you).
- At login, the server checks that your public key is listed, then **challenges** you: sign this data, which includes the **session identifier** (a value unique to this connection, from the key exchange).
- You sign it. The server verifies the signature with the public key.
- **The private key never leaves your machine, and no reusable secret is sent.** An attacker who records the whole session cannot log in later, because a new session has a new identifier and needs a new signature.

### Worked example: make a key and look at it

```bash
$ ssh-keygen -t ed25519 -C "asha@laptop"
$ ls -l ~/.ssh
$ cat ~/.ssh/id_ed25519.pub
```

1. `ssh-keygen` asks where to save the key (press Enter for `~/.ssh/id_ed25519`) and for a passphrase. It then prints the new key's fingerprint.
2. `ls -l` shows two files: the private key with `-rw-------` (600, owner only) and the public key with `-rw-r--r--` (644).
3. The public key is one line in three parts: the type `ssh-ed25519`, the key itself in base64 (every Ed25519 public key begins `AAAAC3NzaC1lZDI1NTE5`), and your comment `asha@laptop`. That single line is what goes into a server's `authorized_keys`.

> **Try it** In the [playground](/playground), run the three commands above. Then run `ssh-keygen -lf ~/.ssh/id_ed25519.pub` and check that the fingerprint matches the one printed when the key was made.

A **passphrase** encrypts the private key file on your disk, so a stolen laptop does not mean a stolen key. It is used only locally and never sent. **`ssh-agent`** holds the unlocked key in memory, so you type the passphrase once per session (`ssh-add` loads a key into it).

### After login

SSH carries several **channels** over the one encrypted connection:

- an interactive **shell** (with a pseudo-terminal),
- a single **command** (`ssh host uptime`),
- **file transfer** (`scp`, `sftp`, [`rsync`](/commands/rsync) `-e ssh`),
- **port forwarding** and **tunnels**,
- **X11 or agent forwarding** (use sparingly).

**Port forwarding** sends another TCP connection through the SSH tunnel. The common case: reaching a database that is not exposed to the internet, through a server you can SSH into.

```mermaid title="ssh -L 5433:db.internal:5432 bastion"
flowchart LR
  A["Your app connects to localhost:5433"] --> B["ssh on your laptop"]
  B -->|"encrypted SSH connection"| C["sshd on bastion"]
  C -->|"ordinary TCP, inside the private network"| D["db.internal:5432"]
```

1. Your laptop's `ssh` listens on local port 5433.
2. Anything that connects there is carried, encrypted, to the bastion.
3. The bastion opens the connection to `db.internal:5432` **on your behalf**. The destination name is looked up from the bastion's side, so `localhost` in such a command would mean the bastion itself.

---

## 4. Files and commands

| Path                      | Purpose                                               | Correct permission                       |
| ------------------------- | ----------------------------------------------------- | ---------------------------------------- |
| `~/.ssh`                  | The directory itself                                  | `700`                                    |
| `~/.ssh/id_ed25519`       | Your private key                                      | `600` (SSH refuses keys others can read) |
| `~/.ssh/id_ed25519.pub`   | Your public key                                       | `644`                                    |
| `~/.ssh/authorized_keys`  | Public keys allowed to log in as you                  | `600` (or `644`), not writable by others |
| `~/.ssh/known_hosts`      | Host keys of servers you trust                        | `644`                                    |
| `~/.ssh/config`           | Per-host client settings (user, key, port, jump host) | `600`                                    |
| `/etc/ssh/sshd_config`    | **Server** configuration                              | `644`                                    |
| `/etc/ssh/ssh_host_*_key` | The **server's** private host keys                    | `600`, root only                         |

With `StrictModes yes` (the default), `sshd` ignores `authorized_keys` if your home directory, `~/.ssh` or the file itself is writable by other users.

> **Common mistake** A private key with loose permissions, for example after copying it from another machine. `ssh` prints `WARNING: UNPROTECTED PRIVATE KEY FILE!`, says the permissions are "too open", and ignores the key, so login then fails. Fix it with [`chmod`](/commands/chmod) `600 ~/.ssh/id_ed25519`.

| Command                              | Does                                                                    |
| ------------------------------------ | ----------------------------------------------------------------------- |
| `ssh user@host`                      | Log in                                                                  |
| `ssh -i key -p 2222 user@host`       | Choose a key and port                                                   |
| `ssh host command`                   | Run one command                                                         |
| `ssh-keygen -t ed25519 -C "comment"` | Create a key pair                                                       |
| `ssh-copy-id user@host`              | Install your public key on the server                                   |
| `ssh-agent`, `ssh-add`               | Keep a decrypted key in memory for the session                          |
| `scp file user@host:path`            | Copy a file (use `sftp` or `rsync` for more)                            |
| `sftp user@host`                     | Interactive file transfer                                               |
| `ssh -L 8080:localhost:80 host`      | **Local** forward: your port 8080 leads to port 80 on `host` itself     |
| `ssh -R 9000:localhost:3000 host`    | **Remote** forward: the server's port 9000 leads back to your port 3000 |
| `ssh -D 1080 host`                   | A **SOCKS proxy** through the server                                    |
| `ssh -J jump host`                   | Connect **through a jump host (bastion)**                               |
| `ssh -v host`                        | Verbose output for debugging (`-vvv` for more)                          |
| `ssh-keygen -R host`                 | Remove a stale `known_hosts` entry                                      |
| `sudo sshd -t` / `sudo sshd -T`      | Test the server configuration / show the effective configuration        |
| `systemctl status ssh`               | On Ubuntu the service is **`ssh`** (on RHEL-family it is `sshd`)        |

On Ubuntu 22.10 and later, `sshd` is **socket-activated** (Lesson 6.2): `ssh.socket` listens on port 22 and starts `ssh.service` when a connection arrives. On Ubuntu 24.04, after changing `Port` in the server configuration, run `sudo systemctl daemon-reload` and then `sudo systemctl restart ssh.socket`, so the socket moves to the new port.

---

## 5. Hardening a server (good practice)

In the server configuration:

| Setting                                       | Why                                                            |
| --------------------------------------------- | -------------------------------------------------------------- |
| `PasswordAuthentication no`                   | Removes password guessing. Use keys only                       |
| `PermitRootLogin no` (or `prohibit-password`) | Do not allow direct root logins. Use a normal user plus `sudo` |
| `PubkeyAuthentication yes`                    | Default, ensure it stays on                                    |
| `AllowUsers` or `AllowGroups`                 | Restrict who can log in                                        |
| `MaxAuthTries`, `LoginGraceTime`              | Limit attempts                                                 |
| Keep OpenSSH updated                          | Patches vulnerabilities                                        |
| Rate limiting (`fail2ban`, firewall)          | Slow brute-force attempts                                      |

Changing the port from 22 reduces log noise but is **not** a real security control.

On Ubuntu, the first line of `/etc/ssh/sshd_config` that matters is `Include /etc/ssh/sshd_config.d/*.conf`, and for each setting **sshd keeps the first value it reads**. So a file in `sshd_config.d/` beats a line further down `sshd_config`. Put your changes in a file of your own in that directory.

> **Common mistake** Setting `PasswordAuthentication yes` at the bottom of `sshd_config` and wondering why passwords are still refused. On Ubuntu cloud images a file in `/etc/ssh/sshd_config.d/` already sets it to `no`, and that value was read first. `sudo sshd -T | grep -i passwordauthentication` shows the value actually in force.

A safe change, step by step:

1. Edit your file in `/etc/ssh/sshd_config.d/`.
2. `sudo sshd -t`: it prints nothing if the configuration is valid, and an error with the line number if not.
3. `sudo systemctl reload ssh`.
4. **Keep your current session open**, and test from a **new** terminal. If the new login fails, you still have a way in to fix it.

On **Ubuntu cloud images** the default account is `ubuntu`, your public key is installed by **cloud-init**, and password login is disabled by default.

> **Try it** In the [playground](/playground), run `grep -n Authentication /etc/ssh/sshd_config`. Lines starting with `#` show the built-in defaults; uncommented lines change them. Then run `systemctl status ssh` and `sudo journalctl -u ssh`.

---

## 6. The classic errors

```mermaid title="Diagnosing a failed ssh"
flowchart TD
  A["ssh user@host fails"] --> B{"What does it say?"}
  B -->|"Connection timed out"| C["Network path: IP, route, firewall, security group"]
  B -->|"Connection refused"| D["Host reached: is sshd running, on this port?"]
  B -->|"Permission denied (publickey)"| E["Login: user, key, authorized_keys, permissions"]
  B -->|"HOST IDENTIFICATION HAS CHANGED"| F["Host key differs: verify, then ssh-keygen -R"]
```

| Message                                            | Meaning                                                                                                                               | Check                                                                                                                               |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `Connection refused`                               | A reply said no: usually nothing is listening on that port (`sshd` not running, or the wrong port), sometimes a firewall that rejects | `systemctl status ssh`, `sudo ss -tlnp` on the server                                                                               |
| `Connection timed out`                             | No reply: packets are dropped by a firewall or security group, or the IP or route is wrong                                            | Firewall and cloud security-group rules, network path                                                                               |
| `Permission denied (publickey)`                    | The server rejected your key                                                                                                          | Wrong user, wrong key (`ssh -i`), public key missing from `authorized_keys`, or wrong permissions on `~/.ssh` or the home directory |
| `WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!` | The host key differs from `known_hosts`                                                                                               | A rebuilt server (remove the old entry with `ssh-keygen -R host`), **or** an attacker. Verify before trusting                       |

Remember the distinction: **refused** means reached, but nobody home. **Timed out** means no answer at all.

### Debugging `Permission denied (publickey)` from both ends

1. **Client side:** run `ssh -v user@host`. Lines such as `Offering public key:` show which keys were tried, and `Authentications that can continue: publickey` shows the server is still waiting for an acceptable one. If your key is never offered, it is the wrong file or it was ignored (permissions).
2. **Server side:** run `sudo journalctl -u ssh`. sshd logs the reason, for example `Authentication refused: bad ownership or modes for directory /home/asha` when `StrictModes` rejects your permissions.
3. Fix the cause, then try again. Check the user name too: a key in `ubuntu`'s `authorized_keys` does not let you in as `root`.

---

## 7. Related ideas

- **SSH tunnelling** makes a secure path to something else, for example reaching a database port that is not exposed publicly.
- **Bastion (jump) host:** one hardened machine is the only one exposed, and you hop through it.
- **`scp` vs `sftp`:** both use SSH. `sftp` is a proper file-transfer protocol subsystem. Newer OpenSSH versions (9.0 and later) run `scp` over the SFTP protocol.
- **Telnet and rsh** are insecure predecessors that sent everything in cleartext.
- **Host keys vs user keys:** host keys identify the **server** to you. User keys identify **you** to the server.
- **Certificates** avoid managing thousands of `authorized_keys` files and trusting new host keys by hand.

---

## 8. Common misconceptions

| What people say                                                | What is true                                                                                             |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| "SSH just encrypts the password."                              | It encrypts the whole session, and public-key login sends no password at all.                            |
| "The private key is sent to the server to log in."             | It never leaves your machine. Only a signature is sent.                                                  |
| "The first-time fingerprint prompt is a formality."            | It is the moment you trust the server. Verify it for important hosts.                                    |
| "Changing the port secures SSH."                               | It only reduces noise. Use keys and disable passwords.                                                   |
| "SSH uses only public-key cryptography."                       | Public-key cryptography is for key exchange and authentication. The data uses fast symmetric encryption. |
| "`Connection refused` and `timed out` are the same."           | Refused: a reply said no, usually nothing listening. Timed out: no reply at all.                         |
| "A passphrase on the key is the same as a password for login." | It only unlocks the private key locally.                                                                 |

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

The server holds your public key in `authorized_keys`, challenges you, and you sign data that includes the session identifier with your private key. The server verifies the signature. The private key is never sent.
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

Refused: a reply came back saying no, usually because nothing listens on that port. Timed out: packets were dropped or never reached the host (firewall, routing).
</details>

<details>
<summary>8. Which permissions matter for key login?</summary>

`~/.ssh` 700, private key 600, `authorized_keys` not writable by others, and the home directory not writable by others.
</details>

<details>
<summary>9. You rebuilt a server on the same IP, and <code>ssh</code> now shows "REMOTE HOST IDENTIFICATION HAS CHANGED". What do you do, in order?</summary>

First confirm the new key is genuine: read its fingerprint on the server through a trusted route (`ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` in the cloud console). Then remove the old entry with `ssh-keygen -R host`, connect, and accept the new fingerprint only if it matches.
</details>

<details>
<summary>10. You added <code>PasswordAuthentication yes</code> at the end of <code>/etc/ssh/sshd_config</code> and reloaded, but passwords are still refused. Why?</summary>

On Ubuntu, `sshd_config` includes `/etc/ssh/sshd_config.d/*.conf` at the top, and sshd keeps the first value it reads for each setting. A file there (on cloud images, for example) already set it to `no`. Check with `sudo sshd -T | grep -i passwordauthentication`, and change it in that directory.
</details>

<details>
<summary>11. In <code>ssh -L 8080:localhost:80 web1</code>, which machine does <code>localhost</code> mean?</summary>

`web1`. The forwarded connection is opened by the SSH server, so the destination is looked up from its side. Your browser connects to `localhost:8080` on your own machine, and that arrives at port 80 on `web1`.
</details>

---

## 11. One-paragraph summary

SSH is an encrypted, authenticated protocol, on TCP port 22, for remote login, command execution, file transfer and tunnelling, which replaced cleartext tools like telnet. The client and server agree on algorithms, perform a Diffie-Hellman key exchange to derive a shared secret, and the server proves its identity with its host key, which the client checks against `known_hosts`. Traffic is then encrypted with symmetric keys, and the user authenticates, preferably with a public key: the server challenges, the client signs with a private key that never leaves it. Harden servers by disabling password and root login, and diagnose problems with `ssh -v`, the server's journal and the exact error text.

**Next:** `interview-prep.md` and `cheatsheet.md`, then Lesson 9.1 (open-source licenses).
