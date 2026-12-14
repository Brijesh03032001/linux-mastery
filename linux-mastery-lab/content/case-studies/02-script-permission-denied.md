# Case Study 2: The Script That Would Not Run

**Covers:** Q7 (permission denied on a script), plus permissions, PATH and mounts. Read lessons 3.3, 3.4 and 4.3 first.
**Format:** four people report "my script says Permission denied". They are four different problems. Cover the answers, diagnose each aloud, then compare.

---

## The scenario

Four engineers each wrote `fo.sh` with the same contents:

```
#!/bin/bash
echo hello
```

Each runs `./fo.sh` and sees an error. Here is what each finds.

| Engineer | `ls -l fo.sh`                      | Where                | Error                                                                    |
| -------- | ---------------------------------- | -------------------- | ------------------------------------------------------------------------ |
| **Ana**  | `-rw-r--r-- 1 ana ana ... fo.sh`   | `/home/ana`          | `bash: ./fo.sh: Permission denied`                                       |
| **Ben**  | `-rwxr-xr-x 1 ben ben ... fo.sh`   | `/tmp`               | `bash: ./fo.sh: Permission denied`                                       |
| **Chen** | `-rwxr-xr-x 1 chen chen ... fo.sh` | `/srv/team/scripts/` | `bash: ./fo.sh: Permission denied`                                       |
| **Dev**  | `-rwxr-xr-x 1 dev dev ... fo.sh`   | `/home/dev`          | `bash: ./fo.sh: /bin/bash^M: bad interpreter: No such file or directory` |

---

## Question 1. Ana: what is wrong and what is the fix?

<details>
<summary>Answer</summary>

There is **no execute bit** anywhere (`-rw-r--r--`). New files are created as 666 minus umask, so 644. Fix: `chmod +x fo.sh` (or `chmod u+x`), then `./fo.sh`. Alternatively `bash fo.sh`, which only needs read.

**Narration:** "Most likely it's missing the execute permission, because new files are created without it. `ls -l` shows no x. `chmod +x` fixes it."
</details>

---

## Question 2. Ben has `rwxr-xr-x` but it still fails. Why?

<details>
<summary>Answer</summary>

The mode bits are fine, so the cause is outside the file. The file is in `/tmp`, which is often mounted **`noexec`**, so the kernel refuses to execute anything there. Confirm with `findmnt -T /tmp` (look for `noexec` in OPTIONS). Fixes: copy the script to a filesystem that allows execution, run it as `bash /tmp/fo.sh` (which needs only read), or have an administrator change the mount options if policy permits.

**Why the administrator did it:** attackers often drop payloads into world-writable `/tmp`, so `noexec` there is a common hardening step.

**Narration:** "With the execute bit set, the next suspect is the filesystem. `/tmp` is commonly mounted `noexec`, so I'd check `findmnt`, then run it through the interpreter or move it."
</details>

---

## Question 3. Chen has `rwxr-xr-x` in a normal location and still gets denied. What do you check?

<details>
<summary>Answer</summary>

**Every parent directory needs the execute (traverse) bit** for Chen's class. Run `namei -l /srv/team/scripts/fo.sh` to see the permissions of each path component. Likely `/srv/team` is `drwxr-x---` owned by group `devs`, and Chen is **not in `devs`**, or was added to it but **has not logged in again**, so the running shell lacks the group (Lesson 4.3). Fixes: correct the group membership and start a new login session (`id` shows the groups), or adjust the directory permissions or ACL.

Other causes to mention if the first check shows nothing: an **ACL** with a restrictive mask (`getfacl`), or a **security module** such as AppArmor denying execution (check `dmesg` or `journalctl -k`).

**Narration:** "The file is fine, so I'd check the path. Every directory above it needs execute for the user, and `namei -l` shows each step. Also whether the group membership was added but the session not refreshed."
</details>

---

## Question 4. Dev's error is different. What does it mean?

<details>
<summary>Answer</summary>

This is not a permission problem. `^M` is a **carriage return**. The script was edited on Windows and has **CRLF line endings**, so the shebang line reads `#!/bin/bash\r`, and the kernel looks for an interpreter literally named `/bin/bash\r`, which does not exist. Fix: `dos2unix fo.sh` or `sed -i 's/\r$//' fo.sh`, and configure the editor or Git (`core.autocrlf`) to use LF for shell scripts.

**Narration:** "That's the carriage return from Windows line endings making the interpreter name wrong. It looks like a missing file, but the file is the interpreter. `dos2unix` fixes it."
</details>

---

## Question 5. Give the order you would check things if you did not know which engineer you were helping.

<details>
<summary>Answer</summary>

1. **Read the exact error.** "Permission denied" vs "command not found" vs "bad interpreter".
2. `ls -l fo.sh`: is there an **x** for my class, and an **r**?
3. `namei -l path`: do all parent directories have **x**?
4. `findmnt -T file`: is the mount **noexec**?
5. **ACLs and ownership:** `getfacl`, `id`.
6. **Security modules:** `dmesg`, `journalctl -k`, audit logs.
7. **Line endings and shebang:** `file fo.sh`, `head -1 fo.sh | od -c`.

Mention the **workaround** that avoids several causes: `bash fo.sh`.
</details>

---

## What this case teaches about answering

- **The same message has several causes.** Start with the most common (the execute bit), then widen.
- **Use the error text as evidence.** "Permission denied" and "bad interpreter" point to different layers.
- **Name the tool that proves each theory** (`ls -l`, `namei -l`, `findmnt`, `getfacl`).
