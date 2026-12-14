# Case Study 4: SSH Will Not Let Me In

**Covers:** Q10 (SSH), plus networking, permissions and cloud-init. Read lessons 7.1, 7.2 and 8.3 first.
**Format:** a new Ubuntu cloud instance, and four failures in a row. Cover the answers, diagnose aloud, then compare.

---

## The scenario

You launch an Ubuntu instance in a cloud and try to connect with `ssh -i mykey.pem ubuntu@203.0.113.10`. You meet these problems one after another.

| Attempt         | Result                                                            |
| --------------- | ----------------------------------------------------------------- |
| 1               | `ssh: connect to host 203.0.113.10 port 22: Connection timed out` |
| 2 (after a fix) | `ssh: connect to host 203.0.113.10 port 22: Connection refused`   |
| 3 (after a fix) | `ubuntu@203.0.113.10: Permission denied (publickey).`             |
| 4 (after a fix) | `WARNING: REMOTE HOST IDENTIFICATION HAS CHANGED!`                |

---

## Question 1. Attempt 1: "Connection timed out". What does it mean and what do you check?

<details>
<summary>Answer</summary>

**Timed out** means your packets never got a reply: **dropped or unreachable**. The server was not even asked. Check from the outside in:

1. **Cloud security group or network ACL**: is inbound TCP **port 22** allowed from **your IP**? This is the most common cause.
2. **Instance state and address**: is it running, is the **public IP** correct, does it have a public address and route (internet gateway) at all?
3. **Host firewall** on the instance (`ufw`, nftables) if you have another way in.
4. **Your own network** blocking outbound port 22 (a corporate firewall).

**Narration:** "A timeout means no reply, so something is dropping packets, most often the cloud security group not allowing port 22 from my address. I'd check that, then routing and the public IP."
</details>

---

## Question 2. Attempt 2: after opening port 22, it says "Connection refused". Why is this different?

<details>
<summary>Answer</summary>

**Refused** means the packet **reached the host**, and the host answered "nothing is listening on that port." The network path is now fine. The problem is on the server: **`sshd` is not running** (or not enabled, or crashed because of a bad `sshd_config`), or it is listening on **another port**.

Steps: use the cloud's **serial console** or session manager, then `systemctl status ssh` (the service is **`ssh`** on Ubuntu), `journalctl -u ssh`, `sudo sshd -t` (validate the config), `ss -tlnp | grep sshd`. If cloud-init is still running, `sshd` may not be up yet (`cloud-init status --wait`).

**Narration:** "Refused means I reached the machine but nothing listens on 22, so I'd check that `sshd` is running and its configuration is valid, using the console if I can't log in."
</details>

---

## Question 3. Attempt 3: `Permission denied (publickey)`. What do you check?

<details>
<summary>Answer</summary>

The connection and the host key are fine, but the server **rejected your key**. Run `ssh -v` and see which keys were offered. Then check:

1. **Right user?** On Ubuntu images it is `ubuntu`. On Amazon Linux it is `ec2-user`. A wrong username fails identically.
2. **Right key?** The instance may have been launched with a **different key pair**. Use `-i` for the correct private key.
3. **Private key permissions:** it must be `chmod 600`. SSH refuses keys readable by others ("UNPROTECTED PRIVATE KEY FILE").
4. **Server side:** the public key must be in `~/.ssh/authorized_keys` of that user. Permissions: `~/.ssh` 700, `authorized_keys` 600, and the **home directory not writable by others**, or `sshd` ignores the file (`StrictModes`). On a cloud instance cloud-init installed the key, so if cloud-init failed, check `/var/log/cloud-init.log`.
5. **`sshd_config`:** `PubkeyAuthentication yes`, `AllowUsers` not excluding you, and the server logs (`journalctl -u ssh`) will say why.

**Narration:** "The server rejected my key, so I'd run `ssh -v` and check the username, the key file and its 600 permissions, then on the server that the public key is in `authorized_keys` with the right permissions."
</details>

---

## Question 4. Attempt 4: "REMOTE HOST IDENTIFICATION HAS CHANGED". Do you just delete the line?

<details>
<summary>Answer</summary>

**Not automatically.** The warning means the host key presented now differs from the one in `~/.ssh/known_hosts` for that address. Two explanations:

1. **Benign:** the instance was **rebuilt or replaced**, and the **IP address was reused** by a new machine with new host keys (very common in clouds, since public IPs get recycled).
2. **Malicious:** someone is intercepting the connection (a man-in-the-middle).

Verify first: compare the new fingerprint with one obtained **another way** (the cloud console's serial output often prints host key fingerprints at first boot, or check on the server `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`). If it is the expected new host, remove the old entry with `ssh-keygen -R 203.0.113.10` and reconnect, accepting the new key.

**Narration:** "It means the host key changed, either because the server was rebuilt and the IP reused, which is common in the cloud, or because of interception, so I verify the fingerprint through another channel before removing the old entry."
</details>

---

## Question 5. Put the four errors in one picture.

<details>
<summary>Answer</summary>

| Symptom                           | Where it breaks                          | Layer                             |
| --------------------------------- | ---------------------------------------- | --------------------------------- |
| `Connection timed out`            | Packets dropped before reaching the host | Network, firewall, security group |
| `Connection refused`              | Host reached, nothing listening          | Service (`sshd` down, wrong port) |
| `Host identification has changed` | Server identity does not match           | Trust (host key)                  |
| `Permission denied (publickey)`   | Server rejected your credentials         | Authentication                    |

The order follows the protocol: **reach the machine, find the service, trust the server, prove who you are.** This is also the order of the SSH handshake you described in Lesson 7.2.
</details>

---

## What this case teaches about answering

- **Each error message locates the failure.** Read it before acting.
- **Work in protocol order.** Reachability, service, host trust, then authentication.
- **Do not skip security steps.** A changed host key is a warning to verify, not an annoyance to bypass.
