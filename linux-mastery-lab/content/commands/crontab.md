---
name: crontab
category: Services and logs
summary: View, edit or remove your table of scheduled cron jobs.
synopsis: crontab [ -u user ] [ -i ] { -e | -l | -r }
package: cron
level: intermediate
related: systemctl, journalctl, env, export, which
lessons: systemd-and-services/timers-cron-and-journald, processes-and-environment/environment-variables
tags: cron, scheduling, automation
---

## In one sentence

`crontab` manages your **crontab**, the personal table of commands that the `cron` daemon runs for
you on a schedule: every five minutes, every night at 02:30, every Monday.

## How to think about it

Two pieces work together:

1. The **cron daemon** (`cron.service` on Ubuntu) wakes up every minute and checks the schedules.
2. Each user's **crontab** is a text file of jobs, stored in `/var/spool/cron/crontabs/`. You never
   edit that file directly; `crontab -e` opens a copy, checks it, and installs it.

Each line is five time fields, then the command:

```text
# m   h   dom  mon  dow   command
  30  2   *    *    *     /usr/local/bin/backup.sh
```

| Field        | Range                       |
| ------------ | --------------------------- |
| minute       | 0 to 59                     |
| hour         | 0 to 23                     |
| day of month | 1 to 31                     |
| month        | 1 to 12                     |
| day of week  | 0 to 7 (0 and 7 are Sunday) |

`*` means "every", `1,15` a list, `1-5` a range, `*/10` "every 10". Shortcuts such as `@reboot`,
`@daily` and `@hourly` replace all five fields.

> **Key idea** A cron job runs in a **minimal environment**: no `.bashrc`, a short `PATH`, `/bin/sh` as
> the shell, your home directory as the working directory, and no terminal. Write jobs that need
> nothing from your interactive shell.

## Options you will actually use

| Option    | What it does                                                    |
| --------- | --------------------------------------------------------------- |
| `-e`      | Edit your crontab (in the editor named by `VISUAL` or `EDITOR`) |
| `-l`      | Print your crontab                                              |
| `-r`      | **Remove** your whole crontab                                   |
| `-i`      | With `-r`, ask for confirmation first                           |
| `-u USER` | Work on another user's crontab (root only)                      |
| `FILE`    | Replace your crontab with the contents of `FILE`                |

## Examples

### See your scheduled jobs

```bash
$ crontab -l
no crontab for ana
```

That message (with your user name) means you have no crontab yet.

### Add a job

```bash
$ crontab -e
```

The first time, Ubuntu asks which editor to use. Add a line such as
`30 2 * * * /usr/local/bin/backup.sh`, save and quit; `crontab` checks the file and installs it.

### Add a nightly backup without opening an editor

```bash
$ (crontab -l 2>/dev/null; echo '30 2 * * * /usr/local/bin/backup.sh >> $HOME/backup.log 2>&1') | crontab -
```

The new crontab is the old one plus one line, read from standard input (`-`). The job runs at 02:30
every day and appends its output to a log, because cron has no terminal to print to.

### Back up and restore a crontab

```bash
$ crontab -l > my-crontab.txt
$ crontab my-crontab.txt
```

### Edit root's crontab

```bash
$ sudo crontab -e
```

Jobs in root's crontab run as root.

## Common mistakes

- **`crontab -r` instead of `-e`.** The keys are next to each other, and `-r` deletes everything with
  no question. Keep a copy (`crontab -l > file`), or use `-ri`.
- **"It works in my terminal but not in cron."** Usually the `PATH` (use absolute paths), a missing
  variable from `.bashrc`, or bash syntax run by `/bin/sh`.
- **Unescaped `%`.** In a crontab line, `%` means "newline". Write `date +\%F`.
- **Lost output.** Without a redirect, output is mailed to you if a mail system exists, and otherwise
  lost. Redirect it to a log.
- **Mixing up formats.** `/etc/crontab` and files in `/etc/cron.d/` have an extra **user** field after
  the five time fields; your personal crontab does not.
- **No newline after the last line.** cron may ignore a final line that is not terminated by a newline.

> **Try it** The [playground](/playground) does not simulate `crontab`. On a real Linux machine, run
> `crontab -e`, add `* * * * * date >> /tmp/cron-test.log`, save, wait two minutes and run
> `cat /tmp/cron-test.log`. Remove the line again with `crontab -e`.

## Good to know

- Variable lines at the top of a crontab apply to the jobs below them, which is the clean way to fix
  the short `PATH`:

  ```text
  PATH=/usr/local/bin:/usr/bin:/bin
  */5 * * * 1-5 /home/ana/bin/check-site.sh
  ```

- cron logs each job start to the system log: `journalctl -u cron` on Ubuntu.
- systemd **timers** are the modern alternative: they log every run in the journal, can catch up on
  missed runs (`Persistent=true`), and run with a service's full configuration.
- `/etc/cron.allow` and `/etc/cron.deny` control which users may have a crontab.
