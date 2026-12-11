# Lesson 3.3: PATH and Command Lookup

> **Syllabus topic (supports Q5, Q6, Q7).** Absolute and relative paths. `/`, `~`, `.`, `..`. `pwd`, `cd`, `ls`, `ls -ltr`, `ls -la`, `ls -ld`. Builtins versus external programs. How `PATH` searches directories in order. Why `./script.sh` can work when `script.sh` does not. Preserving the existing `PATH` when exporting. `PATH` versus `LD_LIBRARY_PATH` and the dynamic loader.
> **Priority:** Medium. **Reading time:** 20 minutes.

## What you will be able to do after this lesson

- Distinguish absolute and relative paths, and `.`, `..`, `~`, `/`.
- Explain exactly how the shell turns a typed word into a running program.
- Explain why `./script.sh` works and `script.sh` does not.
- Edit `PATH` safely, and distinguish `PATH` from `LD_LIBRARY_PATH`.
- Read `ls -l` output.

---

## 1. Start with a postal address and a phone book

An **absolute path** is a **full postal address**: it starts from the country (`/`) and works down, so it points to the same place whoever reads it. A **relative path** is "**next door**" or "**two streets back**": it makes sense only from where you are standing, the **current working directory**.

`PATH` is a **phone book of places to look**. When you say "call the plumber", the shell does not know the address. It looks through its list of directories in order, until it finds a program with that name.

---

## 2. Paths

| Symbol | Meaning |
|---|---|
| `/` | The root of the filesystem (and the separator). A path starting with `/` is **absolute** |
| `~` | Your **home** directory (the shell expands it). `~user` is another user's home |
| `.` | The **current directory** |
| `..` | The **parent** directory |
| `-` (with `cd`) | The previous directory |

- **Absolute:** `/etc/ssh/sshd_config`. **Relative:** `ssh/sshd_config` (from `/etc`), `../etc` (from `/home`).
- `pwd` prints the current directory. `cd dir` changes it. `cd` alone goes home. The working directory belongs to the **process** (the shell), which is why `cd` is a builtin.
- The directory `/` and the user `root` are different things, and `/root` is that user's home.

### Reading `ls`

| Command | Shows |
|---|---|
| `ls` | Names |
| `ls -l` | Long listing: type and permissions, link count, owner, group, size, modification time, name |
| `ls -la` | Same, including hidden files (names starting with `.`) |
| `ls -ltr` | Long, sorted by **time**, **reversed**: oldest first, newest last (handy at the bottom of a long list) |
| `ls -ld dir` | Information about the **directory itself**, not its contents |
| `ls -lh` | Human-readable sizes |

---

## 3. How the shell finds a command

![Command resolution](diagrams/command-resolution.png)

**Order for a bare name** (Bash): alias, function, builtin, then the **hash cache** and a **`PATH` search**.

- **Builtins** are part of the shell (`cd`, `echo`, `export`, `exit`, `type`). **External programs** are files (`/usr/bin/ls`). A few commands exist as both.
- **`PATH`** is a colon-separated list of directories, searched **left to right**. The **first executable match wins**.

```
$ echo $PATH
/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
```

- If the **name contains a slash**, **no search happens**. The shell uses that path as given.

### Why `./script.sh` works but `script.sh` does not

The current directory (`.`) is **deliberately not in `PATH`**. If it were, then running `ls` in a directory where someone had planted a malicious file named `ls` would run **their** program. So `script.sh` is searched only in `PATH` directories, and fails with `command not found`. Writing `./script.sh` contains a slash, so the shell uses it directly. (Tested: `fo.sh` gave `command not found`, while `./fo.sh` ran.)

### Finding out what a name means

| Command | Shows |
|---|---|
| `type foo` | How the shell interprets it: alias, function, builtin, or file path |
| `type -a foo` | **All** matches in order |
| `command -v foo` | The command that would run |
| `which foo` | The file found in `PATH` (an external program, may miss aliases and builtins) |
| `hash`, `hash -r` | Show / clear the remembered locations (useful after moving a program) |

---

## 4. Setting and changing PATH

| Goal | Command |
|---|---|
| Add a directory, keeping the old list | `export PATH="$HOME/bin:$PATH"` (front: wins) or `export PATH="$PATH:$HOME/bin"` (end: loses to system) |
| Make it permanent | Put the line in `~/.profile` or `~/.bashrc` (Lesson 3.2) |

**Common mistake:** `export PATH="$HOME/bin"` **replaces** the whole list, and suddenly `ls` is "not found". Always include `$PATH`. The order matters for security too: a writable directory early in `PATH` lets someone shadow system commands. `sudo` uses its own **`secure_path`**, so a command found in your `PATH` may not be found under `sudo`.

---

## 5. PATH versus LD_LIBRARY_PATH

| | `PATH` | `LD_LIBRARY_PATH` |
|---|---|---|
| Used by | The **shell** | The **dynamic loader** (`ld.so`) |
| Finds | **Executable programs** you run | **Shared libraries** (`.so`) a program needs |
| When | When you type a command | When a program starts |
| Failure message | `command not found` | `error while loading shared libraries: libfoo.so.1: cannot open shared object file` |

Different mechanisms, same idea (a search list). (Lesson 5.1.)

---

## 6. Tell it like this (about 45 seconds)

> "An absolute path starts at `/`, a relative path is interpreted from the current directory, with `.` for here, `..` for the parent and `~` for home. When I type a command name, the shell checks for an alias, function or builtin, and otherwise searches the directories in `PATH` from left to right, and the first match wins. If the name contains a slash, like `./script.sh`, it skips the search and uses that path. The current directory isn't in `PATH` for security, which is why `script.sh` fails but `./script.sh` works. When I change `PATH` I keep the existing value, `export PATH=\"$HOME/bin:$PATH\"`. And `LD_LIBRARY_PATH` is a different thing: it's used by the dynamic loader to find shared libraries."

---

## 7. Self-test

<details><summary>1. Absolute vs relative path?</summary>Absolute starts at `/` and is the same from anywhere. Relative is resolved from the current directory.</details>
<details><summary>2. Why <code>./fo.sh</code> works but <code>fo.sh</code> does not?</summary>A name with a slash is used as given. A bare name is searched only in `PATH`, which does not include the current directory.</details>
<details><summary>3. What does <code>type</code> tell you?</summary>How the shell interprets a name: alias, function, builtin or file.</details>
<details><summary>4. What is wrong with <code>export PATH=/opt/tool/bin</code>?</summary>It discards the previous `PATH`. Use `export PATH=/opt/tool/bin:$PATH`.</details>
<details><summary>5. <code>PATH</code> vs <code>LD_LIBRARY_PATH</code>?</summary>`PATH` is searched by the shell for programs. `LD_LIBRARY_PATH` is searched by the dynamic loader for shared libraries.</details>
<details><summary>6. What does <code>ls -ltr</code> do?</summary>Long listing sorted by modification time, reversed, so the newest is last.</details>

## 8. Summary

Absolute paths start at `/`. Relative paths depend on the current directory. A bare command name is resolved by alias, function, builtin, hash, then a left-to-right `PATH` search, and a name with a slash bypasses the search, which is why `./script.sh` works. Always extend `PATH` without discarding the old value. `LD_LIBRARY_PATH` belongs to the dynamic loader and finds shared libraries, not programs.
