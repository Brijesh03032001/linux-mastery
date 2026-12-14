# Cheat Sheet: Environment Variables (Q5)

## The answer in one line

**Named string values a process inherits from its parent as a copy and passes to its children. Used for locating things, customising behaviour and configuring applications.**

![Inheritance](diagrams/inheritance.png)

## Rules

| Rule                      | Detail                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------ |
| Strings only              | `NAME=value`. Names by convention UPPER_CASE, case-sensitive                               |
| Handed over at birth      | `execve(path, argv, envp)`. Read with `getenv`. Initial copy in `/proc/<pid>/environ`      |
| **Down, never up**        | A child's changes never reach the parent. `source file` runs it in the current shell       |
| Only exported ones travel | Shell variable = this shell only. Environment variable = **exported**, children get a copy |

|                  | Shell variable     | Environment variable           |
| ---------------- | ------------------ | ------------------------------ |
| Create           | `NAME=value`       | `export NAME=value`            |
| List             | `set` (everything) | `env`, `printenv`, `export -p` |
| Seen by children | No                 | Yes (a copy)                   |

## Common variables

| Variable                                | Purpose                                         |
| --------------------------------------- | ----------------------------------------------- |
| `PATH`                                  | Where commands are searched                     |
| `HOME`, `USER`, `SHELL`                 | Home, user, **login** shell                     |
| `PWD`, `OLDPWD`                         | Current, previous directory                     |
| `LANG`, `LC_*`, `LC_ALL`                | Language, encoding, formats (`LC_ALL` wins)     |
| `TZ`                                    | Time zone                                       |
| `EDITOR`, `PAGER`, `TERM`               | Editor, pager, terminal type                    |
| `PS1`                                   | Prompt (usually a shell variable, not exported) |
| `LD_LIBRARY_PATH`                       | Extra shared library directories                |
| `HTTP_PROXY`, `HTTPS_PROXY`, `NO_PROXY` | Proxies                                         |
| `DEBIAN_FRONTEND=noninteractive`        | apt without prompts                             |
| `DATABASE_URL`, `API_KEY`               | App configuration                               |

## How to set it

| Scope                            | How                                                                |
| -------------------------------- | ------------------------------------------------------------------ |
| One command                      | `NAME=value command`                                               |
| This session                     | `export NAME=value`                                                |
| Remove                           | `unset NAME`                                                       |
| Every login (user)               | `~/.profile`, `~/.bashrc`                                          |
| Every login (all users)          | `/etc/environment`, `/etc/profile.d/*.sh`                          |
| systemd service                  | `Environment=`, `EnvironmentFile=`, then `daemon-reload` + restart |
| cron                             | In the crontab or the script                                       |
| Container                        | `docker run -e`, `--env-file`, `ENV` in Dockerfile, k8s `env:`     |
| Run with empty env               | `env -i command`                                                   |
| Apply an edited startup file now | `source ~/.bashrc`                                                 |

## Which file when

![Startup files](diagrams/startup-files.png)

| Shell                                       | Reads                                                                                  |
| ------------------------------------------- | -------------------------------------------------------------------------------------- |
| **Login** (SSH, console, `bash -l`, `su -`) | `/etc/profile`, then the **first** of `~/.bash_profile`, `~/.bash_login`, `~/.profile` |
| **Interactive non-login** (terminal window) | `/etc/bash.bashrc`, `~/.bashrc`                                                        |
| **Script, cron, service**                   | None of these                                                                          |
| At login, via PAM                           | `/etc/environment`: plain `NAME=value`, no shell syntax                                |

Ubuntu's `~/.profile` loads `~/.bashrc`.

## Gotchas

- `sudo` resets the environment (`sudo -E` to keep, if allowed).
- Cron: `PATH=/usr/bin:/bin`, no startup files.
- `export PATH="$HOME/bin:$PATH"` (keep the old value).
- No spaces around `=`.
- A new `~/.bash_profile` stops `~/.profile` being read at login.
- Test inheritance with single quotes: `bash -c 'echo "$X"'`.
- Not secret: `/proc/<pid>/environ` readable by the same user and root.
- Setuid programs: the loader ignores `LD_LIBRARY_PATH` and restricts `LD_PRELOAD`.
- `$SHELL` = login shell, not necessarily the running one.

## Four-beat narration

1. Define: named strings, inherited copy
2. Use cases: PATH, HOME, LANG, TZ, config
3. How set: command, session, permanent, services
4. Depth: inheritance, `source`

## Do not say

- ".bashrc is read for everything."
- "A script can set my shell's variable."
