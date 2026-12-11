# Cheat Sheet: Environment Variables (Q5)

## The answer in one line
**Named string values a process inherits from its parent as a copy and passes to its children. Used for locating things, customising behaviour and configuring applications.**

![Inheritance](diagrams/inheritance.png)

## Rules
- Strings only. Names by convention UPPER_CASE, case-sensitive.
- Passed through `execve(path, argv, envp)`. Read with `getenv`. Visible in `/proc/<pid>/environ`.
- **Down, never up.** Child changes do not reach the parent. Use `source` to affect the current shell.
- Shell variable = this shell only. Environment variable = **exported**, children get a copy.

## Common variables

| Variable | Purpose |
|---|---|
| `PATH` | Where commands are searched |
| `HOME`, `USER`, `SHELL` | Home, user, login shell |
| `PWD`, `OLDPWD` | Current, previous directory |
| `LANG`, `LC_*` | Language, encoding, formats |
| `TZ` | Time zone |
| `EDITOR`, `PAGER`, `TERM`, `PS1` | Editor, pager, terminal type, prompt |
| `LD_LIBRARY_PATH` | Extra shared library directories |
| `HTTP_PROXY`, `HTTPS_PROXY`, `NO_PROXY` | Proxies |
| `DEBIAN_FRONTEND=noninteractive` | apt without prompts |
| `DATABASE_URL`, `API_KEY` | App configuration |

## How to set it

| Scope | How |
|---|---|
| One command | `NAME=value command` |
| This session | `export NAME=value` |
| Remove | `unset NAME` |
| Every login (user) | `~/.profile`, `~/.bashrc` |
| Every login (all users) | `/etc/environment`, `/etc/profile.d/*.sh` |
| systemd service | `Environment=`, `EnvironmentFile=` |
| cron | In the crontab or the script |
| Container | `docker run -e`, `ENV` in Dockerfile, k8s `env:` |
| Run with empty env | `env -i command` |

## Which file when

![Startup files](diagrams/startup-files.png)

- **Login shell:** `/etc/profile`, then `~/.bash_profile` or `~/.bash_login` or `~/.profile`.
- **Interactive non-login:** `/etc/bash.bashrc`, `~/.bashrc`.
- **Script, cron, service:** none of these.
- Ubuntu's `~/.profile` loads `~/.bashrc`.
- `/etc/environment`: plain `NAME=value`, read by PAM, no shell syntax.

## Gotchas
- `sudo` resets the environment (`sudo -E` to keep, if allowed).
- Cron has a tiny `PATH`.
- `export PATH="$HOME/bin:$PATH"` (keep the old value).
- Not secret: `/proc/<pid>/environ` readable by same user and root.
- Setuid programs ignore `LD_*`.
- `$SHELL` = login shell, not necessarily the running one.

## Four-beat narration
1. Define: named strings, inherited copy
2. Use cases: PATH, HOME, LANG, TZ, config
3. How set: command, session, permanent, services
4. Depth: inheritance, `source`

## Do not say
- ".bashrc is read for everything."
- "A script can set my shell's variable."
