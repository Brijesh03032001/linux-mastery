---
name: nice
category: Processes and jobs
summary: Start a command with a lower (or, as root, higher) CPU scheduling priority.
synopsis: nice [OPTION] [COMMAND [ARG]...]
package: coreutils
level: intermediate
related: renice, ps, top, nohup
lessons: processes-and-environment/processes-and-signals
tags: priority, scheduling, niceness, cpu
---

## In one sentence

`nice` runs a command with an adjusted **nice value**, so that a heavy job such as a backup or a build
takes CPU time only when more important work does not need it.

## How to think about it

When more programs want the CPU than there are cores, the kernel's scheduler has to share. The **nice
value** is a hint about how to share: how "nice" a process is to the others.

| Nice value | Meaning                                                                    |
| ---------- | -------------------------------------------------------------------------- |
| `-20`      | Least nice: the biggest share of CPU (highest priority)                    |
| `0`        | The default for normal programs                                            |
| `19`       | Nicest: runs mostly when the CPU would otherwise be idle (lowest priority) |

Two rules to remember:

1. **Anyone may be nicer** (raise the value). **Only root may be less nice** (lower it below the
   current value).
2. Nice is a **preference, not a guarantee**. On an idle machine a nice-19 process still gets a whole
   core. It only loses out when there is competition.

`nice COMMAND` with no `-n` adds 10. `nice` with no command prints the niceness of the current shell.

> **Key idea** Higher number, lower priority. "Be nice" means "let others go first".

## Options you will actually use

| Option           | What it does                                                              |
| ---------------- | ------------------------------------------------------------------------- |
| (no options)     | Print the current nice value                                              |
| `-n N`           | Add `N` to the current nice value (the result is kept between -20 and 19) |
| `--adjustment=N` | The long form of `-n N`                                                   |
| `COMMAND` alone  | Run the command with the nice value raised by 10                          |
| `-N`             | Old style for `-n N`; note that `--5` therefore means -5                  |

## Examples

### See your shell's nice value

```bash
$ nice
0
```

### Run a backup at the lowest priority

```bash
$ nice -n 19 tar -czf /backup/home.tar.gz /home
```

Interactive programs stay responsive while the archive is built.

### Check the value a process got

```bash
$ nice -n 10 ./build.sh &
$ ps -o pid,ni,stat,cmd -p $!
```

`$!` is the PID of the last background job. The `NI` column shows 10, and STAT contains `N`, which
`ps` uses for a low-priority process.

### Give an important job more CPU (root only)

```bash
$ sudo nice -n -5 ./render.sh
```

Without `sudo`, `nice` prints a warning that it cannot set the niceness and runs the command at the
normal value.

## Common mistakes

- **Reading `nice -10` as minus ten.** In the old style the dash is only the option marker, so
  `nice -10 cmd` means +10, and `nice --10 cmd` means -10. Write `-n` to avoid the confusion.
- **Expecting nice to speed up disk work.** It affects CPU scheduling only. A job that is slow because
  of disk I/O needs `ionice` instead.
- **Trying to undo a nice value as a normal user.** Once you raised it, only root can lower it again,
  even for your own process.
- **Expecting a fixed CPU percentage.** Nice values set relative weights between competing
  processes. For hard limits, use cgroups (for example a systemd unit's `CPUQuota=`).

> **Try it** In the [playground](/playground), run `nice` to see 0. Then start `sleep 300 &`, change it
> with `renice -n 10 -p PID` (use the PID bash printed), and check with `ps -o pid,ni,stat,comm -p PID`:
> NI is now 10 and STAT shows `N`.

## Good to know

- In bash, `nice` is a separate program from coreutils (`/usr/bin/nice`), not a builtin.
- To change a process that is **already running**, use [`renice`](/commands/renice).
- Real-time scheduling (`chrt`, Lesson 2.4) is a different mechanism: a real-time task always runs
  before any normal one, whatever its nice value.
