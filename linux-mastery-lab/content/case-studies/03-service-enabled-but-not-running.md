# Case Study 3: The Service That Would Not Stay Off (and the One That Would Not Start)

**Covers:** Q8 (systemd) and Q9 (`stop`, `disable`, `mask`). Read lessons 6.1, 6.2 and 6.3 first.
**Format:** a story in four incidents. Cover the answers, explain each aloud, then compare.

---

## The scenario

You manage an Ubuntu server running a web application, with `nginx` in front.

**Incident 1.** After a reboot, `nginx` is not running, but `systemctl is-enabled nginx` prints `enabled`.

**Incident 2.** A colleague says: "I ran `systemctl stop cups` and `systemctl disable cups` to turn off printing, but `cups` is running again after someone printed."

**Incident 3.** Another colleague ran `systemctl mask apache2` to stop it fighting with nginx for port 80. Later a different admin typed `systemctl start apache2` and got an error.

**Incident 4.** You edited `/etc/systemd/system/myapp.service` to change an environment variable, saved the file, and the application still behaves as before.

---

## Question 1. Incident 1: it is enabled but not running. What does that tell you, and what do you do?

<details>
<summary>Answer</summary>

**Enabled** means it is configured to start at boot (symlinks exist). **Active** means running now. They are independent. Enabled but inactive means systemd **tried and the service failed**, or was **stopped** afterwards, or has a **condition** that blocked it.

Steps:

1. `systemctl status nginx`: look at `Active:` (for example `failed (Result: exit-code)`) and the last log lines.
2. `journalctl -u nginx -b`: the real error. Typical causes: **port 80 already in use** (another service holding it), a **configuration syntax error** (`nginx -t`), a missing file or **permission** issue, or a dependency that was not ready (`After=network-online.target`).
3. Fix the cause, then `systemctl start nginx` and confirm with `systemctl status`.

**Narration:** "Enabled only means it starts at boot, so I'd look at why it failed with `systemctl status` and the journal. Often it's a port conflict or a config error."
</details>

---

## Question 2. Incident 2: why did cups come back after stop and disable?

<details>
<summary>Answer</summary>

`stop` stops the running service. `disable` removes the boot symlinks. Neither touches **other triggers**. `cups` is activated by **`cups.socket`** and **`cups.path`**, which stay active and start the service when a print request arrives. `disable` also does not prevent a **manual start** or being **pulled in by a dependency**.

Fix options:

- Stop and disable the triggers too: `systemctl disable --now cups.socket cups.path cups.service`.
- If it must never run: `systemctl mask cups.service cups.socket cups.path`.

Find what triggers a unit with `systemctl list-dependencies --reverse cups` and `systemctl list-sockets`.

**Narration:** "`disable` only removes the boot link. A socket or path unit can still start the service on demand, so I'd disable those too, or mask the service if it must never run."
</details>

---

## Question 3. Incident 3: what did mask do, and what error appeared?

<details>
<summary>Answer</summary>

`mask` created a symlink `/etc/systemd/system/apache2.service` pointing to **`/dev/null`**, shadowing the real unit file, so systemd sees an empty, unstartable unit. A later `systemctl start apache2` fails with:

```
Failed to start apache2.service: Unit apache2.service is masked.
```

Masking also blocks starts triggered by dependencies and by `enable`. It does **not** stop an already running instance (`mask --now` would). To undo it: `systemctl unmask apache2`.

**Was `mask` the right choice?** Yes if it must **never** start, since both `stop` and `disable` leave other routes open. The cost is surprise for the next admin, so **document it**: `systemctl list-unit-files --state=masked` shows all masked units.

**Narration:** "Mask links the unit to `/dev/null`, so nothing can start it, including a manual start, which is why the second admin got the 'masked' error. `unmask` reverses it."
</details>

---

## Question 4. Incident 4: you edited the unit file, but nothing changed. Why?

<details>
<summary>Answer</summary>

Two steps were missed.

1. **`systemctl daemon-reload`**: systemd keeps unit files in memory and must be told to reread them. (It prints a warning on `status` that the unit file changed on disk.)
2. **Restart the service**: `daemon-reload` does **not** restart anything. A running service keeps its old settings (and environment) until it is restarted.

Command sequence: `sudo systemctl daemon-reload && sudo systemctl restart myapp`. Verify with `systemctl show myapp -p Environment` or `systemctl cat myapp`.

Better practice: change a packaged unit with `systemctl edit` (a drop-in under `/etc/systemd/system/myapp.service.d/`), not by editing files in `/usr/lib/systemd/system`.

**Narration:** "systemd needs `daemon-reload` to read the changed file, and the service itself needs a restart, since reload doesn't restart anything."
</details>

---

## Question 5. Summarise stop, disable and mask in one sentence each, with the clean commands for "turn it off now and at boot" and "never let it run".

<details>
<summary>Answer</summary>

- **stop:** stops it **now**. It will return at boot if enabled, or when triggered.
- **disable:** removes the **boot** symlinks, but it can still be started by hand or by dependencies, sockets and timers.
- **mask:** links it to `/dev/null`, so it **cannot be started at all**.

Turn it off now **and** at boot: `systemctl disable --now name`. Never let it run: `systemctl mask --now name` (plus its socket or path units if it has them).
</details>

---

## What this case teaches about answering

- **Active and enabled are different questions.** Many "service problems" are one being confused for the other.
- **Services are often triggered by more than the boot link.** Sockets, paths, timers and dependencies.
- **Name the exact commands and what each one changes.** It shows you understand the mechanism, not only the words.
