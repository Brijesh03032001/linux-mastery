---
name: nohup
category: Processes and jobs
summary: Run a command that keeps going after you log out or close the terminal.
synopsis: nohup COMMAND [ARG]...
package: coreutils
level: intermediate
related: jobs, bg, kill, systemctl, ps
lessons: processes-and-environment/processes-and-signals
tags: sighup, background, logout, long-running
---

## In one sentence

`nohup` ("no hang-up") starts a command with the **hang-up signal** ignored, so it survives when the
terminal that started it goes away.

## How to think about it

When you close a terminal or your SSH connection drops, the shell sends **`SIGHUP`** ("the line hung
up") to its jobs, and the default action of `SIGHUP` is to terminate. Your three-hour job dies with
the window.

`nohup` changes two things before it starts your command:

1. It sets `SIGHUP` to **ignored**, and the command inherits that setting.
2. If the output would go to the terminal, it **redirects** it to a file called `nohup.out` (in the
   current directory, or in your home directory if that is not writable), because the terminal will
   soon be gone.

What `nohup` does **not** do is put the command in the background. You add `&` for that.

> **Key idea** `nohup command &` = "ignore the hang-up" + "give me my prompt back". You almost always
> want both.

| Way to survive logout | Good for                                                               |
| --------------------- | ---------------------------------------------------------------------- |
| `nohup cmd &`         | A one-off long job you will not need to interact with                  |
| `tmux` or `screen`    | Work you want to reattach to later and keep interacting with           |
| A systemd service     | Anything that must run reliably, restart on failure, and start at boot |

## Options you will actually use

`nohup` itself has almost no options; the useful choices are how you redirect around it:

| Option                         | What it does                                      |
| ------------------------------ | ------------------------------------------------- |
| `nohup CMD &`                  | Run in the background; output goes to `nohup.out` |
| `nohup CMD > FILE 2>&1 &`      | Choose the log file yourself, errors included     |
| `nohup CMD > /dev/null 2>&1 &` | Discard all output                                |
| `--help`, `--version`          | The only options `nohup` itself accepts           |

## Examples

### Start a long job that survives logout

```bash
$ nohup ./import-data.sh &
[1] 7302
nohup: ignoring input and appending output to 'nohup.out'
```

You can now log out. The PID (7302) will differ; output collects in `nohup.out`.

### Choose your own log file

```bash
$ nohup ./import-data.sh > import.log 2>&1 &
```

Both standard output and errors go to `import.log`, which is easier to find than `nohup.out`.

### Check on it later

```bash
$ pgrep -a -f import-data.sh
$ tail -f import.log
```

After you log in again, the job is no longer in `jobs` (that was the old shell), so find it with
`pgrep` and follow its log with `tail -f`.

### Stop it

```bash
$ pkill -f import-data.sh
```

`nohup` ignores only `SIGHUP`; `TERM` still works.

## Common mistakes

- **Forgetting the `&`.** `nohup cmd` without `&` still runs in the foreground and holds your terminal.
- **Losing the output.** Without a redirect, output goes to `nohup.out`, which grows forever and is
  often forgotten. Name the log file yourself.
- **Using nohup for a service.** A web app started with `nohup` does not restart after a crash or a
  reboot. Write a systemd unit for anything long-lived.
- **`nohup sudo cmd &` and passwords.** If `sudo` needs a password, the background job stops as soon
  as it tries to read the terminal. Authenticate first with `sudo -v`, or run the work as a service.
- **Expecting a program to stay ignored.** A program may set its own `SIGHUP` handler after it
  starts, which overrides what `nohup` arranged.

> **Try it** The [playground](/playground) does not simulate `nohup`, because it needs a real logout
> to show its effect. On a real Linux machine, run `nohup sleep 600 &`, close the terminal, open a new
> one and run `pgrep -a sleep`: the process is still there.

## Good to know

- In bash, `disown` does a similar job for a command that is already running: it removes the job from
  the shell's table so the shell will not send it `SIGHUP`.
- `setsid cmd` starts a command in a new session with no controlling terminal at all, another way to
  detach it.
