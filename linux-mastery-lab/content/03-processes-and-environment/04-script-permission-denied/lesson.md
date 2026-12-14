# Lesson 3.4: "Permission denied" on a Script

> **Interview question (Q7):** "Suppose you create a file called fo.sh containing a shell script. When you try to execute it, you get 'Permission denied.' What is wrong, and how would you fix it?"
> **Priority:** High. **Reading time:** about 30 minutes.
> **Builds on:** Lesson 1.1 (the shell and `exec`), Lesson 3.3 (PATH).

## What you will be able to do after this lesson

- Give the most likely cause (no execute bit) and the one-line fix, and explain _why_ a new file lacks it.
- Read `ls -l` output and explain `rwx` for owner, group and others.
- Explain `chmod +x`, `chmod 755`, and `bash fo.sh`, and when each applies.
- List the less obvious causes (noexec mount, missing read, directory permissions, security modules) in a sensible diagnostic order.
- Tell "Permission denied" apart from "command not found" and "bad interpreter".

---

## 1. Start with a door that needs a badge

Think of a file as a room in a building. Three different things can stop you:

1. **The badge for this room.** The file itself has permission bits saying who may read it, write it, or run it.
2. **The corridor.** To reach the room you must pass through every directory above it, and each directory has its own badge rule (execute bit means "may pass through").
3. **The building policy.** The disk the file lives on may have a rule such as "no running programs from this area" (a `noexec` mount), and a security module may have rules of its own.

"Permission denied" is the building telling you one of those three said no. The skill in this question is checking them in the right order. The first one, the room's own badge, is the cause nearly every time.

The analogy breaks in one place: a badge either opens a door or it does not. A file's permissions are three separate switches (read, write, execute), and a script needs **two** of them, as section 4 shows.

---

## 2. The most likely answer

A newly created file **does not have the execute permission**.

Two terms first. A file's **mode** is its set of permission bits: read, write and execute, for the owner, the group and everyone else. The **umask** is a setting of each process that lists bits to switch **off** whenever it creates a file.

When a program such as an editor or the shell creates a file, it asks for mode `666`: read and write for everyone, and no execute. The kernel then switches off the bits named in the umask:

| umask                                  | Bits switched off          | New file            |
| -------------------------------------- | -------------------------- | ------------------- |
| `022` (a common default)               | write for group and others | `644`, `-rw-r--r--` |
| `002` (usual for Ubuntu user accounts) | write for others           | `664`, `-rw-rw-r--` |

Nothing ever grants execute unless you ask for it. This is a safety feature: a downloaded text file should not become runnable by accident.

> **Note** People say "666 minus the umask", and with the usual umasks the arithmetic works. Strictly, the umask switches bits off; it does not subtract. With umask `033`, a new file is `644` (the umask turns off write and execute for group and others, and execute was already off), not `633`.

So when you type `./fo.sh`, the kernel looks at the file's mode, finds no `x` bit for you, and the `execve` system call fails with the error code `EACCES`. The shell prints:

```text
bash: ./fo.sh: Permission denied
```

### Reading `ls -l`

```text
-rw-r--r--  1 asha asha  38 Dec 11 10:02 fo.sh
```

| Part  | Meaning                                                  |
| ----- | -------------------------------------------------------- |
| `-`   | File type (`-` regular file, `d` directory, `l` symlink) |
| `rw-` | **Owner** (the user `asha`): read, write, no execute     |
| `r--` | **Group** (`asha`): read only                            |
| `r--` | **Others**: read only                                    |

There is no `x` anywhere, so nobody can execute it.

> **Important** The kernel checks only **one** class for you, in this order: if you are the owner, the owner bits; otherwise, if you are in the file's group, the group bits; otherwise the others bits. It never falls through to a more generous class. A file with mode `---rwxrwx` that you own cannot be run by you, even though everyone else can run it.

Root is a partial exception. Root may read and write any file whatever its bits, but may execute a file only if **at least one** execute bit is set. So with mode `644`, even `sudo ./fo.sh` fails.

---

## 3. The fix

```bash
$ chmod +x fo.sh
$ ./fo.sh
```

### What `chmod` can do

[`chmod`](/commands/chmod) ("change mode") sets the permission bits.

| Command           | Result                                                                      | Notes              |
| ----------------- | --------------------------------------------------------------------------- | ------------------ |
| `chmod +x fo.sh`  | Adds `x` for owner, group and others (except any bits your umask blocks)    | Quick              |
| `chmod u+x fo.sh` | Adds `x` for the owner only                                                 | Tightest           |
| `chmod 755 fo.sh` | `rwxr-xr-x`: owner may do everything, group and others may read and execute | Common for scripts |
| `chmod 700 fo.sh` | `rwx------`: owner only                                                     | Private scripts    |

Numeric form: read = 4, write = 2, execute = 1, added up per class. So `7` = 4+2+1 = `rwx`, `5` = 4+1 = `r-x`, `4` = `r--`, `0` = `---`.

**Worked example.** The whole story from a new file to a running script:

```bash
$ printf '#!/bin/bash\necho hello\n' > fo.sh
$ ls -l fo.sh
-rw-r--r-- 1 asha asha 23 Dec 11 10:02 fo.sh
$ ./fo.sh
bash: ./fo.sh: Permission denied
$ chmod u+x fo.sh
$ ls -l fo.sh
-rwxr--r-- 1 asha asha 23 Dec 11 10:02 fo.sh
$ ./fo.sh
hello
```

The `printf` line writes a two-line script. `ls -l` shows no `x`, so the first run is refused. After `chmod u+x`, the fourth character changes from `-` to `x` and the script runs. (With umask `002` you would see `-rw-rw-r--` at first. The date and owner will differ.)

> **Try it** Type the worked example in the [playground](/playground). Then try `fo.sh` without the `./` and read the error. The [make fo.sh run lab](/labs/make-fo-sh-run) checks each step.

### Why `./`?

After the fix, typing only `fo.sh` gives:

```text
bash: fo.sh: command not found
```

That is a different error. The shell looks for commands in the directories listed in `PATH`, and the current directory is deliberately **not** there. Writing `./fo.sh` gives an explicit path, which skips the `PATH` search ([Lesson 3.3](../03-path-and-command-lookup/lesson.md)).

### The alternative that needs no `x`

```bash
$ bash fo.sh
hello
```

Here you are not executing `fo.sh`. You are executing `bash` (which has an `x` bit) and asking it to _read_ `fo.sh`. Only **read** permission is needed. This works even on a `noexec` filesystem, which makes it a handy workaround. But Bash then treats the shebang line as an ordinary comment, so the script runs under Bash whatever its first line says.

---

## 4. The shebang line

The first line of a script should say which program interprets it:

```bash
#!/bin/bash
echo hello
```

This is the **shebang** (from "hash" `#` and "bang" `!`). When the kernel is asked to execute a file that starts with `#!`, it reads that first line, starts the named interpreter, and passes it the script's path. So `./fo.sh` becomes, in effect, `/bin/bash ./fo.sh`.

```mermaid title="What happens when you run ./fo.sh"
flowchart TD
  A["You type ./fo.sh"] --> B["Bash: a slash, so no PATH search"]
  B --> C["Bash calls execve on ./fo.sh"]
  C --> D{"Kernel: may you execute it?"}
  D -- "no x, noexec, or a blocked directory" --> E["EACCES: Permission denied"]
  D -- "yes" --> F["Kernel reads the shebang: /bin/bash"]
  F --> G["Kernel starts /bin/bash ./fo.sh"]
  G --> H{"Can bash read the file?"}
  H -- "no r bit" --> E2["Permission denied, from bash"]
  H -- "yes" --> I["The script runs"]
```

**Without a shebang**, `execve` fails with a different error ("this is not a program I can load"). Bash notices and falls back to running the file as a Bash script itself. That works from Bash, but it is fragile: started from another program, the same file behaves differently. `sh` (dash on Ubuntu) runs it under dash's rules, and a program that calls `execve` directly, such as a service manager, gets an `Exec format error`.

**Execute alone is not enough for a script.** The interpreter must _open and read_ the script, so a script needs **both `r` and `x`**. A compiled binary needs only `x`, because the kernel loads it directly. A script with mode `--x------` fails with "Permission denied", this time reported by the interpreter when it tries to read the file.

---

## 5. If it still says "Permission denied" with `x` set

Check in this order. The diagram follows the same order.

![Diagnosing Permission denied on a script](diagrams/diagnosis-tree.png)

| #   | Check                                                       | How                                                  | Fix                                                                                   |
| --- | ----------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------- |
| 1   | Execute bit for **your** class                              | `ls -l fo.sh`                                        | `chmod +x fo.sh`                                                                      |
| 2   | Read bit (scripts need `r` and `x`)                         | `ls -l fo.sh`                                        | `chmod u+r fo.sh`                                                                     |
| 3   | **Every parent directory** has `x` for you                  | [`namei`](/commands/namei) `-l /full/path/fo.sh`     | `chmod +x` on the directory (or join its group)                                       |
| 4   | **`noexec` mount**                                          | [`findmnt`](/commands/findmnt) `-T fo.sh` or `mount` | Run `bash fo.sh`, copy it to a filesystem that allows execution, or an admin remounts |
| 5   | **Security module** (AppArmor on Ubuntu, SELinux elsewhere) | `dmesg`, `journalctl -k`, audit log                  | Adjust the profile or policy                                                          |
| 6   | **ACLs** or an unexpected owner                             | [`getfacl`](/commands/getfacl) `fo.sh`, `ls -l`      | Correct the ACL or owner                                                              |

`namei -l` prints every step of a path with its permissions, so a blocking directory stands out. Run it with `sudo` so that it can show every line, even past a directory you cannot enter yourself. Here the script is fine, but `team` gives nothing to others, and you are not in the `devs` group:

```bash
$ sudo namei -l /srv/team/fo.sh
f: /srv/team/fo.sh
drwxr-xr-x root root /
drwxr-xr-x root root srv
drwxr-x--- root devs team
-rwxr-xr-x root root fo.sh
```

Notes on the less obvious ones:

- **Directory permissions.** For a directory, `x` means "may pass through to reach something inside". A directory with no `x` for you blocks access to everything beneath it, even files that are themselves executable.
- **`noexec` mounts.** An administrator may mount `/tmp`, `/dev/shm`, removable drives or user partitions with the `noexec` option. The kernel then refuses to execute anything there, whatever the mode bits say. This has a classic security purpose: attackers often drop their programs into `/tmp`. In `findmnt -T` output, look for `noexec` in the OPTIONS column.
- **Setuid on scripts.** Linux ignores the setuid bit on scripts, so `chmod u+s fo.sh` will not make it run as another user.

> **Try it** The [four scripts lab](/labs/incident-script-permission-denied) gives you four scripts that fail for four different reasons from this table. In the [playground](/playground), `namei -l ~/fo.sh` and `findmnt -T ~/fo.sh` show checks 3 and 4 for your own file.

---

## 6. Telling errors apart

The error text is a diagnostic. Read it word by word.

| What Bash prints                                                         | What it means                                                                                             | Typical cause                                                                                                                        |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `bash: ./fo.sh: Permission denied`                                       | The kernel refused, with `EACCES`                                                                         | No `x`, no `r`, a directory without `x`, `noexec`, a security module                                                                 |
| `bash: fo.sh: command not found`                                         | The name was not found by the lookup (aliases, builtins, `PATH`)                                          | Forgot `./`, or the file is somewhere else                                                                                           |
| `bash: ./fo.sh: No such file or directory`                               | There is no file at that path                                                                             | A typo, or the wrong directory                                                                                                       |
| `bash: ./fo.sh: /bin/bsh: bad interpreter: No such file or directory`    | The file exists, but the program named in the shebang does not                                            | A typo in the shebang, or the interpreter is not installed                                                                           |
| `bash: ./fo.sh: /bin/bash^M: bad interpreter: No such file or directory` | Windows line endings (CRLF): the interpreter's name ends with an invisible carriage return, shown as `^M` | The file was edited on Windows. Fix with `sed -i 's/\r$//' fo.sh`, or `dos2unix fo.sh` (install it with `sudo apt install dos2unix`) |
| `bash: ./prog: cannot execute binary file: Exec format error`            | The file is not executable code for this machine                                                          | A binary built for another CPU architecture                                                                                          |

`file fo.sh` confirms the CRLF case: its description ends with "with CRLF line terminators".

---

## 7. A related fact: permission to _run_ is not permission to _delete_

Read, write and execute on a **file** control what you can do with its contents. Deleting or renaming a file is controlled by the **directory** that holds it: you need write plus execute on that directory. This is covered in [Lesson 4.3](../../04-files-permissions-storage/03-users-groups-permissions-acls/lesson.md).

---

## 8. Common misconceptions

| What people say                                      | What is true                                                                                                                                                                                  |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "Permission denied means I need `sudo`."             | Usually it means a missing `x`. With no `x` bit at all, even root cannot execute the file, so `sudo ./fo.sh` fails too. When it does work, it hides the real fix and runs the script as root. |
| "`chmod 777` fixes everything."                      | It grants write to everyone, which is a security risk. `chmod +x` or `755` is enough.                                                                                                         |
| "If I am in the same directory I can type the name." | The current directory is not in `PATH`. Use `./fo.sh`.                                                                                                                                        |
| "A script only needs `x`."                           | A script needs `r` and `x`, because the interpreter reads it.                                                                                                                                 |
| "Mode bits are the whole story."                     | Directory traversal, `noexec` mounts and security modules can also deny.                                                                                                                      |
| "`bash fo.sh` is the same as `./fo.sh`."             | It needs only read, ignores the shebang, and avoids `noexec` restrictions.                                                                                                                    |

---

## 9. Tell it like this

**Step 1. Say the likely cause first (15 seconds).**

> "Most likely the file doesn't have the execute permission. New files are created without it by default: programs ask for mode 666, and the umask switches some bits off, so with the usual umask of 022 you end up with 644."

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

The file lacks the execute permission. New files are created with mode 666 with the umask's bits switched off, so usually 644 or 664, never with `x`.
</details>

<details>
<summary>2. How do you fix it?</summary>

`chmod +x fo.sh` (or `chmod u+x`, or `chmod 755`) and run it with `./fo.sh`.
</details>

<details>
<summary>3\. After the fix, <code>fo.sh</code> says "command not found". Why?</summary>

The current directory is not in `PATH`, and a bare name is looked up only there. Use `./fo.sh`.
</details>

<details>
<summary>4. How can you run the script without the execute bit?</summary>

`bash fo.sh`. Bash is the program being executed, and it only needs to read the script.
</details>

<details>
<summary>5\. The file has <code>rwxr-xr-x</code> and still gives Permission denied. Name three causes.</summary>

Any three of: a parent directory without execute for you, a `noexec` mount, a security module (AppArmor or SELinux), or an ACL entry that denies you.
</details>

<details>
<summary>6\. What does <code>chmod 640 fo.sh</code> set?</summary>

`rw-r-----`: the owner can read and write, the group can read, others have nothing. Nobody can execute it.
</details>

<details>
<summary>7\. What does <code>/bin/bash^M: bad interpreter</code> mean?</summary>

The script has Windows (CRLF) line endings, so the interpreter name in the shebang ends with a carriage return, and no program has that name. Convert the file with `sed -i 's/\r$//' fo.sh` or `dos2unix`.
</details>

<details>
<summary>8. Why does the script need both r and x?</summary>

`x` lets the kernel start it. The kernel then runs the interpreter named in the shebang, and the interpreter has to open and read the script.
</details>

<details>
<summary>9\. <code>deploy.sh</code> is <code>-rwxr-----</code>, owned by ravi, group ops. You are neither ravi nor in ops. Can you run it? Can root?</summary>

You cannot: you fall into "others", which has no bits at all. Root can, because root may read any file and may execute a file that has at least one `x` bit set.
</details>

<details>
<summary>10. Your umask is 027. What mode does a new file get? A new directory?</summary>

Files start from 666 and directories from 777, then the umask switches off write for the group and everything for others. A new file is `640` (`rw-r-----`) and a new directory is `750` (`rwxr-x---`).
</details>

<details>
<summary>11\. <code>./fo.sh</code> works in your home directory, but a copy in <code>/tmp</code> gives Permission denied even after <code>chmod +x</code>. What do you check, and how can you still run it?</summary>

Check the mount options with `findmnt -T /tmp/fo.sh`: `/tmp` is probably mounted `noexec`. Run it with `bash /tmp/fo.sh`, or keep the script somewhere that allows execution, such as your home directory.
</details>

---

## 11. One-paragraph summary

"Permission denied" on a script almost always means the file lacks the execute bit, because new files are created from mode 666 with the umask's bits switched off, usually giving 644 or 664. Check it with `ls -l`, fix it with `chmod +x fo.sh`, and run it with `./fo.sh`, since the current directory is not in `PATH`. A script needs both read and execute, and should start with a shebang. If the execute bit is set and it still fails, check the parent directories, `noexec` mounts and security modules like AppArmor. `bash fo.sh` is an alternative that needs only read.

**Next:** `interview-prep.md` and `cheatsheet.md`, then [Lesson 3.5](../05-shell-scripting-basics/lesson.md) and Phase 4.
