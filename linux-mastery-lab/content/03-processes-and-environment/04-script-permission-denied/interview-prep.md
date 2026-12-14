# Interview Prep: "Permission denied" on a Script (Q7)

## The question, word for word

> "Suppose you create a file called fo.sh containing a shell script. When you try to execute it, you get 'Permission denied.' What is wrong, and how would you fix it?"

**Type:** scenario, in two parts: _what is wrong_ and _how to fix_. Lead with the likely cause, then the confirmation, then the fix, then the deeper checks.

**What the interviewer is listening for:** "execute permission", `chmod +x`, why `./` matters, the shebang, and whether you know what to check if that is not enough.

---

## The 30-second answer

> "Most likely the file doesn't have the execute permission. New files are created without it: programs ask for mode 666, and the umask only switches bits off. I'd confirm with `ls -l`, and fix it with `chmod +x fo.sh`, then run it as `./fo.sh`, since the current directory isn't in `PATH`. I'd also make sure it starts with a shebang like `#!/bin/bash`. Alternatively, `bash fo.sh` runs it without the execute bit."

---

## The narrated answer (about 70 seconds)

| Beat                | Say                                                                                                                                                                                                                                                                                                                                                                           | Delivery                                                |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| **1. Likely cause** | "Most likely the file doesn't have the execute permission. New files are created without it by default: programs ask for mode 666, and the umask switches some bits off, so with the usual umask of 022 you end up with 644."                                                                                                                                                 | Confident and direct. You are answering at once.        |
| **2. Confirm**      | "I'd run `ls -l fo.sh` and expect `-rw-r--r--`, with no `x` for my user."                                                                                                                                                                                                                                                                                                     | One quick sentence. Shows method.                       |
| **3. Fix**          | "The fix is `chmod +x fo.sh`, or `chmod u+x` to give only the owner, and then run it as `./fo.sh`, because the current directory isn't in `PATH`. I'd also make sure the first line has a shebang like `#!/bin/bash`. As an alternative, `bash fo.sh` runs it without needing the execute bit."                                                                               | Say `./` clearly. It is a detail interviewers remember. |
| **4. Go deeper**    | "If it still says permission denied with the execute bit set, I'd check that I can read the file, because a script needs both read and execute, then that every parent directory has execute permission for me. Then whether it's on a filesystem mounted `noexec`, like `/tmp` sometimes is, and last a security module like AppArmor, which would show in the kernel logs." | Four checks, in order. Slow down.                       |

### If the interviewer interrupts

- **After beat 1 with "how would you check?":** "`ls -l fo.sh`." Then continue with the fix.
- **After beat 3 with "what if it's still denied?":** that is beat 4.
- **If they ask "why not `chmod 777`?":** "It also gives write to everyone. Execute is all that's needed."

---

## Follow-up questions and answers

**Q. What do the permission bits mean?**
Three classes (owner, group, others) each with read (4), write (2) and execute (1). `rwxr-xr-x` is 755. The kernel applies only the first matching class: owner if you own the file, else group if you are a member, else others.

**Q. Why does a new file not get the execute bit?**
Programs create files with mode 666. The umask (commonly 022 or 002) removes bits, giving 644 or 664. Execute is never granted automatically.

**Q. What is the difference between `chmod +x` and `chmod 755`?**
`+x` adds execute for owner, group and others (subject to umask) and leaves other bits unchanged. `755` sets the whole mode explicitly to `rwxr-xr-x`.

**Q. What does `./` do?**
Gives an explicit path, so the shell runs that file and does not search `PATH`. The current directory is not in `PATH`, for safety.

**Q. What is a shebang?**
The first line of a script, `#!/path/to/interpreter`. The kernel reads it when executing the file and starts that interpreter with the script as its argument.

**Q. What is the difference between `./fo.sh` and `bash fo.sh`?**
`./fo.sh` needs the execute bit and uses the shebang to pick the interpreter. `bash fo.sh` runs Bash directly with the file as input. It needs only read permission and works on `noexec` mounts.

**Q. A script has `x` but no `r`. Does it run?**
No. The interpreter must read the script. (Binaries need only `x`.)

**Q. What is a `noexec` mount?**
A mount option that forbids executing files from that filesystem. It is common on `/tmp`, `/dev/shm` and removable media, to make it harder to run dropped payloads. `findmnt -T file` shows the mount options.

**Q. What does `x` mean on a directory?**
Permission to traverse it, that is, to access things inside by name. Without `x` on a parent directory you cannot reach anything beneath it.

**Q. What is the difference between "Permission denied" and "command not found"?**
"Permission denied" means the kernel refused to run the file. "Command not found" means the shell found no such command on `PATH`.

**Q. What does `bad interpreter: No such file or directory` with `^M` mean?**
The script has Windows line endings, so the shebang names `/bin/bash` followed by a carriage return. Fix with `dos2unix`.

**Q. Why use `sudo ./fo.sh`? Is that a fix?**
No. If the file has no `x` bit at all, even root cannot execute it, so `sudo ./fo.sh` fails too. If `x` is set only for the owner and you are not the owner, it runs, but as root, with all the risk, and you still cannot run the file yourself.

**Q. Can you make a script run as another user with setuid?**
Not on Linux. The setuid bit is ignored for scripts. Use `sudo` with a policy, or a small compiled wrapper.

**Q. How do you find which directory is blocking access?**
`namei -l /full/path/fo.sh` lists the permissions of every path component.

---

## Traps to avoid

| Trap                | Say this instead                                                                                                     |
| ------------------- | -------------------------------------------------------------------------------------------------------------------- |
| "Use `sudo`."       | "Add the execute bit. `sudo` would hide the problem and run it as root, and with no `x` bit at all it fails anyway." |
| "`chmod 777`."      | "`chmod +x`, or `755`. Write for everyone is unnecessary."                                                           |
| Forgetting `./`     | "...and run it as `./fo.sh`."                                                                                        |
| Stopping at `chmod` | Offer the deeper checks to show you can troubleshoot                                                                 |

## If you blank out

> "It's most likely missing the execute permission. I'd check with `ls -l`, add it with `chmod +x`, and run it with `./fo.sh`."

## Delivery notes

- Keep the order: likely cause, confirm, fix, then deeper checks. Interviewers like a candidate who solves the common case first.
- Do not list every cause at once. Offer the next layer only if the first fix does not work.
