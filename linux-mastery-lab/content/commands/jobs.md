---
name: jobs
category: Processes and jobs
summary: List the background and stopped jobs that belong to the current shell.
synopsis: jobs [-lnprs] [jobspec ...]
package: bash (builtin)
level: beginner
related: bg, fg, kill, nohup, ps
lessons: processes-and-environment/processes-and-signals
tags: job control, background, foreground, bash builtin
---

## In one sentence

`jobs` lists the commands **this shell** has running in the background or has stopped, each with a
small **job number** you can use with `fg`, `bg` and `kill`.

## How to think about it

A **job** is a command line you started from an interactive shell: one program, or a whole pipeline.
Normally a job runs in the **foreground**: it owns the terminal and the prompt waits for it. Two
actions change that:

| You type                | What happens                                                          | `jobs` shows |
| ----------------------- | --------------------------------------------------------------------- | ------------ |
| `command &`             | The job starts in the **background**; you get the prompt back at once | `Running`    |
| Ctrl+Z while a job runs | The shell sends it `SIGTSTP` and it **stops** (pauses)                | `Stopped`    |

`jobs` is a **bash builtin**, and it has to be: the job table lives inside the shell process, not in
the kernel. A program in `/usr/bin` could not see your shell's memory. That is also why `jobs` in a
second terminal shows nothing from the first one.

In the output, `+` marks the **current job** (the one `fg` and `bg` use by default) and `-` the
previous one.

> **Key idea** Job numbers (`%1`, `%2`) are private to one shell. PIDs are global to the machine.
> `jobs -l` shows both.

## Options you will actually use

| Option           | What it does                                        |
| ---------------- | --------------------------------------------------- |
| `-l`             | Also show each job's PID                            |
| `-p`             | Show only the PIDs (handy for scripts)              |
| `-r`             | Only running jobs                                   |
| `-s`             | Only stopped jobs                                   |
| `%N`, `%+`, `%-` | Refer to job `N`, the current job, the previous job |
| `%name`          | Refer to the job whose command starts with `name`   |

## Examples

### Start a job in the background and list it

```bash
$ sleep 300 &
[1] 4711
$ jobs
[1]+  Running                 sleep 300 &
```

bash prints the job number in brackets and the PID (4711 here; yours will differ).

### Stop a foreground program and see it in the list

```bash
$ vim notes.txt
^Z
[1]+  Stopped                 vim notes.txt
$ jobs
[1]+  Stopped                 vim notes.txt
```

Ctrl+Z pauses `vim` and returns the prompt. The program is still in memory, waiting for `fg`.

### Show the PIDs too

```bash
$ jobs -l
```

Each line gains the PID, which you need for tools outside the shell such as `ps` or `top`.

### End a job by number

```bash
$ kill %1
```

The bash builtin `kill` understands job numbers.

## Common mistakes

- **Expecting `jobs` to list every process.** It lists only this shell's jobs. Use `ps` or `pgrep`
  for the whole machine.
- **Closing the terminal with jobs still running.** The shell sends them `SIGHUP` and they usually
  end. Use `nohup`, `disown`, `tmux` or a systemd service for work that must survive.
- **Forgetting stopped jobs.** A stopped job uses memory but makes no progress. When you try to exit,
  bash warns `There are stopped jobs.`; deal with them with `fg` or `kill`.
- **Using `%1` with `/usr/bin/kill`.** Only the shell knows job numbers; external programs need PIDs.

> **Try it** In the [playground](/playground), run `sleep 300 &`, `sleep 400 &` and `jobs`. Note which
> job has the `+`. Then run `kill -STOP %1` and `jobs` again, and see job 1 marked `Stopped`.

## Good to know

- `disown %1` removes a job from the table, so the shell will not send it `SIGHUP` when you log out.
- In a script, job control is off by default: `&` still runs commands in the background and `wait`
  waits for them, but there is no Ctrl+Z and no `fg`.
