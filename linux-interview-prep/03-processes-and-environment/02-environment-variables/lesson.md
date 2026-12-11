# Lesson 3.2: Environment Variables

> **Interview question (Q5):** "What are environment variables? Can you list common use cases and explain how they get set?"
> **Priority:** High. **Reading time:** about 30 minutes.
> **Builds on:** Lesson 1.1 (the shell, fork and exec).

## What you will be able to do after this lesson

- Define environment variables, and say how a process receives them.
- Explain inheritance: they travel from parent to child as a copy.
- Separate shell variables from environment variables (`export`).
- List ten common variables with their purpose.
- Explain every place a variable can be set, and which place wins in which situation.
- Explain why variables set in one place seem to "disappear" in another (login vs non-login, cron, sudo, systemd).

---

## 1. Start with a backpack

Imagine a manager sending an employee to a client site. Before they leave, the manager hands over a backpack containing a few notes: "your name tag", "the office address", "which language to speak", "where to find the toolbox".

The employee does not call the manager for each question. The notes are already in the bag. The employee can also scribble extra notes in their own copy. If the employee later sends a junior colleague to do part of the job, they pass on a copy of their bag. But **changes the employee makes to their notes never get back to the manager's bag**.

- The **backpack** is the process's **environment**.
- The **notes** are **environment variables**, each a `NAME=value` pair.
- **Handing over a copy** is what `fork` and `exec` do when a process starts a child.

That is nearly the full story. The rest is details about *what goes in the bag* and *who packs it*.

---

## 2. What an environment variable is

> An environment variable is a named string value (`NAME=value`) stored in a process's environment, which the process inherits from its parent and passes on to its own children. Programs read them to learn about their surroundings or to be configured without changing code.

Key points:
- Both name and value are **strings**. A "number" is just text that the program converts.
- By convention names are **UPPER_CASE**, and are case-sensitive.
- The environment belongs to **one process**. Each process has its own copy.

### How the kernel passes it

When a program is started, the system call is `execve(path, argv, envp)`. The third argument, `envp`, is the array of `NAME=value` strings. The kernel places it at the top of the new process's memory (its stack). The C library exposes it through `getenv("NAME")`. You can see a running process's initial environment in `/proc/<pid>/environ`.

So the environment is not a global registry. It is an array handed to each process at birth.

---

## 3. Inheritance: down, never up

![Environment variables travel from parent to child as a copy](diagrams/inheritance.png)

1. A shell has variables. Only those marked **exported** go into the environment passed to children.
2. When the shell starts a program (`fork`, then `exec`), the child receives a **copy** of that environment.
3. The child may change its own copy. The parent's copy is untouched.

**Worked example.**

```
$ GREETING=hello          # shell variable only (not exported)
$ bash -c 'echo $GREETING'
                          # prints an empty line: the child never received it
$ export GREETING         # now it is exported
$ bash -c 'echo $GREETING'
hello                     # the child got a copy
$ bash -c 'GREETING=bye; echo $GREETING'
bye                       # the child changed its own copy
$ echo $GREETING
hello                     # the parent is unchanged
```

This is also why a script cannot change the directory or variables of the shell that launched it: it is a child. To affect the current shell, you **source** the file (`source env.sh` or `. env.sh`), which runs the commands inside the current shell instead of in a child.

### Shell variable versus environment variable

| | Shell variable | Environment variable |
|---|---|---|
| Visible to | The current shell only | The shell and every child it starts |
| Created by | `NAME=value` | `export NAME=value`, or `export NAME` after the fact |
| Listed by | `set` | `env` or `printenv` |

### Three ways to set a variable, by scope

| Syntax | Scope |
|---|---|
| `LANG=C ls` | Only for that one command |
| `export EDITOR=vim` | This shell and its children, until it exits |
| Written in a startup file | Every future shell (section 5) |

---

## 4. Common variables and what they are for

| Variable | Purpose |
|---|---|
| `PATH` | Colon-separated directories searched for commands (Lesson 3.3) |
| `HOME` | The user's home directory. `~` expands to it |
| `USER`, `LOGNAME` | Current user name |
| `SHELL` | The user's login shell (not necessarily the one now running) |
| `PWD`, `OLDPWD` | Current and previous directory |
| `LANG`, `LC_ALL`, `LC_*` | Language, character encoding, date and number formats |
| `TZ` | Time zone |
| `EDITOR`, `VISUAL` | Default text editor for programs such as `git commit` |
| `PAGER` | Program used to page long output (`less`) |
| `TERM` | Terminal type, so programs know which escape codes work |
| `PS1` | The shell prompt string |
| `LD_LIBRARY_PATH` | Extra directories for the dynamic linker (Lesson 5.1) |
| `HTTP_PROXY`, `HTTPS_PROXY`, `NO_PROXY` | Proxy settings for network tools |
| `DEBIAN_FRONTEND=noninteractive` | Tells `apt` and `dpkg` not to ask questions |
| `JAVA_HOME`, `GOPATH`, `PYTHONPATH` | Locations for language tooling |
| `DATABASE_URL`, `API_KEY` | Application configuration in modern deployments |

**Use cases in one list:**
1. **Locate things:** `PATH`, `HOME`, `JAVA_HOME`.
2. **Customise behaviour:** `LANG`, `TZ`, `EDITOR`, `PAGER`, `PS1`.
3. **Configure software without code changes:** `DATABASE_URL`, `LOG_LEVEL`. This is the "twelve-factor app" style, and how containers are configured (`docker run -e`, Kubernetes `env:`).
4. **Control tools in automation:** `DEBIAN_FRONTEND=noninteractive` in scripts and Dockerfiles.
5. **Debug and override:** `LD_LIBRARY_PATH`, `LD_PRELOAD`, `PYTHONPATH`.

---

## 5. Where variables get set (the practical map)

### 5.1 Interactive shell startup files

Bash reads different files depending on how it started. This is the single most common source of confusion.

![Which startup files Bash reads](diagrams/startup-files.png)

| File | Read when | Typical content |
|---|---|---|
| `/etc/profile`, `/etc/profile.d/*.sh` | Login shells, for all users | System-wide settings |
| `~/.profile` (or `~/.bash_profile`) | Login shells, per user | `export PATH=...` |
| `/etc/bash.bashrc` and `~/.bashrc` | Interactive non-login shells (every terminal window) | Aliases, prompt, extra exports |
| `/etc/environment` | At login, by PAM (the login system), for all users | Plain `NAME=value` lines |

Notes:
- A **login shell** is one started by logging in (SSH, a console login, `bash -l`, `su -`). Many graphical terminal windows start non-login interactive shells.
- On Ubuntu the default `~/.profile` loads `~/.bashrc` for Bash, so both routes end up with the same settings.
- `/etc/environment` is **not a shell script**. It takes simple `NAME=value` lines with no `export`, no `$VAR` expansion, no commands.

### 5.2 Non-interactive contexts: where your variable is *not*

| Context | What it gets |
|---|---|
| **A script** | The environment inherited from whoever started it. It does not read `~/.bashrc` |
| **cron job** | A very small environment, with a minimal `PATH`. Set variables in the crontab or the script |
| **systemd service** | Its own clean environment. Use `Environment=NAME=value` or `EnvironmentFile=/path` in the unit file |
| **`sudo command`** | A sanitised environment. Sudo resets it (`env_reset`) and passes only an allowed list. `sudo -E` asks to keep it, if the policy permits |
| **SSH to a remote host** | The remote login environment. Local variables are not sent unless allowed by `SendEnv` and `AcceptEnv` |
| **Docker container** | Only what the image sets (`ENV` in the Dockerfile) and what `-e` or `--env-file` adds |

**The rule that explains most "it works in my terminal but not in cron or systemd" problems:** those programs never ran your shell startup files, so they never got your variables.

### 5.3 Reading and changing

| Command | Does |
|---|---|
| `env`, `printenv` | List the environment. `printenv NAME` prints one value |
| `echo "$NAME"` | Print a value (always quote it) |
| `export NAME=value` | Set and export |
| `unset NAME` | Remove |
| `env -i command` | Run a command with an empty environment |
| `env NAME=value command` | Run a command with one added variable |

---

## 6. Security and good practice

- **Environment variables are not secret.** The owner and root can read `/proc/<pid>/environ`. Child processes inherit them. Crash dumps and debug logs often print the environment.
- **Do not pass long-lived secrets through the environment** if a better mechanism exists: files with strict permissions, systemd `LoadCredential=`, a secrets manager, or a mounted secret in containers.
- **Be careful with `PATH` and `LD_*`.** A writable directory early in `PATH`, or a malicious `LD_PRELOAD`, can substitute code. For this reason setuid programs ignore `LD_*` variables, and `sudo` sanitises the environment.
- **Always preserve the old value** when extending `PATH`: `export PATH="$HOME/bin:$PATH"`, not `export PATH="$HOME/bin"`.

---

## 7. Common misconceptions

| What people say | What is true |
|---|---|
| "A script can change my current directory or variables." | A script is a child process. Use `source` to affect the current shell. |
| "Setting a variable in one terminal sets it everywhere." | It affects only that shell and its children. |
| "`.bashrc` is read by everything." | Only by interactive non-login Bash shells (and by `.profile` on Ubuntu for login shells). Not by cron, systemd or scripts. |
| "`/etc/environment` is a shell script." | It is a plain `NAME=value` file read by PAM. |
| "Environment variables are a safe place for secrets." | They are readable by the same user, root, and children. |
| "`$SHELL` is the shell I am running." | It is your *login* shell, which may differ from the current shell. |
| "A variable in a child changes the parent's." | Never. Changes flow downward only. |

---

## 8. Tell it like this

**Step 1. Define it (15 seconds).**
> "Environment variables are named string values, like `PATH=/usr/bin`, that every process carries in its environment. A process gets them from its parent when it's created, and passes a copy on to its own children."

**Step 2. Give use cases (25 seconds).**
> "Common ones are `PATH`, which is where the shell looks for commands, `HOME`, `LANG` for language and encoding, `TZ` for the time zone, `EDITOR`, and `LD_LIBRARY_PATH` for shared libraries. They're also how you configure applications and containers without changing code, for example `DATABASE_URL` or a proxy setting."

**Step 3. How they're set (35 seconds).**
> "In the current shell I use `export NAME=value`, and for a single command I can prefix it, like `LANG=C ls`. To make it permanent for my user I put it in `~/.profile` or `~/.bashrc`, and system-wide in `/etc/environment` or `/etc/profile.d`. Services and cron don't read those. For a systemd service I'd use `Environment=` or `EnvironmentFile=` in the unit."

**Step 4. The insight that shows depth (15 seconds).**
> "One important detail is that it's inheritance, not sharing. A child gets a copy, so a script can't change the environment of the shell that launched it, unless you `source` it."

Total: about 90 seconds.

---

## 9. Self-test

<details>
<summary>1. What is an environment variable?</summary>

A named string value in a process's environment, inherited from its parent as a copy and passed on to children.
</details>

<details>
<summary>2. What is the difference between a shell variable and an environment variable?</summary>

A shell variable exists only in the current shell. An environment variable has been exported, so every child process receives a copy.
</details>

<details>
<summary>3. Why can't a script change the variables or directory of my shell?</summary>

It runs as a child process with a copy of the environment, and changes in a child never propagate to the parent. Use `source` to run it in the current shell.
</details>

<details>
<summary>4. Where would you set a variable for one command? For one session? For every future login?</summary>

One command: `NAME=value command`. One session: `export NAME=value`. Every login: `~/.profile` (or `~/.bashrc`), or `/etc/environment` for all users.
</details>

<details>
<summary>5. My variable works in the terminal but not in a cron job. Why?</summary>

Cron does not run my shell startup files and has a minimal environment. Set the variable in the crontab or in the script itself.
</details>

<details>
<summary>6. How does a systemd service get environment variables?</summary>

Through `Environment=` or `EnvironmentFile=` in the unit file. It does not read shell startup files.
</details>

<details>
<summary>7. What is wrong with <code>export PATH="$HOME/bin"</code>?</summary>

It replaces `PATH` and loses the system directories. Use `export PATH="$HOME/bin:$PATH"`.
</details>

<details>
<summary>8. Are environment variables safe for secrets?</summary>

Not particularly. They are visible through `/proc/<pid>/environ` to the same user and root, and are inherited by children and often leaked into logs.
</details>

---

## 10. One-paragraph summary

Environment variables are `NAME=value` strings that a process receives from its parent at `exec` time and passes on to its children as a copy, so changes flow down and never up. Commonly used ones include `PATH`, `HOME`, `LANG`, `TZ`, `EDITOR` and `LD_LIBRARY_PATH`, and they are also the standard way to configure applications and containers. You set them with `export` or a command prefix for the current shell, in `~/.profile`, `~/.bashrc` or `/etc/environment` for persistence, and with `Environment=` in systemd units. Non-interactive programs like cron jobs and services do not read shell startup files.

**Next:** `interview-prep.md` and `cheatsheet.md`, then Lesson 3.3 (PATH).
