# Lesson 3.3: PATH and Command Lookup

> **Syllabus topic (supports Q5, Q6, Q7).** Absolute and relative paths. `/`, `~`, `.`, `..`. `pwd`, `cd`, `ls`, `ls -ltr`, `ls -la`, `ls -ld`. Builtins versus external programs. How `PATH` searches directories in order. Why `./script.sh` can work when `script.sh` does not. Preserving the existing `PATH` when exporting. `PATH` versus `LD_LIBRARY_PATH` and the dynamic loader.
> **Priority:** Medium. **Reading time:** 25 minutes.

## What you will be able to do after this lesson

- Distinguish absolute and relative paths, and `.`, `..`, `~`, `/`.
- Explain exactly how the shell turns a typed word into a running program.
- Explain why `./script.sh` works and `script.sh` does not.
- Use `type`, `command -v` and `which` to find out what a name will run.
- Edit `PATH` safely, and distinguish `PATH` from `LD_LIBRARY_PATH`.
- Read `ls -l` output.

---

## 1. Start with a postal address and a phone book

Two questions come up every time you use a terminal: "where is this file?" and "which program does this name run?". Paths answer the first. `PATH` answers the second.

An **absolute path** is a **full postal address**: it starts from the country (`/`) and works down, so it points to the same place whoever reads it. A **relative path** is "**next door**" or "**two streets back**": it makes sense only from where you are standing, the **current working directory**.

`PATH` is a **phone book of places to look**. When you say "call the plumber", the shell does not know the address. It looks through its list of directories in order, until it finds a program with that name.

The phone-book picture breaks in two useful places. The shell stops at the **first** match, even if a better one is listed later. And it never looks in the directory you are standing in unless that directory is in the list.

---

## 2. Paths

All files on Linux hang from one tree whose top is the **root directory**, written `/`. Every process also has a **current working directory**: the place in the tree that relative paths start from. For your shell, that is the directory you are "in".

| Symbol          | Meaning                                                                                                |
| --------------- | ------------------------------------------------------------------------------------------------------ |
| `/`             | The root of the filesystem (and the separator between names). A path starting with `/` is **absolute** |
| `~`             | Your **home** directory (the shell expands it). `~user` is another user's home                         |
| `.`             | The **current directory**                                                                              |
| `..`            | The **parent** directory, one level up                                                                 |
| `-` (with `cd`) | The previous directory                                                                                 |

- **Absolute:** `/etc/ssh/sshd_config`. **Relative:** `ssh/sshd_config` (from `/etc`), `../etc` (from `/home`).
- [`pwd`](/commands/pwd) prints the current directory. [`cd`](/commands/cd) `dir` changes it. `cd` alone goes home.
- The working directory belongs to the **process** (the shell). That is why `cd` must be a **builtin**, a command built into the shell itself: a separate `cd` program would run as a child and could change only its own directory (Lesson 3.2).
- The directory `/` and the user `root` are different things, and `/root` is that user's home directory.

A short walk on a real machine (your home directory will differ):

```bash
$ cd /etc
$ pwd
/etc
$ cd ssh
$ pwd
/etc/ssh
$ cd ..
$ pwd
/etc
$ cd ~
$ pwd
/home/asha
$ cd -
/etc
```

`cd ssh` is relative: it worked only because you were in `/etc`. `cd -` jumps back to the previous directory and prints where it landed.

> **Try it** In the [playground](/playground), repeat the walk above. Then run `cd /usr/share` and `cd ../bin`, and predict the output of `pwd` before you run it.

### Reading `ls`

| Command              | Shows                                                                                                  |
| -------------------- | ------------------------------------------------------------------------------------------------------ |
| [`ls`](/commands/ls) | Names                                                                                                  |
| `ls -l`              | Long listing: type and permissions, link count, owner, group, size, modification time, name            |
| `ls -la`             | Same, including hidden files (names starting with `.`)                                                 |
| `ls -ltr`            | Long, sorted by **time**, **reversed**: oldest first, newest last (handy at the bottom of a long list) |
| `ls -ld dir`         | Information about the **directory itself**, not its contents                                           |
| `ls -lh`             | Human-readable sizes (K, M, G)                                                                         |

One line of `ls -l`, field by field (the details differ per file):

```text
-rw-r--r-- 1 asha asha 220 Mar  3 10:15 notes.txt
```

| Field                | Here           | Meaning                                                                                                                                                  |
| -------------------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Type and permissions | `-rw-r--r--`   | `-` regular file (`d` directory, `l` symlink), then read/write/execute for owner, group, others ([Lesson 3.4](../04-script-permission-denied/lesson.md)) |
| Link count           | `1`            | Number of names (hard links) for this file                                                                                                               |
| Owner, group         | `asha asha`    | Who owns it, and its group                                                                                                                               |
| Size                 | `220`          | Bytes                                                                                                                                                    |
| Time                 | `Mar  3 10:15` | Last modification                                                                                                                                        |
| Name                 | `notes.txt`    | The file name                                                                                                                                            |

---

## 3. How the shell finds a command

When you press Enter, the shell splits the line into words. The first word is the **command name**, and the shell must decide what it means. It could be one of four things:

- An **alias**: a short nickname for a longer command line, such as `ll` for `ls -alF`.
- A **function**: a small named piece of shell code, defined in the shell or a startup file.
- A **builtin**: a command built into the shell itself (`cd`, `echo`, `export`, `exit`, `type`). No new process is started.
- An **external program**: a file on disk, such as `/usr/bin/ls`, started as a new process with `fork` and `exec` (Lesson 3.1).

![Command resolution](diagrams/command-resolution.png)

Bash checks them in a fixed order:

1. **Does the name contain a slash** (`./fo.sh`, `/usr/bin/ls`)? Then there is no search: the shell runs that exact file.
2. **Alias?** Aliases are expanded first, as the line is read.
3. **Function?**
4. **Builtin?**
5. **Hash table?** Bash remembers where it found each external program before, so it can skip the search next time.
6. **`PATH` search.** `PATH` is a colon-separated list of directories, searched **left to right**. The **first executable match wins**, and Bash adds it to the hash table.
7. **Nothing found:** `bash: foo: command not found`, with exit status 127.

A few names exist as both a builtin and a file (`echo`, `printf`, `kill`). The builtin wins, because step 4 comes before step 6.

This is Ubuntu's default `PATH` (yours may be longer or in a different order):

```bash
$ echo $PATH
/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/usr/games:/usr/local/games:/snap/bin
```

So when you type `ls`, Bash walks the list until it finds an executable file named `ls`:

```mermaid title="Searching PATH for ls"
flowchart LR
  A["You type: ls"] --> D1["/usr/local/sbin/ls? no"]
  D1 --> D2["/usr/local/bin/ls? no"]
  D2 --> D3["/usr/sbin/ls? no"]
  D3 --> D4["/usr/bin/ls? yes"]
  D4 --> R["Run /usr/bin/ls and remember it"]
```

The order is deliberate: `/usr/local/bin` comes before `/usr/bin`, so a program you install locally overrides the one that came with the system.

> **Key idea** A name **without** a slash is looked up (alias, function, builtin, hash, `PATH`). A name **with** a slash is never looked up: it is a path to one specific file.

### Why `./script.sh` works but `script.sh` does not

The current directory (`.`) is **deliberately not in `PATH`**. If it were, someone could leave a program named `ls` in a shared directory such as `/tmp`, and the next person to type `ls` there would run **their** program. So `script.sh` is searched for only in the `PATH` directories, it is not found there, and the shell prints `command not found`. Writing `./script.sh` puts a slash in the name, so the shell skips the search and uses that file directly.

```mermaid title="fo.sh versus ./fo.sh"
flowchart TD
  A["You type a name"] --> B{"Contains a slash?"}
  B -- "no: fo.sh" --> C["Search each PATH directory"]
  C --> D["Not found: the current directory is not in PATH"]
  D --> E["bash: fo.sh: command not found"]
  B -- "yes: ./fo.sh" --> F["Use that exact file, no search"]
  F --> G["The kernel checks permissions and runs it"]
```

> **Note** On Ubuntu, an interactive shell may show a friendlier message for an unknown name, sometimes suggesting a package that provides it. That comes from Ubuntu's command-not-found helper. Scripts and minimal systems print Bash's plain `command not found`. Either way, the meaning is the same.

### Finding out what a name means

| Command                          | Shows                                                                                       |
| -------------------------------- | ------------------------------------------------------------------------------------------- |
| [`type`](/commands/type) `foo`   | How the shell will interpret it: alias, function, builtin, or file path                     |
| `type -a foo`                    | **All** matches, in the order the shell checks them                                         |
| `command -v foo`                 | The single thing that would run                                                             |
| [`which`](/commands/which) `foo` | The first file named `foo` in `PATH`. It knows nothing about aliases, functions or builtins |
| `hash`, `hash -r`                | Show / clear the remembered locations                                                       |

On Ubuntu this looks like:

```bash
$ type cd
cd is a shell builtin
$ type ls
ls is aliased to `ls --color=auto'
$ type -a echo
echo is a shell builtin
echo is /usr/bin/echo
echo is /bin/echo
$ which echo
/usr/bin/echo
```

The `ls` alias comes from Ubuntu's default `~/.bashrc`. The file `echo` appears twice because on Ubuntu `/bin` is a link to `/usr/bin`, and both directories are in `PATH`.

> **Common mistake** Trusting `which` to tell you what runs. `which echo` answers `/usr/bin/echo`, but Bash actually runs its builtin `echo`. Use `type` (or `type -a`) when you need the truth.

**When the hash table bites.** If you move a program to another directory, Bash may keep trying the remembered old location and fail with an error that names the old path. `hash -r` empties the table, so the next lookup searches `PATH` again. A new shell starts with an empty table too.

> **Try it** In the [playground](/playground), run `type cd`, `type ls`, `type -a echo` and `which echo`, and explain each answer. Then run `cat /etc/hostname`, `type cat` and `hash` to watch Bash remember where it found `cat`.

---

## 4. Setting and changing PATH

| Goal                                  | Command                                                                                                                          |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Add a directory, keeping the old list | `export PATH="$HOME/bin:$PATH"` (front: wins over system programs) or `export PATH="$PATH:$HOME/bin"` (end: system programs win) |
| Make it permanent                     | Put the line in `~/.profile` or `~/.bashrc` ([Lesson 3.2](../02-environment-variables/lesson.md))                                |

**Worked example: your own command.** Make a directory for your tools, put a small script in it, and make the name work from anywhere:

```bash
$ mkdir -p ~/bin
$ printf '#!/bin/bash\necho tool ran\n' > ~/bin/tool
$ chmod +x ~/bin/tool
$ tool
bash: tool: command not found
$ export PATH="$HOME/bin:$PATH"
$ tool
tool ran
```

1. The script exists and is executable, but `~/bin` is not in `PATH` yet, so `tool` is not found.
2. After `export`, the search reaches `~/bin` first and finds it.
3. The `export` lasts only for this shell. On Ubuntu you do not even need to make it permanent: the default `~/.profile` adds `~/bin` (and `~/.local/bin`) to `PATH` at login, if the directory exists.

> **Common mistake** `export PATH="$HOME/bin"` **replaces** the whole list, and suddenly `ls` gives `command not found`. Always include `$PATH`. If you have already done it, the damage is limited to that one shell: open a new terminal, or restore the default with `export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin`.

Order matters for security too:

- A directory that other users can write to, placed early in `PATH`, lets them shadow system commands with their own programs.
- An **empty** entry in `PATH` (two colons in a row, or a colon at the very start or end) means "the current directory". `export PATH="$PATH:"` therefore puts `.` back into the search, by accident.
- `sudo` ignores your `PATH` and uses its own **`secure_path`** from the sudoers file. So a command found in your `PATH` may be "not found" under `sudo`: give the full path, such as `sudo /home/asha/bin/tool`.

> **Try it** Repeat the worked example in the [playground](/playground). Then break it on purpose with `export PATH="$HOME/bin"`, try `ls`, and repair it. The [PATH and ~/bin lab](/labs/path-and-bin) walks through the same steps with checks.

---

## 5. PATH versus LD_LIBRARY_PATH

The two names look alike, and both hold a list of directories to search. But they are used by different programs, at different moments, to find different things.

|                 | `PATH`                                                         | `LD_LIBRARY_PATH`                                                                                              |
| --------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Used by         | The **shell** (and other programs that start commands by name) | The **dynamic loader** (`ld.so`)                                                                               |
| Finds           | **Executable programs** you run                                | **Shared libraries** (`.so` files) a program needs                                                             |
| When            | When you type a command                                        | When a program starts                                                                                          |
| Failure message | `command not found`                                            | `error while loading shared libraries: libfoo.so.1: cannot open shared object file: No such file or directory` |

Different mechanisms, same idea: a search list. (Lesson 5.1 covers the loader.)

---

## 6. Tell it like this (about 45 seconds)

> "An absolute path starts at `/`, a relative path is interpreted from the current directory, with `.` for here, `..` for the parent and `~` for home. When I type a command name, the shell checks for an alias, function or builtin, and otherwise searches the directories in `PATH` from left to right, and the first match wins. If the name contains a slash, like `./script.sh`, it skips the search and uses that path. The current directory isn't in `PATH` for security, which is why `script.sh` fails but `./script.sh` works. When I change `PATH` I keep the existing value, `export PATH="$HOME/bin:$PATH"`. And `LD_LIBRARY_PATH` is a different thing: it's used by the dynamic loader to find shared libraries."

---

## 7. Self-test

<details>
<summary>1. Absolute vs relative path?</summary>

An absolute path starts at `/` and means the same file from anywhere. A relative path is resolved from the current working directory, so its meaning depends on where you are.
</details>

<details>
<summary>2\. Why does <code>./fo.sh</code> work but <code>fo.sh</code> does not?</summary>

A name with a slash is used as a path, with no search. A bare name is searched for only in the `PATH` directories, and the current directory is deliberately not one of them.
</details>

<details>
<summary>3\. What does <code>type</code> tell you?</summary>

How the shell will interpret a name: alias, function, builtin, or the file it found (and whether that location is hashed). `type -a` lists every match in order.
</details>

<details>
<summary>4\. What is wrong with <code>export PATH=/opt/tool/bin</code>?</summary>

It discards the previous `PATH`, so system commands are no longer found. Use `export PATH="/opt/tool/bin:$PATH"`.
</details>

<details>
<summary>5\. <code>PATH</code> vs <code>LD_LIBRARY_PATH</code>?</summary>

`PATH` is searched by the shell for programs to run. `LD_LIBRARY_PATH` is searched by the dynamic loader for shared libraries when a program starts.
</details>

<details>
<summary>6\. What does <code>ls -ltr</code> do?</summary>

A long listing sorted by modification time, reversed, so the oldest file comes first and the newest is last.
</details>

<details>
<summary>7\. Why must <code>cd</code> be a builtin, while <code>ls</code> can be a separate program?</summary>

The working directory is a property of each process. A separate `cd` program would run as a child, change its own directory, and exit, leaving the shell where it was. `ls` only reads and prints, so it can run as a child.
</details>

<details>
<summary>8\. You installed a new version of <code>tool</code> in <code>/usr/local/bin</code>, but typing <code>tool</code> still runs the old <code>/usr/bin/tool</code>. Give two possible reasons.</summary>

Bash may have hashed the old location (fix: `hash -r`, or open a new shell). Or something earlier in the lookup order matches first, such as an alias or a function named `tool`, or a `PATH` in which `/usr/bin` comes before `/usr/local/bin`. `type -a tool` shows which.
</details>

<details>
<summary>9\. A colleague puts <code>.</code> at the front of <code>PATH</code> "to save typing <code>./</code>". What can go wrong?</summary>

Every command name is now looked up in the current directory first. In a directory where someone else can write, such as `/tmp`, a planted file named `ls` or `sudo` would run instead of the real program, with the colleague's privileges.
</details>

## 8. Summary

Absolute paths start at `/`, while relative paths depend on the current directory. A bare command name is resolved in order: alias, function, builtin, the hash table, then a left-to-right `PATH` search where the first match wins. A name with a slash bypasses the search, which is why `./script.sh` works when `script.sh` does not. Use `type` to see what a name really runs, and always extend `PATH` without discarding the old value. `LD_LIBRARY_PATH` belongs to the dynamic loader and finds shared libraries, not programs.
