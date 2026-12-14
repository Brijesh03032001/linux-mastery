---
name: bg
category: Processes and jobs
summary: Resume a stopped job and let it keep running in the background.
synopsis: bg [jobspec ...]
package: bash (builtin)
level: beginner
related: fg, jobs, kill, nohup
lessons: processes-and-environment/processes-and-signals
tags: job control, background, sigcont, bash builtin
---

## In one sentence

`bg` takes a job you paused with Ctrl+Z and lets it carry on **in the background**, so it keeps working
while you get your prompt back.

## How to think about it

The classic situation: you start a long command, realise it will take ten minutes, and want your
terminal back without starting over.

1. Press **Ctrl+Z**. The shell sends the job `SIGTSTP` and it stops.
2. Type **`bg`**. The shell sends it `SIGCONT` and marks it as a background job.
3. The job continues where it stopped, and the prompt is yours.

`bg` is a **bash builtin** because it works on the shell's own job table, which no outside program can
reach. With no argument it uses the **current job**, the one marked `+` in `jobs`.

> **Key idea** `bg` = "continue (`SIGCONT`), but stay in the background". Its partner [`fg`](/commands/fg)
> = "continue, and take over the terminal".

## Options you will actually use

`bg` has no options of its own; you tell it _which_ job with a **job spec**:

| Option  | What it does                                    |
| ------- | ----------------------------------------------- |
| (none)  | Resume the current job (`+` in `jobs`)          |
| `%N`    | Resume job number `N`                           |
| `%-`    | Resume the previous job (`-` in `jobs`)         |
| `%name` | Resume the job whose command starts with `name` |
| `%N %M` | Resume several jobs at once                     |

## Examples

### Send a long command to the background after starting it

```bash
$ tar -czf backup.tar.gz ~/projects
^Z
[1]+  Stopped                 tar -czf backup.tar.gz ~/projects
$ bg
[1]+ tar -czf backup.tar.gz ~/projects &
```

The trailing `&` in bash's message confirms that the job now runs in the background.

### Resume a specific job

```bash
$ jobs
[1]-  Stopped                 vim notes.txt
[2]+  Stopped                 ./build.sh
$ bg %2
```

Only `./build.sh` continues. `vim` stays stopped, which is right for a program that needs the keyboard.

### Resume several jobs at once

```bash
$ bg %2 %3
```

Each named job continues in the background, and bash prints one line for each.

### Check that it is running

```bash
$ jobs -r
```

`-r` lists only running jobs.

## Common mistakes

- **Backgrounding a program that needs the keyboard.** When a background job tries to read from the
  terminal, the kernel stops it again (it shows as `Stopped`). Use `fg` for interactive programs.
- **Expecting the output to go away.** A background job still prints to your terminal, mixed with
  whatever you are typing. Redirect the output when you start it: `./build.sh > build.log 2>&1 &`.
- **Thinking `bg` protects the job from logout.** It does not: closing the terminal still sends
  `SIGHUP`. Follow `bg` with `disown`, or start the job with `nohup` or in `tmux`.
- **Typing `bg` with no stopped job.** bash reports that there is no current job, or that the job is
  already in the background.

> **Try it** In the [playground](/playground), run `sleep 300 &`, then `kill -STOP %1` and `jobs`
> (`Stopped`). The playground does not hand the terminal between jobs, so resume it the way `bg` does
> under the hood: `kill -CONT %1`, then `jobs` shows `Running` again. On a real Linux machine, try the
> full Ctrl+Z and `bg` sequence with `sleep 300`.

## Good to know

- Writing `%1 &` at the prompt does the same as `bg %1`.
- To start a job in the background in the first place, end the command line with `&`; `bg` is for
  jobs that are already stopped.
