# Lesson 3.4: "Permission denied" on a Script

> **Interview question (Q7):** "Suppose you create a file called fo.sh containing a shell script. When you try to execute it, you get 'Permission denied.' What is wrong, and how would you fix it?"
> **Priority:** High. **Reading time:** about 25 minutes.
> **Builds on:** Lesson 1.1 (the shell and `exec`), Lesson 3.3 (PATH).

## What you will be able to do after this lesson

- Give the most likely cause (no execute bit) and the one-line fix, and explain *why* a new file lacks it.
- Read `ls -l` output and explain `rwx` for owner, group and others.
- Explain `chmod +x`, `chmod 755`, and `bash fo.sh`, and when each applies.
- List the less obvious causes (noexec mount, missing read, directory permissions, security modules) in a sensible diagnostic order.
- Tell "Permission denied" apart from "command not found" and "bad interpreter".

All the behaviours below were tested before being written down.

---

## 1. Start with a door that needs a badge

Think of a file as a room in a building. Three different things can stop you:

1. **The badge for this room.** The file itself has permission bits saying who may read it, write it, or run it.
2. **The corridor.** To reach the room you must pass through every directory above it, and each directory has its own badge rule (execute bit means "may pass through").
3. **The building policy.** The disk the file lives on may have a rule such as "no running programs from this area" (a `noexec` mount), and a security module may have rules of its own.

"Permission denied" is the building telling you one of those three said no. The skill in this question is checking them in the right order. The first one, the room's own badge, is the cause nearly every time.

---

## 2. The most likely answer

A newly created file **does not have the execute permission**.

You can see why. When a program creates a file, it asks for mode `666` (read and write for all, no execute). The shell's **umask** (usually `022`, or `002`) is then subtracted. So a new file ends up as `644` (`-rw-r--r--`) or `664`. Nothing grants execute unless you ask for it. This is a safety feature: a downloaded text file should not become runnable by accident.

So when you type `./fo.sh`, the kernel looks at the file's mode, finds no `x` bit for you, and `execve` fails with the error code `EACCES`. The shell prints:

```
bash: ./fo.sh: Permission denied
```

### Reading `ls -l`

```
-rw-r--r--  1 asha asha  38 Dec 11 10:02 fo.sh
```

| Part | Meaning |
|---|---|
| `-` | File type (`-` regular file, `d` directory, `l` symlink) |
| `rw-` | **Owner** (the user `asha`): read, write, no execute |
| `r--` | **Group** (`asha`): read only |
| `r--` | **Others**: read only |

There is no `x` anywhere, so nobody can execute it.

**Important:** the kernel checks only **one** class. If you are the owner, only the owner bits apply to you, even if the group or others bits would be more generous. Order of checking: owner, then group, then others.

---

## 3. The fix

```
chmod +x fo.sh
./fo.sh
```

### What `chmod` can do

| Command | Result | Notes |
|---|---|---|
| `chmod +x fo.sh` | Adds `x` for owner, group and others (limited by umask) | Quick |
| `chmod u+x fo.sh` | Adds `x` for the owner only | Tightest |
| `chmod 755 fo.sh` | `rwxr-xr-x`: owner all, others read and execute | Common for scripts |
| `chmod 700 fo.sh` | `rwx------`: owner only | Private scripts |

Numeric form: read = 4, write = 2, execute = 1, added per class. So `7` = 4+2+1 = `rwx`, `5` = 4+1 = `r-x`, `4` = `r--`.

### Why `./`?

After the fix, typing just `fo.sh` gives:

```
bash: fo.sh: command not found
```

That is a different error. The shell looks for commands in the directories listed in `PATH`, and the current directory is deliberately **not** there. Writing `./fo.sh` gives an explicit path, which skips the `PATH` search. (Lesson 3.3.)

### The alternative that needs no `x`

```
bash fo.sh
```

Here you are not executing `fo.sh`. You are executing `bash` (which has an `x` bit) and asking it to *read* `fo.sh`. Only **read** permission is needed. This works even on a `noexec` filesystem, which makes it a handy workaround, but you are then not using the script's own shebang.

---

## 4. The shebang line

The first line of a script should say which program interprets it:

```
#!/bin/bash
echo hello
```

This is the **shebang**. When you `execve` a file starting with `#!`, the kernel reads the first line, starts the named interpreter, and passes the script's path to it. Without a shebang, Bash notices that `execve` could not run the file as a program and falls back to running it as a shell script itself. That works, but it is fragile, since another shell would do the same under its own rules.

**Execute alone is not enough for a script.** Because the interpreter must *open and read* the script, a script needs **both `r` and `x`**. A binary needs only `x`, since the kernel loads it directly. Test result: a script with mode `--x------` gives "Permission denied".

---

## 5. If it still says "Permission denied" with `x` set

Check in this order. The diagram follows the same order.

![Diagnosing Permission denied on a script](diagrams/diagnosis-tree.png)

| # | Check | How | Fix |
|---|---|---|---|
| 1 | Execute bit for **your** class | `ls -l fo.sh` | `chmod +x fo.sh` |
| 2 | Read bit (scripts need `r` and `x`) | `ls -l fo.sh` | `chmod u+r fo.sh` |
| 3 | **Every parent directory** has `x` for you | `namei -l /full/path/fo.sh` | `chmod +x` on the directory |
| 4 | **`noexec` mount** | `findmnt -T fo.sh` or `mount` | Run `bash fo.sh`, copy to an exec filesystem, or an admin remounts |
| 5 | **Security module** (AppArmor on Ubuntu, SELinux elsewhere) | `dmesg`, `journalctl -k`, audit log | Adjust the profile or policy |
| 6 | **ACLs** or an unexpected owner | `getfacl fo.sh`, `ls -l` | Correct the ACL or owner |

Notes on the less obvious ones:

- **Directory permissions.** For a directory, `x` means "may pass through to reach something inside". A directory with no `x` for you blocks access to everything beneath it, even files that are themselves executable. Tested: this gave "Permission denied".
- **`noexec` mounts.** An administrator may mount `/tmp`, `/dev/shm`, removable drives or user partitions with the `noexec` option. The kernel then refuses to execute anything there regardless of mode bits. It also has a classic security purpose: attackers often drop payloads into `/tmp`.
- **Setuid on scripts.** Linux ignores the setuid bit on scripts, so `chmod u+s fo.sh` will not make it run as another user.

---

## 6. Telling errors apart

The error text is a diagnostic. Read it.

| Message | What it means | Typical cause |
|---|---|---|
| `Permission denied` | The kernel refused, with `EACCES` | No `x`, no `r`, directory, `noexec`, security module |
| `command not found` | The shell found no such command on `PATH` | Forgot `./`, or the file is somewhere else |
| `No such file or directory` | The path is wrong, **or** the shebang interpreter is missing | Typo, or a bad shebang path |
| `bad interpreter: No such file or directory` with `^M` in the name | The script has Windows line endings (CRLF), so the interpreter is named `/bin/bash\r` | Fix with `dos2unix` or `sed -i 's/\r$//' fo.sh`. Tested: gives `/bin/bash^M: bad interpreter` |
| `Exec format error` | The file is not valid executable code for this system | A binary built for another architecture |

---

## 7. A related fact: permission to *run* is not permission to *delete*

Execute, read and write on a **file** control using its contents. Deleting or renaming a file is controlled by the **directory** that holds it (write plus execute on that directory). This is covered in Lesson 4.3.

---

## 8. Common misconceptions

| What people say | What is true |
|---|---|
| "Permission denied means I need `sudo`." | Usually it means a missing `x`. `sudo ./fo.sh` may work but hides the real fix and runs the script as root. |
| "`chmod 777` fixes everything." | It grants write to everyone, which is a security risk. `chmod +x` or `755` is enough. |
| "If I am in the same directory I can just type the name." | The current directory is not in `PATH`. Use `./fo.sh`. |
| "A script only needs `x`." | A script needs `r` and `x`, because the interpreter reads it. |
| "Mode bits are the whole story." | Directory traversal, `noexec` mounts and security modules can also deny. |
| "`bash fo.sh` is the same as `./fo.sh`." | It needs only read, ignores the shebang, and avoids `noexec` restrictions. |

---

## 9. Tell it like this

**Step 1. Say the likely cause first (15 seconds).**
> "Most likely the file doesn't have the execute permission. New files are created without it by default, because the creation mode is 666 minus the umask, so you end up with 644."

**Step 2. Show how you would confirm it (10 seconds).**
> "I'd run `ls -l fo.sh` and expect `-rw-r--r--`, with no `x` for my user."

**Step 3. The fix (20 seconds).**
> "The fix is `chmod +x fo.sh`, or `chmod u+x` to give only the owner, and then run it as `./fo.sh`, because the current directory isn't in `PATH`. I'd also make sure the first line has a shebang like `#!/bin/bash`, so the kernel knows which interpreter to use. As an alternative, `bash fo.sh` runs it without needing the execute bit."

**Step 4. Show you can go deeper (25 seconds).**
> "If it still says permission denied with the execute bit set, I'd check that I can read the file, because a script needs both read and execute, then that every parent directory has execute permission for me. Then whether it's on a filesystem mounted `noexec`, like `/tmp` sometimes is, and last a security module like AppArmor, which would show in the kernel logs."

Total: about 70 seconds. This is a scenario question, so ordering matters: likely cause, confirmation, fix, then the next checks.

---

## 10. Self-test

<details>
<summary>1. What is the most likely cause?</summary>

The file lacks the execute permission. New files are created with mode 666 minus umask, so 644 or 664.
</details>

<details>
<summary>2. How do you fix it?</summary>

`chmod +x fo.sh` (or `chmod u+x`, or `chmod 755`) and run it with `./fo.sh`.
</details>

<details>
<summary>3. After the fix, <code>fo.sh</code> says "command not found". Why?</summary>

The current directory is not in `PATH`. Use `./fo.sh`.
</details>

<details>
<summary>4. How can you run the script without the execute bit?</summary>

`bash fo.sh`. Bash is the executable, and it only needs to read the script.
</details>

<details>
<summary>5. The file has <code>rwxr-xr-x</code> and still gives Permission denied. Name three causes.</summary>

Any three of: a parent directory without execute for you, a `noexec` mount, a security module (AppArmor or SELinux), the file not readable, an ACL or ownership issue.
</details>

<details>
<summary>6. What does <code>chmod 640 fo.sh</code> set?</summary>

`rw-r-----`: owner can read and write, group can read, others have nothing.
</details>

<details>
<summary>7. What does <code>/bin/bash^M: bad interpreter</code> mean?</summary>

The script has Windows (CRLF) line endings, so the interpreter name includes a carriage return. Convert it with `dos2unix`.
</details>

<details>
<summary>8. Why does the script need both r and x?</summary>

The kernel runs the interpreter named in the shebang, and the interpreter has to open and read the script.
</details>

---

## 11. One-paragraph summary

"Permission denied" on a script almost always means the file lacks the execute bit, because new files are created as 644 or 664. Check it with `ls -l`, fix it with `chmod +x fo.sh`, and run it with `./fo.sh`, since the current directory is not in `PATH`. A script needs both read and execute, and should start with a shebang. If the execute bit is set and it still fails, check directory traversal, `noexec` mounts and security modules like AppArmor. `bash fo.sh` is an alternative that needs only read.

**Next:** `interview-prep.md` and `cheatsheet.md`, then Lesson 3.5 and Phase 4.
