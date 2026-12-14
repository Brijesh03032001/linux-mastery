---
name: renice
category: Processes and jobs
summary: Change the nice value (CPU priority) of processes that are already running.
synopsis: renice [--priority|--relative] priority [-g|-p|-u] identifier...
package: bsdutils (util-linux)
level: intermediate
related: nice, ps, top, pgrep
lessons: processes-and-environment/processes-and-signals
tags: priority, scheduling, niceness, cpu
---

## In one sentence

`renice` changes the **nice value** of a process that is already running, so you can push a runaway
job into the background without stopping it.

## How to think about it

[`nice`](/commands/nice) sets the priority when a program **starts**; `renice` changes it **later**.
The scale is the same: from -20 (highest priority) through 0 (the default) to 19 (lowest).

You tell `renice` two things:

1. **The new value.** By default it is **absolute**: `renice 10 ...` sets the value to 10, whatever it
   was before.
2. **Who to change.** By default the identifiers are PIDs (`-p`). With `-u` they are users (every
   process of that user), with `-g` process groups.

The permission rule is the same as for `nice`: an ordinary user may only make their **own** processes
**nicer** (a higher number). Lowering the value, or touching other users' processes, needs root.

> **Key idea** `renice` does not restart anything. The process keeps running; it gets a
> smaller or larger share of the CPU from now on.

## Options you will actually use

| Option         | What it does                                                                   |
| -------------- | ------------------------------------------------------------------------------ |
| `-n N`         | Set the nice value to `N` (absolute on Linux, unless `POSIXLY_CORRECT` is set) |
| `--relative N` | Add `N` to the current value instead (newer util-linux releases)               |
| `-p PID...`    | The identifiers are process IDs (the default)                                  |
| `-u USER...`   | Change every process of these users                                            |
| `-g PGID...`   | Change every process in these process groups                                   |

## Examples

### Lower the priority of one process

```bash
$ renice -n 10 -p 4711
4711 (process ID) old priority 0, new priority 10
```

`renice` reports the old and new values. The PID will differ on your machine.

### Calm down a runaway program by name

```bash
$ renice -n 15 -p $(pgrep -x ffmpeg)
```

`pgrep` supplies the PIDs; every `ffmpeg` process gets nice value 15.

### Lower everything a user is running

```bash
$ sudo renice -n 5 -u student
```

### Give a process more CPU again (root only)

```bash
$ sudo renice -n 0 -p 4711
```

Lowering a nice value is a privilege, so `sudo` is needed even for your own process.

### Confirm the change

```bash
$ ps -o pid,ni,cmd -p 4711
```

The `NI` column shows the current value.

## Common mistakes

- **Expecting `-n` to add to the current value.** In util-linux `renice`, `-n 5` **sets** 5. POSIX
  describes `-n` as an increment, so scripts that must be portable to other systems behave
  differently.
- **Trying to raise priority without root.** You get a "Permission denied" error for that PID. An
  ordinary user can only move toward 19.
- **Forgetting children and threads.** Child processes that are already running keep their own value.
  On Linux the nice value even belongs to each **thread**, and `renice -p PID` changes the thread
  whose ID equals that PID; other threads of a multithreaded program can keep the old value
  (`ps -L -p PID -o tid,ni,comm` shows them).
- **Using renice for disk-heavy jobs.** Nice affects CPU scheduling. For disk I/O priority, see
  `ionice`.

> **Try it** In the [playground](/playground), run `sleep 300 &`, then `renice -n 10 -p PID` with the
> PID bash printed. Check it with `ps -o pid,ni,stat,comm -p PID`. Now try `renice -n 5 -p PID`:
> going back toward 0 is refused for a normal user.

## Good to know

- In `top`, the `r` key renices a process interactively.
- A process's nice value is visible in `/proc/PID/stat` and in the `NI` column of `ps` and `top`.
