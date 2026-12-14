# Lesson 3.2: Environment Variables

> **Interview question (Q5):** "What are environment variables? Can you list common use cases and explain how they get set?"
> **Priority:** High. **Reading time:** about 35 minutes.
> **Builds on:** Lesson 1.1 (the shell, fork and exec), Lesson 3.1 (processes).

## What you will be able to do after this lesson

- Define environment variables, and say how a process receives them.
- Explain inheritance: they travel from parent to child as a copy.
- Separate shell variables from environment variables (`export`).
- List ten common variables with their purpose.
- Explain every place a variable can be set, and which place wins in which situation.
- Explain why variables set in one place seem to "disappear" in another (login vs non-login, cron, sudo, systemd).

---

## 1. Start with a backpack

Programs need to know things about the world they run in: who the user is, where their home directory is, which language to print messages in, where to look for other programs. Asking every program to work this out on its own would be slow and inconsistent. Environment variables are Linux's answer.

Imagine a manager sending an employee to a client site. Before they leave, the manager hands over a backpack containing a few notes: "your name tag", "the office address", "which language to speak", "where to find the toolbox".

The employee does not call the manager for each question. The notes are already in the bag. The employee can also scribble extra notes in their own copy. If the employee later sends a junior colleague to do part of the job, they pass on a copy of their bag. But **changes the employee makes to their notes never get back to the manager's bag**.

- The **backpack** is the process's **environment**.
- The **notes** are **environment variables**, each a `NAME=value` pair.
- **Handing over a copy** is what happens when a process starts a child with `fork` and `exec` (Lesson 3.1).

That is nearly the full story. The rest is details about _what goes in the bag_ and _who packs it_.

Where the analogy breaks: a real manager hands over everything in the bag. A Linux process passes on only the variables it has marked for export (section 3), and it can even start a child with a completely different set.

---

## 2. What an environment variable is

> **Key idea** An environment variable is a named string value (`NAME=value`) stored in a process's environment, which the process inherits from its parent and passes on to its own children. Programs read them to learn about their surroundings, or to be configured without changing their code.

You can look at a few right now with `printenv`, which prints the values of the names you give it (yours will differ):

```bash
$ printenv HOME USER SHELL
/home/asha
asha
/bin/bash
```

Three rules:

- Both the name and the value are **strings**. A "number" such as `PORT=8080` is text that the program converts.
- By convention names are **UPPER_CASE**. They are case-sensitive: `Path` and `PATH` are different variables.
- The environment belongs to **one process**. Each process has its own copy.

### How the kernel passes it

When one program starts another, it uses the system call `execve(path, argv, envp)`. The third argument, `envp`, is the list of `NAME=value` strings to hand over. The kernel copies that list into the new program's memory, on its stack, next to its arguments. The C library then answers the program's questions with `getenv("NAME")`.

So the environment is not a global registry that every process shares. It is a list handed to each process at birth.

On a real Linux machine you can read the environment a process started with in `/proc/<pid>/environ`. The entries are separated by zero bytes rather than newlines, so translate them first:

```bash
$ tr '\0' '\n' < /proc/$$/environ | head -3
```

(`$$` is your shell's own PID. You can read this file only for your own processes, unless you are root.)

---

## 3. Inheritance: down, never up

![Environment variables travel from parent to child as a copy](diagrams/inheritance.png)

1. A shell has variables. Only those marked **exported** go into the environment passed to children.
2. When the shell starts a program (`fork`, then `exec`), the child receives a **copy** of that environment.
3. The child may change its own copy. The parent's copy is untouched.

**Worked example.** `bash -c '...'` starts a child Bash that runs the quoted command and exits. The square brackets make an empty value visible.

```bash
$ GREETING=hello
$ bash -c 'echo "[$GREETING]"'
[]
$ export GREETING
$ bash -c 'echo "[$GREETING]"'
[hello]
$ bash -c 'GREETING=bye; echo "[$GREETING]"'
[bye]
$ echo "[$GREETING]"
[hello]
```

Step by step:

1. `GREETING=hello` creates a **shell variable**. It lives only inside this shell.
2. The child prints `[]`: it never received `GREETING`, because it was not exported.
3. `export GREETING` marks the variable for export. Nothing visible happens.
4. Now the child prints `[hello]`: it received a copy.
5. The third child changes its copy to `bye` and prints it.
6. Back in the parent, `GREETING` is still `hello`. The child's change died with the child.

> **Common mistake** Writing `bash -c "echo $GREETING"` with **double** quotes to test inheritance. The parent shell expands `$GREETING` inside double quotes _before_ the child starts, so the child receives the text `echo hello` and the test proves nothing. Single quotes pass `$GREETING` through unexpanded, so the child has to look it up itself.

This is also why a script cannot change the directory or variables of the shell that launched it: the script runs as a child. To affect the current shell, you **source** the file (`source env.sh`, or the short form `. env.sh`). Sourcing runs the commands inside the current shell instead of in a child.

> **Try it** In the [playground](/playground), type the six lines of the worked example and check that you get the same output. Then run `printf 'export APP=1\ncd /tmp\n' > env.sh`, then `bash env.sh; echo "[$APP]"; pwd` (nothing changed), and finally `source env.sh; echo "[$APP]"; pwd` (both changed). The [environment and export lab](/labs/environment-export) takes this further.

### Shell variable versus environment variable

|            | Shell variable                                           | Environment variable                                 |
| ---------- | -------------------------------------------------------- | ---------------------------------------------------- |
| Visible to | The current shell only                                   | The shell and every child it starts                  |
| Created by | `NAME=value`                                             | `export NAME=value`, or `export NAME` after the fact |
| Listed by  | `set` (lists every variable, both kinds, plus functions) | `env`, `printenv` or `export -p` (exported only)     |

On a real Linux machine, `declare -p GREETING` tells you which kind you have: it prints `declare -x` for an exported variable and `declare --` for a shell-only one.

### Three ways to set a variable, by scope

| Syntax                    | Scope                                                    |
| ------------------------- | -------------------------------------------------------- |
| `LANG=C ls`               | Only for that one command. The shell itself is unchanged |
| `export EDITOR=vim`       | This shell and its children, until the shell exits       |
| Written in a startup file | Every future shell (section 5)                           |

For example, on a real Linux machine `TZ=Asia/Tokyo date` prints the time in Tokyo, and a plain `date` straight afterwards prints your usual time zone again.

> **Common mistake** Putting spaces around `=`. `export NAME = value` does not set anything: Bash complains that `=` is not a valid identifier. Write `NAME=value` with no spaces.

---

## 4. Common variables and what they are for

| Variable                                | Purpose                                                                                                   |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `PATH`                                  | Colon-separated directories searched for commands ([Lesson 3.3](../03-path-and-command-lookup/lesson.md)) |
| `HOME`                                  | The user's home directory. `~` expands to it                                                              |
| `USER`, `LOGNAME`                       | Current user name                                                                                         |
| `SHELL`                                 | The user's login shell from `/etc/passwd` (not necessarily the shell running now)                         |
| `PWD`, `OLDPWD`                         | Current and previous directory                                                                            |
| `LANG`, `LC_ALL`, `LC_*`                | Language, character encoding, date and number formats. `LC_ALL` overrides the others                      |
| `TZ`                                    | Time zone                                                                                                 |
| `EDITOR`, `VISUAL`                      | Default text editor for programs such as `git commit`                                                     |
| `PAGER`                                 | Program used to page long output (`less`)                                                                 |
| `TERM`                                  | Terminal type, so programs know which escape codes work                                                   |
| `PS1`                                   | The shell prompt string. Usually a **shell** variable, set in `~/.bashrc` and not exported                |
| `LD_LIBRARY_PATH`                       | Extra directories for the dynamic linker (Lesson 5.1)                                                     |
| `HTTP_PROXY`, `HTTPS_PROXY`, `NO_PROXY` | Proxy settings for network tools                                                                          |
| `DEBIAN_FRONTEND=noninteractive`        | Tells `apt` and `dpkg` not to ask questions                                                               |
| `JAVA_HOME`, `GOPATH`, `PYTHONPATH`     | Locations for language tooling                                                                            |
| `DATABASE_URL`, `API_KEY`               | Application configuration in modern deployments                                                           |

**Use cases in one list:**

1. **Locate things:** `PATH`, `HOME`, `JAVA_HOME`.
2. **Customise behaviour:** `LANG`, `TZ`, `EDITOR`, `PAGER`, `PS1`.
3. **Configure software without code changes:** `DATABASE_URL`, `LOG_LEVEL`. This is the "twelve-factor app" style, and it is how containers are configured (`docker run -e`, Kubernetes `env:`). The same program runs in testing and in production; only its environment differs.
4. **Control tools in automation:** `DEBIAN_FRONTEND=noninteractive` in scripts and Dockerfiles.
5. **Debug and override:** `LD_LIBRARY_PATH`, `LD_PRELOAD`, `PYTHONPATH`.

---

## 5. Where variables get set (the practical map)

Every process gets its environment from whoever started it. So "where is this variable set?" really means "which programs ran before mine, and what did each of them add?". The answer depends on how your program was started.

```mermaid title="Where a process gets its environment"
flowchart LR
  L["You log in: SSH or console"] --> P["PAM reads /etc/environment"]
  P --> LS["Login shell reads /etc/profile and ~/.profile"]
  LS --> B["~/.bashrc, sourced by ~/.profile on Ubuntu"]
  B --> SH["Your shell, plus anything you export"]
  SH -- "fork + exec: a copy" --> C["Programs you start"]
  CR["cron daemon"] -- "small fixed set" --> J["cron job"]
  SD["systemd"] -- "Environment= lines" --> SV["service"]
```

The top row is your interactive login. The bottom two rows never pass through your shell startup files at all, which is the source of many surprises (section 5.2).

### 5.1 Interactive shell startup files

Bash reads different files depending on how it was started. This is the single most common source of confusion. Two terms first:

- A **login shell** is the first shell of a login session: started by logging in over SSH or on a console, or explicitly with `bash -l` or `su -`.
- An **interactive** shell is one you type commands into. Most graphical terminal windows start interactive shells that are **not** login shells.

![Which startup files Bash reads](diagrams/startup-files.png)

| File                                  | Read when                                            | Typical content                |
| ------------------------------------- | ---------------------------------------------------- | ------------------------------ |
| `/etc/profile`, `/etc/profile.d/*.sh` | Login shells, for all users                          | System-wide settings           |
| `~/.profile` (or `~/.bash_profile`)   | Login shells, per user                               | `export PATH=...`              |
| `/etc/bash.bashrc` and `~/.bashrc`    | Interactive non-login shells (every terminal window) | Aliases, prompt, extra exports |
| `/etc/environment`                    | At login, by PAM (the login system), for all users   | Plain `NAME=value` lines       |

Notes:

- For a login shell, Bash reads only the **first** of `~/.bash_profile`, `~/.bash_login` and `~/.profile` that exists.
- On Ubuntu the default `~/.profile` loads `~/.bashrc` when the shell is Bash, so both routes end up with the same settings.
- `/etc/environment` is **not a shell script**. It takes plain `NAME=value` lines: no `export`, no `$VAR` expansion, no commands.
- Editing a startup file changes **future** shells. To apply it to the shell you are in, run `source ~/.bashrc` (or open a new terminal).

> **Common mistake** Creating a `~/.bash_profile` on Ubuntu, for example to add one line. From then on, login shells read it _instead of_ `~/.profile`, so everything in `~/.profile` (including the line that loads `~/.bashrc`) silently stops applying at login. Put your additions in `~/.profile` instead.

### 5.2 Non-interactive contexts: where your variable is _not_

| Context                  | What it gets                                                                                                                                                                                                                       |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A script**             | The environment inherited from whoever started it. It does not read `~/.bashrc`                                                                                                                                                    |
| **cron job**             | A very small environment: `SHELL=/bin/sh`, `HOME`, `LOGNAME`, and `PATH=/usr/bin:/bin`. On Ubuntu, cron also loads `/etc/environment` through PAM, but that does not change `PATH`. Set what you need in the crontab or the script |
| **systemd service**      | Its own clean environment. Use `Environment=NAME=value` or `EnvironmentFile=/path` in the unit file                                                                                                                                |
| **`sudo command`**       | A sanitised environment. Sudo resets it (`env_reset`) and passes only an allowed list. `sudo -E` asks to keep it, if the policy permits                                                                                            |
| **SSH to a remote host** | The remote login environment. Local variables are sent only if allowed by `SendEnv` (client) and `AcceptEnv` (server); Ubuntu's defaults pass the locale variables such as `LANG`                                                  |
| **Docker container**     | Only what the image sets (`ENV` in the Dockerfile) and what `-e` or `--env-file` adds                                                                                                                                              |

> **Key idea** The rule that explains most "it works in my terminal but not in cron or systemd" problems: those programs never ran your shell startup files, so they never got your variables.

### 5.3 Reading and changing

| Command                                   | Does                                                   |
| ----------------------------------------- | ------------------------------------------------------ |
| [`env`](/commands/env), `printenv`        | List the environment. `printenv NAME` prints one value |
| [`echo`](/commands/echo) `"$NAME"`        | Print a value (always quote it)                        |
| [`export`](/commands/export) `NAME=value` | Set and export                                         |
| `unset NAME`                              | Remove the variable from this shell                    |
| `env -i command`                          | Run a command with an empty environment                |
| `env NAME=value command`                  | Run a command with one added variable                  |

---

## 6. Security and good practice

- **Environment variables are not secret.** The same user and root can read `/proc/<pid>/environ`. Child processes inherit them. Crash reports and debug logs often print the environment.
- **Do not pass long-lived secrets through the environment** if a better mechanism exists: a file with strict permissions, systemd `LoadCredential=`, a secrets manager, or a mounted secret in containers.
- **Be careful with `PATH` and `LD_*`.** A writable directory early in `PATH`, or a malicious `LD_PRELOAD`, can substitute someone else's code for the real program or library. For this reason the dynamic loader ignores `LD_LIBRARY_PATH`, and strictly limits `LD_PRELOAD`, for setuid programs, and `sudo` sanitises the environment.
- **Always preserve the old value** when extending `PATH`: `export PATH="$HOME/bin:$PATH"`, not `export PATH="$HOME/bin"`.

---

## 7. Common misconceptions

| What people say                                          | What is true                                                                                                                     |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| "A script can change my current directory or variables." | A script is a child process. Use `source` to affect the current shell.                                                           |
| "Setting a variable in one terminal sets it everywhere." | It affects only that shell and its children.                                                                                     |
| "`.bashrc` is read by everything."                       | Only by interactive non-login Bash shells (and, on Ubuntu, by login shells through `.profile`). Not by cron, systemd or scripts. |
| "`/etc/environment` is a shell script."                  | It is a plain `NAME=value` file read by PAM.                                                                                     |
| "Environment variables are a safe place for secrets."    | They are readable by the same user, root, and children.                                                                          |
| "`$SHELL` is the shell I am running."                    | It is your _login_ shell, which may differ from the current shell.                                                               |
| "A variable in a child changes the parent's."            | Never. Changes flow downward only.                                                                                               |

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

A named string value in a process's environment, inherited from its parent as a copy and passed on to its children.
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

One command: `NAME=value command`. One session: `export NAME=value`. Every login: `~/.profile` (or `~/.bashrc`) for your user, or `/etc/environment` or `/etc/profile.d/` for all users.
</details>

<details>
<summary>5. My variable works in the terminal but not in a cron job. Why?</summary>

Cron does not run your shell startup files, and it starts jobs with a minimal environment (`PATH=/usr/bin:/bin`). Set the variable in the crontab or in the script itself.
</details>

<details>
<summary>6. How does a systemd service get environment variables?</summary>

Through `Environment=` or `EnvironmentFile=` in the unit file. It does not read shell startup files.
</details>

<details>
<summary>7\. What is wrong with <code>export PATH="$HOME/bin"</code>?</summary>

It replaces `PATH` and loses the system directories, so commands such as `ls` are no longer found. Use `export PATH="$HOME/bin:$PATH"`.
</details>

<details>
<summary>8. Are environment variables safe for secrets?</summary>

Not particularly. They are visible through `/proc/<pid>/environ` to the same user and root, are inherited by children, and often leak into logs.
</details>

<details>
<summary>9\. You run <code>export DEBUG=1</code> in one terminal window. Does a program you start from a second window see it?</summary>

No. Each window runs its own shell process. The variable exists only in the first shell and the children it starts after the export. The second shell never received it.
</details>

<details>
<summary>10\. <code>GREETING</code> is not exported, yet <code>bash -c "echo $GREETING"</code> prints <code>hello</code>. Does that prove the child inherited it?</summary>

No. Inside double quotes the parent shell expands `$GREETING` before it starts the child, so the child receives the finished text `echo hello`. With single quotes, `bash -c 'echo "$GREETING"'`, the child must look the variable up itself, and prints an empty line.
</details>

<details>
<summary>11\. You added a directory to <code>PATH</code> in <code>~/.bashrc</code>. In your terminal the tool runs, but a systemd service that calls it fails with "not found". Why, and what do you change?</summary>

The service never ran `~/.bashrc`: systemd gives it its own environment. Use the tool's full path in the unit, or set `Environment=PATH=...` there, then run `systemctl daemon-reload` and restart the service.
</details>

---

## 10. One-paragraph summary

Environment variables are `NAME=value` strings that a process receives from its parent at `exec` time and passes on to its children as a copy, so changes flow down and never up. Only exported variables are passed on; plain shell variables stay in the shell. Commonly used ones include `PATH`, `HOME`, `LANG`, `TZ`, `EDITOR` and `LD_LIBRARY_PATH`, and they are also the standard way to configure applications and containers. You set them with `export` or a command prefix for the current shell, in `~/.profile`, `~/.bashrc` or `/etc/environment` for persistence, and with `Environment=` in systemd units. Non-interactive programs like cron jobs and services do not read shell startup files.

**Next:** `interview-prep.md` and `cheatsheet.md`, then [Lesson 3.3 (PATH)](../03-path-and-command-lookup/lesson.md).
