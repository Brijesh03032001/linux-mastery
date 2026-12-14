---
name: fg
category: Processes and jobs
summary: Bring a background or stopped job back to the foreground of your terminal.
synopsis: fg [jobspec]
package: bash (builtin)
level: beginner
related: bg, jobs, kill
lessons: processes-and-environment/processes-and-signals
tags: job control, foreground, sigcont, bash builtin
---

## In one sentence

`fg` brings a job back to the **foreground**: it continues running, owns the terminal again, and the
prompt waits until it finishes or you stop it once more.

## How to think about it

At any moment one job owns your terminal: the **foreground** job. Your keyboard goes to it, and Ctrl+C
or Ctrl+Z act on it. Every other job is either running in the background or stopped.

`fg` reverses Ctrl+Z and `&`:

| Before                                  | After `fg`                                                    |
| --------------------------------------- | ------------------------------------------------------------- |
| A **stopped** job (you pressed Ctrl+Z)  | Sent `SIGCONT`, running, and reading your keyboard again      |
| A **background** job (started with `&`) | Still running, now in the foreground; the prompt waits for it |

`fg` is a **bash builtin**: only the shell knows its jobs, and only the shell can hand the terminal to
one of them. With no argument it picks the **current job**, marked `+` in `jobs`. bash prints the
job's command line as it resumes it.

> **Key idea** Ctrl+Z, do something else, `fg`: the quickest way to pause an editor, run a command,
> and return to exactly where you were.

## Options you will actually use

`fg` takes one **job spec** and no other options:

| Option   | What it does                             |
| -------- | ---------------------------------------- |
| (none)   | The current job (`+` in `jobs`)          |
| `%N`     | Job number `N`                           |
| `%-`     | The previous job (`-` in `jobs`)         |
| `%name`  | The job whose command starts with `name` |
| `%?text` | The job whose command contains `text`    |

## Examples

### Pause an editor, run a command, go back

```bash
$ vim app.conf
^Z
[1]+  Stopped                 vim app.conf
$ ls /etc/app
$ fg
vim app.conf
```

`vim` reappears exactly as you left it, cursor and all.

### Choose which job to resume

```bash
$ jobs
[1]-  Stopped                 vim notes.txt
[2]+  Stopped                 less /var/log/syslog
$ fg %1
```

### Wait for a background job after all

```bash
$ ./build.sh > build.log 2>&1 &
[1] 6012
$ fg %1
```

The build was running in the background; now the prompt waits until it finishes. The PID will differ.

### Resume by name

```bash
$ fg %vim
```

Handy when you have several jobs and do not remember the numbers.

## Common mistakes

- **Closing the terminal while an editor is stopped.** The job receives `SIGHUP` and exits with your
  changes unsaved; at best you recover them from the editor's swap file. Run `jobs` before you leave.
- **Starting a second copy instead of resuming.** Typing `vim notes.txt` again while one is stopped
  opens another copy, and `vim` warns that a swap file already exists. Use `fg`.
- **Expecting `fg` in a script.** Job control is off in non-interactive shells; scripts use `wait` to
  wait for background commands.
- **Ambiguous names.** If two jobs start with the same text, `fg %name` refuses; use the number.

> **Try it** In the [playground](/playground), run `sleep 300 &` and `jobs` to see the job and its
> `+` mark. The playground cannot hand its terminal to a job, so try `fg` itself on a real Linux
> machine: run `sleep 30`, press Ctrl+Z, run `jobs`, then `fg` and wait for the prompt to return.

## Good to know

- Typing `%1` alone at the prompt is the same as `fg %1`.
- Ctrl+Z sends `SIGTSTP`, which a program may handle (editors use it to restore the screen). `kill
-STOP` sends `SIGSTOP`, which cannot be handled; `fg` resumes either.
