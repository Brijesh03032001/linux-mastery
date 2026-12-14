# Interview Prep: Environment Variables (Q5)

## The question, word for word

> "What are environment variables? Can you list common use cases and explain how they get set?"

**Type:** "What is X?" with two asks: **use cases** and **how they get set**. Three parts, so structure the answer as define, use cases, setting.

**What the interviewer is listening for:** inheritance (parent to child copy), real examples (`PATH`, `HOME`, `LANG`), and knowing more than one way to set them, including the difference between interactive and non-interactive contexts.

---

## The 30-second answer

> "Environment variables are named string values that every process carries, like `PATH` or `HOME`. A process inherits them from its parent as a copy, and passes them on to its children. They're used to tell programs where things are, like `PATH` for commands, or how to behave, like `LANG` or `TZ`, and to configure applications without changing code. You set them with `export NAME=value` for the current shell, put them in `~/.profile` or `~/.bashrc` to make them permanent, use `/etc/environment` system-wide, or `Environment=` in a systemd unit."

---

## The narrated answer (about 90 seconds)

| Beat             | Say                                                                                                                                                                                                                                                                                                                                                                    | Delivery                                                       |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| **1. Define**    | "Environment variables are named string values, like `PATH=/usr/bin`, that every process carries in its environment. A process gets them from its parent when it's created, and passes a copy on to its own children."                                                                                                                                                 | Even pace. Stress "copy".                                      |
| **2. Use cases** | "Common ones are `PATH`, which is where the shell looks for commands, `HOME`, `LANG` for language and encoding, `TZ` for the time zone, `EDITOR`, and `LD_LIBRARY_PATH` for shared libraries. They're also how you configure applications and containers without changing code, for example `DATABASE_URL` or a proxy setting."                                        | Name four or five, not all.                                    |
| **3. How set**   | "In the current shell I use `export NAME=value`, and for a single command I can prefix it, like `LANG=C ls`. To make it permanent for my user I put it in `~/.profile` or `~/.bashrc`, and system-wide in `/etc/environment` or `/etc/profile.d`. Services and cron don't read those. For a systemd service I'd use `Environment=` or `EnvironmentFile=` in the unit." | Three scopes: command, session, permanent. Then the exception. |
| **4. The depth** | "One important detail is that it's inheritance, not sharing. A child gets a copy, so a script can't change the environment of the shell that launched it, unless you `source` it."                                                                                                                                                                                     | The line that separates you from a memoriser.                  |

---

## Follow-up questions and answers

**Q. What is the difference between a shell variable and an environment variable?**
A shell variable exists only inside the current shell. An environment variable has been **exported**, so it is included in the environment that children receive. `set` lists all variables of both kinds, `env` lists only the environment variables.

**Q. How does a process get its environment technically?**
Through the third argument of `execve`, an array of `NAME=value` strings placed at the top of the new process's stack. The C library reads it with `getenv`. `/proc/<pid>/environ` shows a process's initial environment.

**Q. Why can't a script change my shell's variables?**
A script runs as a child process with a copy of the environment. Changes in the child never flow back to the parent. `source script.sh` runs the commands in the current shell instead.

**Q. What is the difference between `~/.bashrc` and `~/.profile`?**
`~/.profile` is read by login shells. `~/.bashrc` is read by interactive non-login Bash shells, such as a new terminal window. On Ubuntu the default `~/.profile` loads `~/.bashrc`, so both apply.

**Q. What is `/etc/environment`?**
A system-wide file of plain `NAME=value` lines, read by PAM at login. It is not a shell script, so no `export` and no `$VAR` expansion.

**Q. Why does my variable work in the terminal but not in cron?**
Cron does not run your shell startup files, and it starts jobs with a minimal environment (`PATH` is only `/usr/bin:/bin`). Set the variable in the crontab or in the script.

**Q. How do you give a variable to a systemd service?**
`Environment=NAME=value` or `EnvironmentFile=/etc/default/myservice` in the unit file, then `systemctl daemon-reload` and restart the service.

**Q. Does `sudo` keep my environment?**
No. By default sudo resets the environment and keeps only an allowed list. `sudo -E` preserves it if the policy allows it, and `sudo VAR=value command` sets a variable for that command if the policy permits.

**Q. Are environment variables a good place for secrets?**
Not ideal. The same user and root can read them from `/proc/<pid>/environ`, children inherit them, and they leak into logs and crash dumps. A file with strict permissions, systemd credentials or a secrets manager is better.

**Q. How would you add a directory to `PATH`?**
`export PATH="$HOME/bin:$PATH"`, placed in `~/.profile`. Always include the old value, or you lose the system directories.

**Q. What is `LD_LIBRARY_PATH`?**
An extra list of directories the dynamic linker searches for shared libraries. Useful for testing, but not recommended for permanent configuration. (Lesson 5.1.)

**Q. How are environment variables used with containers?**
`docker run -e NAME=value` or `--env-file`, `ENV` in a Dockerfile, and `env:` in a Kubernetes pod spec. It is the standard way to configure an application per environment.

**Q. How do you see the environment of a running process?**
`tr '\0' '\n' < /proc/<pid>/environ` (the entries are separated by zero bytes, so `tr` turns them into lines), or `ps eww <pid>`. You need to be the same user or root.

**Q. What does `env -i` do?**
Runs a command with an empty environment. Useful for testing how a program behaves without your usual settings.

---

## Traps to avoid

| Trap                               | Say this instead                                                         |
| ---------------------------------- | ------------------------------------------------------------------------ |
| Describing only `export`           | Give all three scopes: command, session, permanent                       |
| "`.bashrc` is read for everything" | "Only interactive non-login Bash shells. Not cron, scripts or services." |
| "A script sets my variable"        | "It sets it in its own copy. Use `source`."                              |
| Forgetting inheritance             | Always say "copy from parent to child"                                   |

## If you blank out

> "They're named string settings a process gets from its parent, like PATH and HOME. You set them with export, and make them permanent in your shell startup files."

## Delivery notes

- Hold your "three scopes" structure. It is easy to follow and shows order.
- Be careful with the word "global". Say "system-wide" or "for my user".
