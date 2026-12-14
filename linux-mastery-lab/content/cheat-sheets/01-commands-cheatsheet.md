# Linux Commands Cheat Sheet: every command from the 20 questions

This is the one page to open the night before. It has three jobs. It teaches you how to _read_ a command (Parts A to C), it lists every command used in the 20 real questions, one section per question (Part D), and it covers the supporting topics (Part E). Part F is an A to Z index so you can find any command quickly.

> **Honest note.** The command list comes from the lessons. The basic commands (`ls`, `ps`, shell variables) were run on a Mac. The Linux-only ones (`systemctl`, `apt`, `dpkg`, `ldd`, `cloud-init`, `pro` and so on) were not run here, so confirm exact flags with `man command` or `command --help` on a real Ubuntu machine before relying on them. The interview is theory, so the goal is to know what each command _means_.

---

## Part A: How to read a command

```
$ ls -l /etc
  |  |   |
  |  |   +-- argument: WHAT to act on (a folder here)
  |  +------ option (flag): HOW to behave (-l means long listing)
  +--------- command: the program to run (a file such as /bin/ls)
```

| Piece             | Meaning                                                                            |
| ----------------- | ---------------------------------------------------------------------------------- |
| `$` at the start  | The prompt. It means you are a normal user. You do not type it                     |
| `#` at the start  | The prompt for root (administrator)                                                |
| `sudo cmd`        | Run just this one command as root                                                  |
| `-l`, `-a`, `-h`  | Short options. They can be joined: `ls -lah` means `-l -a -h`                      |
| `--help`, `--now` | Long options, with two dashes                                                      |
| `man ls`          | Open the manual page for a command. `q` quits. `ls --help` gives a shorter summary |
| `/`               | The top of the whole file tree. `/etc/hostname` is an absolute path                |
| `~`               | Your home folder, for example `/home/asha`                                         |
| `.` and `..`      | This folder, and the folder above it                                               |
| `./fo.sh`         | Run the file `fo.sh` that is in this folder                                        |

---

## Part B: The shell's punctuation

These symbols are not part of any command. The **shell** reads them and acts on them before the command starts.

| Symbol      | Meaning                                                     | Example                   | In plain words                                                          |
| ----------- | ----------------------------------------------------------- | ------------------------- | ----------------------------------------------------------------------- |
| `>`         | Send output to a file (replaces it)                         | `ls > out.txt`            | Do not show the list. Save it in `out.txt`, replacing what was there    |
| `>>`        | Add output to the end of a file                             | `date >> log.txt`         | Append today's date to `log.txt`                                        |
| `<`         | Read input from a file                                      | `sort < names.txt`        | Feed the contents of `names.txt` to `sort`                              |
| `2>`        | Send error messages to a file                               | `ls /nope 2> err.txt`     | Errors go to `err.txt`. Normal output still shows                       |
| `2>&1`      | Send errors to the same place as normal output              | `cmd > all.txt 2>&1`      | Both output and errors end up in `all.txt`                              |
| `\|`        | Pipe: output of the left command becomes input of the right | `ls \| grep txt`          | Take the list from `ls` and keep only lines containing `txt`            |
| `&&`        | Run the next command only if the first succeeded            | `mkdir d && cd d`         | Make the folder, and if that worked, go into it                         |
| `\|\|`      | Run the next command only if the first failed               | `cmd \|\| echo failed`    | If `cmd` fails, print `failed`                                          |
| `;`         | Run one after the other                                     | `cd /tmp; ls`             | Go to `/tmp`, then list it                                              |
| `&`         | Run in the background                                       | `sleep 60 &`              | Start it and give me my prompt back                                     |
| `$NAME`     | The value of a variable                                     | `echo $HOME`              | Print the home folder                                                   |
| `$(cmd)`    | Paste in the output of a command                            | `echo "today is $(date)"` | Run `date` first, then print the sentence                               |
| `$?`        | Exit status of the last command                             | `ls; echo $?`             | 0 means success, anything else means failure                            |
| `*` and `?` | Wildcards                                                   | `ls *.txt`                | The shell turns `*.txt` into the list of matching names, then runs `ls` |
| `~`         | Home folder                                                 | `cd ~`                    | Go home                                                                 |
| `'...'`     | Quotes that keep everything literal                         | `echo '$HOME'`            | Prints the characters `$HOME`                                           |
| `"..."`     | Quotes that still allow `$VAR`                              | `echo "$HOME"`            | Prints the home folder, and keeps spaces together                       |
| `#`         | Comment (in scripts)                                        | `# this is a note`        | The shell ignores the rest of the line                                  |

---

## Part C: How redirection and pipes work

**The big idea in one line.** A program writes its results to _a place_. The shell decides what that place is. The program does not know and does not care.

### The three places every program has

| Place                          | Official name            | Number | Normally it is |
| ------------------------------ | ------------------------ | ------ | -------------- |
| Where it reads from            | standard input (stdin)   | 0      | The keyboard   |
| Where it writes its results    | standard output (stdout) | 1      | The screen     |
| Where it writes error messages | standard error (stderr)  | 2      | The screen     |

The numbers only matter for `2>` below. Everything else, just think "input place" and "output place".

Picture `ls` as a clerk who writes a list on whatever board is put in front of him. Normally the board is your screen. The shell is the assistant who can slide a different board in front of the clerk (a file) before he starts. The clerk does exactly the same work either way.

### Redirection: change where the output goes

A real run, in a folder that holds `notes.txt`, `photo.jpg`, `report.txt` and `script.sh`:

```
$ ls
notes.txt   photo.jpg   report.txt   script.sh

$ ls > out.txt
(nothing appears on the screen)

$ cat out.txt
notes.txt
out.txt
photo.jpg
report.txt
script.sh
```

Read `ls > out.txt` as: **run `ls`, but put its output into the file `out.txt`**.

Look closely: `out.txt` is inside its own list. The shell created the file _before_ `ls` started looking. That is the clue that the shell prepares everything first and starts the program last.

| Symbol | Meaning                                                | Example                      |
| ------ | ------------------------------------------------------ | ---------------------------- |
| `>`    | Put the output in a file, **replacing** what was there | `echo again > greeting.txt`  |
| `>>`   | **Add** the output to the end of a file                | `echo third >> greeting.txt` |
| `<`    | Read input from a file                                 | `sort < names.txt`           |
| `2>`   | Put the **error messages** in a file                   | `ls /nonexistent 2> err.txt` |

Watch out: `>` replaces an existing file **without asking**. Try it in a scratch folder.

Errors have their own place so they do not get mixed into your results. Real run:

```
$ ls /nonexistent
ls: /nonexistent: No such file or directory
(an error. It is shown on the screen)

$ ls /nonexistent 2> err.txt
(the screen stays quiet)

$ cat err.txt
ls: /nonexistent: No such file or directory
```

### Pipe: connect two programs

Suppose you want only the names that contain `txt`. You could do it in two steps with a temporary file:

```
$ ls > list.txt
$ grep txt list.txt
notes.txt
report.txt
```

A pipe does the same in one step, with no file left behind:

```
$ ls | grep txt
notes.txt
report.txt
```

Read `ls | grep txt` as: **take the output of `ls` and hand it to `grep txt` as its input**. `grep txt` keeps only the lines that contain the text `txt`.

Picture a conveyor belt. Worker 1 (`ls`) puts names on the belt. Worker 2 (`grep`) takes them off and keeps only the ones with `txt`. The belt is the pipe. Both workers work **at the same time**.

Another pipe, to count things: `ls | wc -l` prints how many names `ls` produced (`wc -l` counts lines).

### What the shell does, in plain words

For `ls > out.txt`:

1. The shell makes a copy of itself (this is `fork` from the last lesson).
2. The copy opens `out.txt` and points its "output place" at the file.
3. The copy turns into `ls` (this is `exec`). The output setting stays in place.
4. `ls` writes its list. The text goes into the file. The original shell waits, then shows the prompt.

For `ls | grep txt`:

1. The shell makes the pipe: a small invisible tube in memory.
2. The shell makes two copies of itself.
3. Copy one points its output into the tube, then turns into `ls`. Copy two points its input at the other end of the tube, then turns into `grep txt`.
4. Both run together. When `ls` finishes, `grep` sees there is nothing more coming, and finishes too. The shell shows the prompt.

The "point the place somewhere else" step happens in the copy, between the fork and the exec. That gap is the reason fork and exec are two separate steps.

### Say it in an interview (simple version)

> "The shell does redirection and pipes, not the programs. A program just writes to standard output, which is the screen by default. For `ls > out.txt`, the shell opens the file and points the program's standard output at it before starting the program, so `ls` never knows. A pipe works the same way. The shell connects the output of the first program to the input of the second through a small in-memory tube, and both run at the same time."

---

## Part D: Commands by interview question

Questions 12 and 13 have no commands. For Q17, Q19 and Q20, say honestly whether you have used the tool. See `00-roadmap/04-experience-questions-q17-q19-q20.md`.

### Q1: Your Linux journey

There are no required commands in this answer. Name only tools you have really used. These are the everyday ones an Ubuntu user meets first, and a reasonable list to choose from.

| Command                | What it does                                         |
| ---------------------- | ---------------------------------------------------- |
| `ls`, `cd`, `pwd`      | List files, change folder, show which folder I am in |
| `sudo apt install pkg` | Install software with Ubuntu's package manager       |
| `systemctl status svc` | Is this service running?                             |
| `journalctl -u svc`    | Show the logs of one service                         |
| `find`, `grep`         | Search for files, and search for text inside files   |
| `ssh user@host`        | Log in to another machine                            |
| `snap list`            | List software installed as snaps                     |

### Q2: Kernel vs shell

The shell is an ordinary program that reads your command and starts other programs. The kernel is the core that touches the hardware. Several commands below let you see the two apart.

| Command          | What it does                                                                                         |
| ---------------- | ---------------------------------------------------------------------------------------------------- |
| `echo $0`        | Name of the shell you are typing into                                                                |
| `ps -p $$`       | Show the shell's own process (`$$` is the shell's PID)                                               |
| `uname -r`       | Kernel version (the kernel is a different thing from the shell)                                      |
| `lsmod`          | List the modules currently loaded into the kernel                                                    |
| `strace ls`      | Show every request `ls` makes to the kernel (system calls)                                           |
| `type cd`        | Says `cd` is a shell builtin. It must be, because a child process cannot change its parent's folder  |
| `exec cmd`       | Replace the shell with `cmd`. The shell disappears (so do not try it in a terminal you want to keep) |
| `wait`           | Shell builtin: wait for background jobs to finish                                                    |
| `read x`         | Shell builtin: read a line you type into the variable `x`                                            |
| `ls > out.txt`   | Redirection, done by the shell (see Part C)                                                          |
| `ls \| grep txt` | Pipe, done by the shell (see Part C)                                                                 |

### Q3: 300 GB program on a 256 GB machine

The answer is virtual memory with swap. These commands show how much memory and swap you have, and whether the system is struggling.

| Command                              | What it does                                                                                    |
| ------------------------------------ | ----------------------------------------------------------------------------------------------- |
| `free -h`                            | Total, used, free and available RAM, plus swap, in human units                                  |
| `swapon --show`                      | Which swap areas exist and how big they are                                                     |
| `vmstat 1`                           | Memory and CPU numbers every second. Watch `si` and `so` (swap in, swap out)                    |
| `top`                                | Live list of processes, with memory and CPU per process                                         |
| `cat /proc/meminfo`                  | Detailed memory numbers straight from the kernel                                                |
| `ps -o vsz,rss -p PID`               | VSZ is the size a process asked for. RSS is what is actually in RAM                             |
| `sysctl vm.swappiness`               | How eagerly the kernel pushes memory out to swap (default 60)                                   |
| `cat /proc/sys/vm/overcommit_memory` | Whether Linux lets programs ask for more memory than exists (0 = a sensible guess, the default) |
| `journalctl -k \| grep -i oom`       | Did the OOM killer end a process? (kernel messages)                                             |

### Q4: Least recently used pages and how they are tracked

No command prints a perfect LRU list. Linux keeps approximate lists of active and inactive pages. These commands show the symptoms and the totals.

| Command             | What it does                                                                                          |
| ------------------- | ----------------------------------------------------------------------------------------------------- |
| `vmstat 1`          | `si` and `so` above zero for a long time means pages are being moved to and from swap                 |
| `cat /proc/meminfo` | Look for the Active and Inactive lines, which are the kernel's recently-used and cold groups of pages |
| `top`               | The `kswapd0` process uses CPU when the kernel is reclaiming memory                                   |
| `free -h`           | The `available` column is what can be used without swapping                                           |

### Q5: Environment variables

A variable lives in a process and is copied to its children. These commands read it, set it, remove it, and pass it to other programs.

| Command                         | What it does                                                                               |
| ------------------------------- | ------------------------------------------------------------------------------------------ |
| `env`                           | Print all environment variables                                                            |
| `printenv NAME`                 | Print one variable's value                                                                 |
| `echo "$NAME"`                  | Print a variable (the shell replaces `$NAME` first)                                        |
| `set`                           | Print every shell variable, including ones that are not exported                           |
| `export NAME=value`             | Create a variable and pass it to child processes                                           |
| `unset NAME`                    | Remove a variable                                                                          |
| `EDITOR=vim git commit`         | Set a variable for one command only                                                        |
| `env NAME=value cmd`            | The same, using `env`                                                                      |
| `env -i cmd`                    | Run `cmd` with an empty environment                                                        |
| `source file`                   | Run a file in the current shell, so its `export` lines take effect here (same as `. file`) |
| `export PATH="$HOME/bin:$PATH"` | Put a folder at the front of the command search path                                       |
| `sudo -E command`               | Run as root and keep my environment                                                        |
| `cat /proc/PID/environ`         | See another process's environment (entries are separated by NUL characters)                |
| `ps eww -p PID`                 | Show a process with its environment                                                        |
| `docker run -e NAME=value img`  | Pass a variable into a container                                                           |
| `systemctl daemon-reload`       | Needed after editing a unit file that has `Environment=`                                   |
| `bash -l`                       | Start a login shell, which reads the login startup files                                   |

### Q6: Shared vs static libraries

A shared library is loaded when the program runs. A static library is copied into the program when it is built.

| Command                      | What it does                                                        |
| ---------------------------- | ------------------------------------------------------------------- |
| `ldd prog`                   | List the shared libraries a program needs and where they were found |
| `readelf -d prog`            | Show the NEEDED entries (library names) in the program header       |
| `file prog`                  | Says whether the program is dynamically or statically linked        |
| `ldconfig -p`                | Show the libraries the system knows about (the cache)               |
| `sudo ldconfig`              | Rebuild that cache after adding a library                           |
| `gcc -static main.c -o prog` | Build with static linking                                           |
| `strace prog`                | Watch it open library files at start-up                             |

### Q7: "Permission denied" when running fo.sh

Almost always the file is missing its execute bit. Check first, fix second.

| Command                  | What it does                                                             |
| ------------------------ | ------------------------------------------------------------------------ |
| `ls -l fo.sh`            | Show permissions. Look for `x`, as in `-rwxr-xr-x`                       |
| `chmod +x fo.sh`         | Add execute permission                                                   |
| `chmod u+x fo.sh`        | Add execute for the owner only (tidier)                                  |
| `chmod 755 fo.sh`        | Owner read, write, run. Everyone else read and run                       |
| `./fo.sh`                | Run the script (`./` means "in this folder")                             |
| `bash fo.sh`             | Run it by handing it to bash. Needs only read permission                 |
| `head -1 fo.sh`          | Check the first line is `#!/bin/bash` (the shebang)                      |
| `sed -i 's/\r$//' fo.sh` | Remove Windows line endings that cause "bad interpreter"                 |
| `getfacl fo.sh`          | Show access control lists (extra permissions)                            |
| `mount`                  | Look for `noexec` on the filesystem, which blocks running anything on it |
| `dmesg`                  | Look for AppArmor denials                                                |
| `chmod 777`              | Do not use this. It gives everyone full access                           |

### Q8: systemd

systemd is PID 1. You talk to it with `systemctl` and read its logs with `journalctl`.

| Command                                     | What it does                                                       |
| ------------------------------------------- | ------------------------------------------------------------------ |
| `systemctl status nginx`                    | Is it running, since when, and its last log lines                  |
| `systemctl start nginx`                     | Start it now                                                       |
| `systemctl stop nginx`                      | Stop it now                                                        |
| `systemctl restart nginx`                   | Stop and start                                                     |
| `systemctl reload nginx`                    | Ask it to re-read its config without stopping                      |
| `systemctl enable nginx`                    | Start it at every boot                                             |
| `systemctl disable nginx`                   | Stop it starting at boot                                           |
| `systemctl enable --now nginx`              | Enable it and start it now                                         |
| `systemctl is-active nginx`                 | Prints `active` or not                                             |
| `systemctl list-units --type=service`       | Services that are loaded                                           |
| `systemctl list-unit-files`                 | All unit files and whether they are enabled                        |
| `systemctl --failed`                        | Units that failed                                                  |
| `systemctl cat nginx`                       | Show the unit file                                                 |
| `systemctl edit nginx`                      | Make a safe override of the unit file                              |
| `systemctl daemon-reload`                   | Tell systemd to re-read unit files after you edit them             |
| `systemctl get-default`                     | Which target the machine boots into                                |
| `systemctl set-default multi-user.target`   | Boot to text mode by default                                       |
| `systemctl --user`                          | Manage your own user-level services                                |
| `journalctl -u nginx`                       | Logs for one service                                               |
| `journalctl -u nginx -f`                    | Follow the logs live                                               |
| `journalctl -b`                             | Logs since this boot                                               |
| `journalctl -p err`                         | Only errors and worse                                              |
| `journalctl --since "1 hour ago"`           | Logs from the last hour                                            |
| `systemd-analyze`                           | How long boot took                                                 |
| `systemd-analyze blame`                     | Which units took longest to start                                  |
| `systemd-analyze critical-chain`            | The chain of units that set the boot time                          |
| `hostnamectl`, `timedatectl`, `loginctl`    | Other systemd tools: host name, time and time zone, login sessions |
| `systemctl list-timers`                     | Scheduled timers                                                   |
| `crontab -e`, `crontab -l`                  | Edit and list your cron jobs                                       |
| `systemd-analyze calendar "Mon..Fri 09:00"` | Check a timer schedule expression                                  |

### Q9: stop vs disable vs mask

Remember it as: stop is for now, disable is for boot, mask is for never.

| Command                                   | What it does                                                                                               |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `systemctl stop X`                        | Stop it now. It can come back at the next boot, or be started by something else                            |
| `systemctl disable X`                     | Do not start at boot. It is still running if it was running, and can be started by hand or by a dependency |
| `systemctl mask X`                        | Link the unit to `/dev/null` so it cannot be started by anything                                           |
| `systemctl unmask X`                      | Undo a mask                                                                                                |
| `systemctl is-enabled X`                  | Prints `enabled`, `disabled` or `masked`                                                                   |
| `systemctl disable --now X`               | Disable and stop in one go                                                                                 |
| `systemctl mask --now X`                  | Mask and stop in one go                                                                                    |
| `systemctl enable --now X`                | Enable and start in one go                                                                                 |
| `ls -l /etc/systemd/system/X.service`     | After `mask`, you see it linked to `/dev/null`                                                             |
| `systemctl list-dependencies --reverse X` | Which units depend on `X` (why something starts it)                                                        |
| `systemctl kill X`                        | Send a signal to the service's processes                                                                   |

### Q10: SSH

SSH gives an encrypted login on port 22. The server proves itself with its host key. You prove yourself with a key pair.

| Command                              | What it does                                                     |
| ------------------------------------ | ---------------------------------------------------------------- |
| `ssh user@host`                      | Log in to a remote machine                                       |
| `ssh -p 2222 user@host`              | Use a different port                                             |
| `ssh -i key user@host`               | Use a specific private key                                       |
| `ssh host cmd`                       | Run one command remotely and come back                           |
| `ssh-keygen -t ed25519 -C "comment"` | Create a key pair                                                |
| `ssh-copy-id user@host`              | Install your public key on the server (`~/.ssh/authorized_keys`) |
| `ssh-agent`, `ssh-add`               | Keep a decrypted key in memory for the session                   |
| `scp file user@host:path`            | Copy a file over SSH                                             |
| `sftp user@host`                     | Interactive file transfer over SSH                               |
| `rsync -e ssh src host:dst`          | Copy only what changed, over SSH                                 |
| `ssh -L 8080:localhost:80 host`      | Local port forward                                               |
| `ssh -R 9000:localhost:3000 host`    | Remote port forward                                              |
| `ssh -D 1080 host`                   | Dynamic forward (a SOCKS proxy)                                  |
| `ssh -J bastion target`              | Jump through a bastion host                                      |
| `ssh -v host`                        | Verbose output to debug a failed login                           |
| `ssh-keygen -R host`                 | Remove an old entry from `known_hosts` (after a host key change) |
| `sudo sshd -T`                       | Show the server's effective settings                             |
| `sudo sshd -t`                       | Check the server config for errors                               |
| `systemctl status ssh`               | Is the server running? (the Ubuntu service is `ssh`)             |
| `journalctl -u ssh`                  | SSH server logs                                                  |

### Q11: Hard link vs symlink

A hard link is another name for the same inode. A symlink is a small file that contains a path.

| Command                 | What it does                                              |
| ----------------------- | --------------------------------------------------------- |
| `ln a b`                | Make a hard link `b` to the file `a`                      |
| `ln -s a b`             | Make a symbolic link `b` that points to `a`               |
| `ls -li`                | Show inode numbers. Hard links share the same number      |
| `ls -l`                 | A symlink shows `b -> a`                                  |
| `stat file`             | Shows the inode and the link count                        |
| `readlink b`            | Show where a symlink points                               |
| `readlink -f b`         | Show the final absolute path, following every link        |
| `find . -type l`        | List symlinks                                             |
| `find . -xtype l`       | List broken symlinks                                      |
| `find / -samefile f`    | Find every name that shares the inode of `f`              |
| `find / -inum N`        | Find files by inode number                                |
| `df -i`                 | Inode usage per filesystem (a disk can run out of inodes) |
| `cp -P`, `cp -l`        | Copy a link as a link, make hard links instead of copies  |
| `rsync --link-dest=DIR` | Backups that hard-link unchanged files                    |

### Q12: Licenses (Apache vs GPL)

No commands. Know the ideas: permissive vs copyleft, and that the GPL obligation is triggered by distribution.

### Q13: Code of conduct

No commands. Know the reasons: shared expectations, inclusion, a fair process, protection for maintainers.

### Q14: Containers vs virtual machines

A container is an isolated process using the host's kernel. A VM has its own kernel on virtual hardware.

| Command                        | What it does                                                                              |
| ------------------------------ | ----------------------------------------------------------------------------------------- |
| `uname -r`                     | Inside a container this shows the host's kernel. Inside a VM it shows the VM's own kernel |
| `docker run img`               | Start a container                                                                         |
| `docker run -e NAME=value img` | Start one with an environment variable                                                    |
| `docker stats`                 | Live CPU and memory use per container                                                     |
| `docker inspect c`             | Details of a container, including its limits                                              |
| `lxc launch image --vm`        | LXD can start either a system container or a real VM (with `--vm`)                        |
| `time cmd`                     | Time a command. A container starts in about the time of a process, a VM takes longer      |

### Q15: Cloud instances

An instance in the cloud is a VM. These commands help you see what you are on and how it was set up.

| Command                                | What it does                                                  |
| -------------------------------------- | ------------------------------------------------------------- |
| `uname -r`                             | The kernel you are running                                    |
| `lscpu`                                | CPU details. A `Hypervisor vendor` line means you are in a VM |
| `sudo dmidecode -t system`             | Hardware details the VM reports (often names the cloud)       |
| `systemd-detect-virt`                  | Prints `kvm`, `docker`, `wsl`, `none` and so on               |
| `cloud-init status --wait`             | Wait for first-boot setup to finish                           |
| `cloud-init status --long`             | Detail of that setup                                          |
| `cloud-init analyze show`              | How long each setup stage took                                |
| `cloud-init collect-logs`              | Bundle logs for debugging                                     |
| `cloud-init schema --config-file file` | Check a cloud-config file                                     |
| `sudo cloud-init clean`                | Reset it so it runs again on next boot                        |
| `journalctl -u cloud-init`             | Setup logs                                                    |

### Q16: deb/rpm vs Snap/Flatpak

Debian packages and RPMs use the system's shared libraries. Snap and Flatpak bundle their own and run in a sandbox.

| Command                    | What it does                                               |
| -------------------------- | ---------------------------------------------------------- |
| `dpkg -i file.deb`         | Install a `.deb` file (does not fetch dependencies)        |
| `dpkg -I file.deb`         | Show a `.deb` file's information                           |
| `dpkg -c file.deb`         | List the files inside a `.deb`                             |
| `ar t file.deb`            | A `.deb` is an `ar` archive. This lists its parts          |
| `rpm -i file.rpm`          | Install an RPM (Red Hat family)                            |
| `dnf install pkg`          | Red Hat family package manager, like `apt`                 |
| `snap install name`        | Install a snap                                             |
| `snap list`                | Installed snaps                                            |
| `snap refresh --hold`      | Postpone automatic snap updates                            |
| `snap revert name`         | Go back to the previous snap version                       |
| `snap connect`             | Give a snap access to something (an interface)             |
| `flatpak install app`      | Install a Flatpak app                                      |
| `flatpak update`           | Update Flatpak apps                                        |
| `sudo apt update`          | Refresh the list of available packages                     |
| `apt list --upgradable`    | Packages that can be upgraded                              |
| `sudo apt upgrade`         | Install newer versions (never removes packages)            |
| `sudo apt full-upgrade`    | Upgrade, and add or remove packages if needed              |
| `sudo apt install pkg`     | Install a package and its dependencies                     |
| `sudo apt remove pkg`      | Remove the program, keep its config files                  |
| `sudo apt purge pkg`       | Remove the program and its config files                    |
| `sudo apt autoremove`      | Remove dependencies nobody needs now                       |
| `apt search word`          | Search for packages                                        |
| `apt show pkg`             | Describe a package                                         |
| `apt policy pkg`           | Which version is installed, which is available, from where |
| `sudo apt clean`           | Delete downloaded package files                            |
| `sudo apt -f install`      | Fix broken dependencies                                    |
| `sudo dpkg --configure -a` | Finish a half-done install                                 |
| `sudo apt-mark hold pkg`   | Stop one package from being upgraded                       |
| `dpkg -l`                  | List installed packages                                    |
| `dpkg -L pkg`              | Files a package installed                                  |
| `dpkg -S /path/file`       | Which package owns this file                               |
| `dpkg -s pkg`              | Status of a package                                        |
| `sudo dpkg -r pkg`         | Remove a package (low level)                               |
| `dpkg -P pkg`              | Purge a package (low level)                                |

### Q17: WSL (run these in Windows PowerShell, not in Linux)

Say honestly whether you have used it. WSL 2 is a real Linux kernel in a light VM that Windows manages.

| Command                          | What it does                                         |
| -------------------------------- | ---------------------------------------------------- |
| `wsl --install`                  | Install WSL and a default Ubuntu                     |
| `wsl --list --verbose`           | Your distributions, whether running, and WSL version |
| `wsl --set-version <distro> 2`   | Convert a distribution to WSL 2                      |
| `wsl --shutdown`                 | Stop the whole WSL VM                                |
| `wsl --terminate <distro>`       | Stop one distribution                                |
| `wsl --export <distro> file.tar` | Back up a distribution to a file                     |
| `wsl --unregister <distro>`      | Delete a distribution (this erases its files)        |
| `wsl`                            | Open a Linux shell                                   |
| `wsl ls -l`                      | Run a Linux command straight from Windows            |

### Q18: Real-time kernel

Real-time means predictable, not fast. These commands set and measure that.

| Command                       | What it does                                                      |
| ----------------------------- | ----------------------------------------------------------------- |
| `uname -a`                    | On a real-time kernel the version text mentions `PREEMPT_RT`      |
| `chrt -f 50 cmd`              | Run `cmd` with the SCHED_FIFO policy at priority 50               |
| `chrt -p PID`                 | Show a process's scheduling policy and priority                   |
| `cyclictest`                  | Measure how late timers fire. Read the Max value, not the average |
| `pro enable realtime-kernel`  | Turn it on with Ubuntu Pro                                        |
| `apt install ubuntu-realtime` | From Ubuntu 26.04, per Canonical                                  |

### Q19: OpenStack

Say honestly whether you have used it. These are the everyday client commands. They need credentials, usually loaded from a file that sets environment variables (which links back to Q5).

| Command                                                         | What it does                                           |
| --------------------------------------------------------------- | ------------------------------------------------------ |
| `source admin-openrc`                                           | Load credentials into the shell (the file name varies) |
| `openstack server list`                                         | List instances (Nova)                                  |
| `openstack server create --image I --flavor F --network N name` | Launch an instance                                     |
| `openstack image list`                                          | Images (Glance)                                        |
| `openstack flavor list`                                         | Sizes of instance you can pick                         |
| `openstack network list`                                        | Networks (Neutron)                                     |
| `openstack volume list`                                         | Block storage volumes (Cinder)                         |
| `openstack token issue`                                         | Check that you can log in (Keystone)                   |

### Q20: FIPS

Say honestly whether you have used it. On Ubuntu, FIPS comes through Ubuntu Pro.

| Command                             | What it does                                                                            |
| ----------------------------------- | --------------------------------------------------------------------------------------- |
| `sudo pro attach TOKEN`             | Attach this machine to an Ubuntu Pro subscription                                       |
| `pro status`                        | Which Pro services are enabled                                                          |
| `sudo pro enable fips`              | Turn on FIPS mode (needs a reboot). `fips-updates` is the variant with security updates |
| `cat /proc/sys/crypto/fips_enabled` | `1` means FIPS mode is on                                                               |
| `cat /proc/cmdline`                 | Look for `fips=1` among the boot options                                                |
| `openssl list -providers`           | Which OpenSSL providers are active                                                      |

---

## Part E: Supporting topics

These come from the syllabus topics around the 20 questions. They are the tools you would reach for while explaining an answer.

### Processes and signals (fork, exec, wait)

Supports Q2, Q5, Q7 and Q9.

| Command                                             | What it does                                               |
| --------------------------------------------------- | ---------------------------------------------------------- |
| `ps aux`                                            | Every process, with user, CPU and memory                   |
| `ps -ef`                                            | Every process, with parent PID (PPID)                      |
| `ps -o pid,ppid,comm -t $(tty)`                     | Processes in this terminal with their parents              |
| `ps -p PID -o pid,ppid,stat,etime,time,rss,vsz,cmd` | Chosen columns for one process                             |
| `top`, `htop`                                       | Live view of processes                                     |
| `pgrep -a name`                                     | Find PIDs by name, and show the command                    |
| `kill PID`                                          | Send SIGTERM (a polite "please stop")                      |
| `kill -TERM PID`                                    | Same, written out                                          |
| `kill -9 PID`                                       | Send SIGKILL (cannot be caught, last resort)               |
| `kill -STOP PID`, `kill -CONT PID`                  | Pause and resume                                           |
| `kill -l`                                           | List all signal names                                      |
| `pkill name`, `killall name`                        | Signal processes by name                                   |
| `jobs`, `fg %1`, `bg %1`                            | List, bring forward, and resume in the background          |
| `sleep 60 &`                                        | Run in the background and give the prompt back             |
| `nohup cmd &`                                       | Keep running after you log out                             |
| `tmux`, `screen`                                    | Sessions that survive disconnects                          |
| `nice -n 10 cmd`                                    | Start with lower priority                                  |
| `renice -n 5 -p PID`                                | Change the priority of a running process                   |
| `ls -l /proc/PID/fd`                                | Open files of a process (0, 1, 2 are input, output, error) |
| `ss -tlnp`                                          | Listening TCP ports and the process using each             |

### Files and text tools

Supports Q7 and Q11.

| Command                                                          | What it does                                                                                                 |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `pwd`                                                            | Print the current folder                                                                                     |
| `cd dir`, `cd ..`, `cd ~`, `cd -`                                | Go to a folder, up one, home, and back to the previous one                                                   |
| `ls -l`                                                          | Long listing (permissions, owner, size, date)                                                                |
| `ls -a`                                                          | Include hidden files (names starting with a dot)                                                             |
| `ls -lh`                                                         | Sizes in KB, MB                                                                                              |
| `ls -ltr`                                                        | Oldest first, newest last                                                                                    |
| `ls -ld dir`                                                     | Details of the folder itself, not its contents                                                               |
| `touch f`                                                        | Create an empty file, or update its time                                                                     |
| `mkdir -p a/b`                                                   | Make a folder and any missing parents                                                                        |
| `rmdir d`                                                        | Remove an empty folder                                                                                       |
| `cp a b`, `cp -r d1 d2`, `cp -a`                                 | Copy a file, a folder, and everything with its attributes                                                    |
| `mv a b`                                                         | Move or rename                                                                                               |
| `rm f`, `rm -r d`                                                | Delete a file, delete a folder and its contents                                                              |
| `rm -rf`                                                         | Force delete with no questions. Check the path twice                                                         |
| `cat f`, `cat -n f`                                              | Print a file, with line numbers                                                                              |
| `less f`                                                         | Page through a file (`q` quits)                                                                              |
| `head -n 5 f`, `tail -n 5 f`                                     | First and last lines                                                                                         |
| `tail -f f`                                                      | Follow a file as it grows (logs)                                                                             |
| `wc -l f`                                                        | Count lines                                                                                                  |
| `file f`                                                         | Say what kind of file this is                                                                                |
| `stat f`                                                         | Size, permissions, inode, times                                                                              |
| `sort -u`, `uniq -c`                                             | Sort and remove duplicates, count repeats                                                                    |
| `cut -d, -f2`                                                    | Take the 2nd comma-separated field                                                                           |
| `tr 'a-z' 'A-Z'`                                                 | Swap characters (here to upper case)                                                                         |
| `sed 's/a/b/g'`                                                  | Replace text                                                                                                 |
| `awk '{print $1}'`                                               | Print the first column                                                                                       |
| `tee file`                                                       | Write to the screen and to a file                                                                            |
| `grep text f`                                                    | Lines containing `text`                                                                                      |
| `grep -r`, `grep -i`, `grep -v`, `grep -l`, `grep -F`            | Search folders too, ignore case, show non-matching lines, show only file names, treat the text as plain text |
| `find . -name '*.log'`                                           | Find files by name                                                                                           |
| `find . -type f -mtime -1`                                       | Files changed in the last day                                                                                |
| `find . -name '*.tmp' -exec rm {} \;`                            | Run a command on every match                                                                                 |
| `find ... -print0 \| xargs -0 cmd`                               | Safely pass found names to a command                                                                         |
| `awk '{print $1}' log \| sort \| uniq -c \| sort -rn \| head -5` | The classic "top 5" pipeline                                                                                 |

### Users, groups and permissions

Supports Q7.

| Command                                                   | What it does                                                       |
| --------------------------------------------------------- | ------------------------------------------------------------------ |
| `whoami`                                                  | Who am I                                                           |
| `id`                                                      | My user ID and groups                                              |
| `groups`                                                  | My groups                                                          |
| `sudo useradd -m -s /bin/bash asha`                       | Create a user with a home folder and bash                          |
| `sudo passwd asha`                                        | Set a password                                                     |
| `sudo usermod -aG docker asha`                            | Add to a group (`-a` is essential, or it replaces all groups)      |
| `sudo usermod -L asha`                                    | Lock an account                                                    |
| `sudo userdel -r asha`                                    | Delete a user and their home folder                                |
| `su - asha`                                               | Become another user with their full environment                    |
| `sudo ls /root`                                           | Run one command as root                                            |
| `sudo visudo`                                             | Edit sudo rules safely                                             |
| `chmod u+x f`, `chmod g-w f`, `chmod o= f`, `chmod a+r f` | Change permissions with letters (u user, g group, o others, a all) |
| `chmod 755 f`, `chmod 640 f`                              | Change permissions with numbers (r=4, w=2, x=1)                    |
| `chmod -R`                                                | Apply to a whole folder tree                                       |
| `sudo chown asha:devs f`                                  | Change owner and group                                             |
| `chgrp devs f`                                            | Change group                                                       |
| `chmod 2770 dir`                                          | Set the setgid bit, so new files inherit the folder's group        |
| `umask 027`                                               | Set the default permissions removed from new files                 |
| `setfacl -m u:asha:r f`                                   | Give one user extra access                                         |
| `setfacl -x u:asha f`, `setfacl -b f`                     | Remove one entry, or all entries                                   |
| `getfacl f`                                               | Show access control lists                                          |

### Storage and filesystems

Supports Q11 (inodes).

| Command                                          | What it does                                       |
| ------------------------------------------------ | -------------------------------------------------- |
| `lsblk`, `lsblk -f`                              | Disks and partitions, and their filesystems        |
| `blkid`                                          | UUIDs and filesystem types                         |
| `sudo file -s /dev/X`                            | Does this disk hold a filesystem?                  |
| `sudo mkfs -t ext4 /dev/X`                       | Make a filesystem (erases the disk)                |
| `sudo mount /dev/X /data`                        | Attach it to a folder                              |
| `sudo umount /data`                              | Detach it                                          |
| `sudo mount -a`                                  | Mount everything in `/etc/fstab` (also tests it)   |
| `df -h`                                          | Free space per filesystem                          |
| `df -i`                                          | Free inodes per filesystem                         |
| `du -sh dir`                                     | Total size of a folder                             |
| `du -h --max-depth=1 /`                          | Size of each folder one level down                 |
| `sudo lsof +L1`                                  | Deleted files still held open (space not freed)    |
| `sudo growpart /dev/X 1`                         | Grow a partition                                   |
| `sudo resize2fs /dev/X`, `sudo xfs_growfs /data` | Grow an ext4 or an XFS filesystem                  |
| `pvcreate`, `vgcreate`, `lvcreate`               | LVM: physical volume, volume group, logical volume |
| `fsck`                                           | Check and repair a filesystem (unmounted)          |

### Boot process and the filesystem layout

Supports Q8.

| Command                    | What it does                        |
| -------------------------- | ----------------------------------- |
| `uname -r`                 | Current kernel                      |
| `cat /proc/cmdline`        | Options the kernel was started with |
| `dmesg`                    | Kernel messages from boot           |
| `journalctl -b`            | All logs since this boot            |
| `systemd-analyze`          | Boot time                           |
| `sudo update-grub`         | Regenerate the GRUB menu            |
| `sudo update-initramfs -u` | Rebuild the initial RAM disk        |
| `findmnt`                  | Tree of mounted filesystems         |
| `type -a cmd`              | Every place a command name is found |

### PATH and finding commands

Supports Q5 and Q7.

| Command                         | What it does                                |
| ------------------------------- | ------------------------------------------- |
| `echo $PATH`                    | The folders searched for commands, in order |
| `which cmd`                     | Where the shell finds `cmd`                 |
| `type -a cmd`                   | Every match, including aliases and builtins |
| `export PATH="$PATH:$HOME/bin"` | Add a folder at the end                     |
| `export PATH="$HOME/bin:$PATH"` | Add a folder at the front (it wins)         |

### Shell scripting

Supports Q7.

| Command                      | What it does                                         |
| ---------------------------- | ---------------------------------------------------- |
| `bash s.sh`                  | Run in a new bash. Needs read permission only        |
| `./s.sh`                     | Run directly. Needs the execute bit and a shebang    |
| `source s.sh`                | Run inside the current shell                         |
| `bash -n s.sh`               | Check the syntax, run nothing                        |
| `bash -x s.sh`               | Show each command as it runs                         |
| `set -euo pipefail`          | Stop on errors, undefined variables and failed pipes |
| `echo $?`                    | Exit status of the last command (0 is success)       |
| `if`, `for`, `while`, `case` | Control flow keywords of the shell                   |

### Monitoring and hardware

Supports Q3 and Q4.

| Command                       | What it does                     |
| ----------------------------- | -------------------------------- |
| `uptime`                      | Load averages                    |
| `top`, `htop`                 | Live view of processes           |
| `vmstat 1`                    | Memory, swap and CPU each second |
| `iostat -x 1`                 | Disk activity and waits          |
| `mpstat`                      | CPU per core                     |
| `sar`                         | Historical performance data      |
| `ps aux --sort=-%mem \| head` | Processes using the most memory  |
| `lscpu`                       | CPU details                      |
| `uname -m`                    | CPU architecture                 |
| `lspci`, `lsusb`              | PCI and USB devices              |
| `sudo lshw`, `sudo dmidecode` | Hardware inventory               |

### Networking basics

Supports Q10.

| Command                                     | What it does                         |
| ------------------------------------------- | ------------------------------------ |
| `ip addr`                                   | IP addresses                         |
| `ip route`                                  | Routes (the default gateway)         |
| `ip link`                                   | Network interfaces                   |
| `ss -tlnp`                                  | Listening TCP ports and processes    |
| `ping host`                                 | Can I reach it?                      |
| `traceroute host`                           | The path packets take                |
| `dig example.com`, `dig +short example.com` | DNS lookup                           |
| `resolvectl status`                         | DNS settings                         |
| `curl -v https://example.com`               | Make a web request and show detail   |
| `nc -zv host 22`                            | Is that port open?                   |
| `sudo tcpdump -i eth0 port 80`              | Capture network packets              |
| `sudo ufw status`                           | Firewall rules                       |
| `sudo netplan try`, `sudo netplan apply`    | Test and apply Ubuntu network config |

### Vim essentials

Lost? Press Esc.

| Command         | What it does                      |
| --------------- | --------------------------------- |
| `vim f`         | Open a file                       |
| `i`             | Insert mode (type text)           |
| `Esc`           | Back to normal mode               |
| `:w`            | Save                              |
| `:q`            | Quit                              |
| `:wq`           | Save and quit                     |
| `:q!`           | Quit and throw away changes       |
| `dd`, `yy`, `p` | Delete a line, copy a line, paste |
| `u`             | Undo                              |
| `/text`, `n`    | Search, next match                |
| `:%s/a/b/g`     | Replace in the whole file         |
| `sudoedit f`    | Edit a root-owned file properly   |

---

## Part F: A to Z index

Find a command, see what it is for, and see which section uses it. Labels such as Q10 mean the question. The others are the supporting topics in Part E.

| Command               | What it is for                      | Where                                                                        |
| --------------------- | ----------------------------------- | ---------------------------------------------------------------------------- |
| `apt`                 | Ubuntu package manager              | Q1, Q16, Q18                                                                 |
| `apt-mark`            | Hold packages                       | Q16                                                                          |
| `ar`                  | Archive tool                        | Q16                                                                          |
| `awk`                 | Column processing                   | Files                                                                        |
| `bash`                | The shell program                   | Q5, Q7, Scripting                                                            |
| `bg`                  | Resume in background                | Processes                                                                    |
| `blkid`               | Filesystem IDs                      | Storage                                                                      |
| `case`                | Shell keyword                       | Scripting                                                                    |
| `cat`                 | Print a file                        | Q3, Q4, Q5, Q20, Files, Boot                                                 |
| `cd`                  | Change folder                       | Q1, Files                                                                    |
| `chgrp`               | Change group                        | Users                                                                        |
| `chmod`               | Change permissions                  | Q7, Users                                                                    |
| `chown`               | Change owner                        | Users                                                                        |
| `chrt`                | Scheduling policy                   | Q18                                                                          |
| `cloud-init`          | First-boot setup                    | Q15                                                                          |
| `cp`                  | Copy                                | Q11, Files                                                                   |
| `crontab`             | Scheduled jobs                      | Q8                                                                           |
| `curl`                | Web requests                        | Networking                                                                   |
| `cut`                 | Cut columns                         | Files                                                                        |
| `cyclictest`          | Latency test                        | Q18                                                                          |
| `df`                  | Disk space / inodes                 | Q11, Storage                                                                 |
| `dig`                 | DNS lookup                          | Networking                                                                   |
| `dmesg`               | Kernel messages                     | Q7, Boot                                                                     |
| `dmidecode`           | Hardware info                       | Q15, Monitoring                                                              |
| `dnf`                 | Red Hat package manager             | Q16                                                                          |
| `docker`              | Containers                          | Q5, Q14                                                                      |
| `dpkg`                | Low-level .deb tool                 | Q16                                                                          |
| `du`                  | Folder size                         | Storage                                                                      |
| `echo`                | Print text                          | Q2, Q5, PATH, Scripting                                                      |
| `env`                 | Show or set environment             | Q5                                                                           |
| `exec`                | Replace the shell with a program    | Q2                                                                           |
| `export`              | Pass a variable to children         | Q5, PATH                                                                     |
| `fg`                  | Bring job forward                   | Processes                                                                    |
| `file`                | Identify a file type                | Q6, Files, Storage                                                           |
| `find`                | Search for files                    | Q1, Q11, Files                                                               |
| `findmnt`             | Mount tree                          | Boot                                                                         |
| `flatpak`             | Flatpak apps                        | Q16                                                                          |
| `for`                 | Shell keyword                       | Scripting                                                                    |
| `free`                | Memory and swap use                 | Q3, Q4                                                                       |
| `fsck`                | Repair filesystem                   | Storage                                                                      |
| `gcc`                 | C compiler                          | Q6                                                                           |
| `getfacl`             | Show ACLs                           | Q7, Users                                                                    |
| `git`                 | Version control                     | Q5                                                                           |
| `grep`                | Search text                         | Q1, Files                                                                    |
| `groups`              | My groups                           | Users                                                                        |
| `growpart`            | Grow a partition                    | Storage                                                                      |
| `head`                | First lines                         | Q7, Files                                                                    |
| `hostnamectl`         | Host name                           | Q8                                                                           |
| `htop`                | Live process list                   | Processes, Monitoring                                                        |
| `id`                  | User and groups                     | Users                                                                        |
| `if`                  | Shell keyword                       | Scripting                                                                    |
| `iostat`              | Disk I/O                            | Monitoring                                                                   |
| `ip`                  | Network config                      | Networking                                                                   |
| `jobs`                | Background jobs                     | Processes                                                                    |
| `journalctl`          | Read logs                           | Q1, Q3, Q8, Q10, Q15, Boot                                                   |
| `kill`                | Send a signal                       | Processes                                                                    |
| `killall`             | Signal by name                      | Processes                                                                    |
| `ldconfig`            | Library cache                       | Q6                                                                           |
| `ldd`                 | Libraries a program needs           | Q6                                                                           |
| `less`                | Page through a file                 | Files                                                                        |
| `ln`                  | Make links                          | Q11                                                                          |
| `loginctl`            | Login sessions                      | Q8                                                                           |
| `ls`                  | List files                          | Q1, Q2, Q7, Q9, Q11, Processes, Files, Users                                 |
| `lsblk`               | Disks                               | Storage                                                                      |
| `lscpu`               | CPU details                         | Q15, Monitoring                                                              |
| `lshw`                | Hardware list                       | Monitoring                                                                   |
| `lsmod`               | Loaded kernel modules               | Q2                                                                           |
| `lsof`                | Open files                          | Storage                                                                      |
| `lspci`               | PCI devices                         | Monitoring                                                                   |
| `lsusb`               | USB devices                         | Monitoring                                                                   |
| `lvcreate`            | LVM logical volume                  | Storage                                                                      |
| `lxc`                 | LXD containers and VMs              | Q14                                                                          |
| `mkdir`               | Make folder                         | Files                                                                        |
| `mkfs`                | Make filesystem                     | Storage                                                                      |
| `mount`               | Mounted filesystems / attach a disk | Q7, Storage                                                                  |
| `mpstat`              | Per-CPU stats                       | Monitoring                                                                   |
| `mv`                  | Move or rename                      | Files                                                                        |
| `nc`                  | Port checks                         | Networking                                                                   |
| `netplan`             | Network config                      | Networking                                                                   |
| `nice`                | Start with priority                 | Processes                                                                    |
| `nohup`               | Survive logout                      | Processes                                                                    |
| `openssl`             | Crypto toolkit                      | Q20                                                                          |
| `openstack`           | OpenStack client                    | Q19                                                                          |
| `passwd`              | Set password                        | Users                                                                        |
| `pgrep`               | Find PIDs by name                   | Processes                                                                    |
| `ping`                | Reachability                        | Networking                                                                   |
| `pkill`               | Signal by name                      | Processes                                                                    |
| `printenv`            | Print variables                     | Q5                                                                           |
| `pro`                 | Ubuntu Pro client                   | Q18, Q20                                                                     |
| `ps`                  | List processes                      | Q2, Q3, Q5, Processes, Monitoring                                            |
| `pvcreate`            | LVM physical volume                 | Storage                                                                      |
| `pwd`                 | Show current folder                 | Q1, Files                                                                    |
| `read`                | Read a line into a variable         | Q2                                                                           |
| `readelf`             | Inspect program files               | Q6                                                                           |
| `readlink`            | Where a link points                 | Q11                                                                          |
| `renice`              | Change priority                     | Processes                                                                    |
| `resize2fs`           | Grow ext4                           | Storage                                                                      |
| `resolvectl`          | DNS settings                        | Networking                                                                   |
| `rm`                  | Delete                              | Files                                                                        |
| `rmdir`               | Remove empty folder                 | Files                                                                        |
| `rpm`                 | RPM tool                            | Q16                                                                          |
| `rsync`               | Efficient copy                      | Q10, Q11                                                                     |
| `sar`                 | Performance history                 | Monitoring                                                                   |
| `scp`                 | Copy over SSH                       | Q10                                                                          |
| `screen`              | Terminal sessions                   | Processes                                                                    |
| `sed`                 | Replace text                        | Q7, Files                                                                    |
| `set`                 | Shell variables and options         | Q5, Scripting                                                                |
| `setfacl`             | Set ACLs                            | Users                                                                        |
| `sftp`                | File transfer over SSH              | Q10                                                                          |
| `sleep`               | Wait for some seconds               | Processes                                                                    |
| `snap`                | Snap packages                       | Q1, Q16                                                                      |
| `sort`                | Sort lines                          | Files                                                                        |
| `source`              | Run a file in this shell            | Q5, Q19, Scripting                                                           |
| `ss`                  | Sockets and ports                   | Processes, Networking                                                        |
| `ssh`                 | Remote login                        | Q1, Q10                                                                      |
| `ssh-add`             | Load a key                          | Q10                                                                          |
| `ssh-agent`           | Hold keys in memory                 | Q10                                                                          |
| `ssh-copy-id`         | Install a public key                | Q10                                                                          |
| `ssh-keygen`          | Make SSH keys                       | Q10                                                                          |
| `sshd`                | SSH server                          | Q10                                                                          |
| `stat`                | File details                        | Q11, Files                                                                   |
| `strace`              | Trace system calls                  | Q2, Q6                                                                       |
| `su`                  | Become another user                 | Users                                                                        |
| `sudo`                | Run as administrator                | Q1, Q5, Q6, Q10, Q15, Q16, Q20, Users, Storage, Boot, Monitoring, Networking |
| `sudoedit`            | Edit as root safely                 | Vim                                                                          |
| `swapon`              | Swap areas                          | Q3                                                                           |
| `sysctl`              | Kernel settings                     | Q3                                                                           |
| `systemctl`           | Control services                    | Q1, Q5, Q8, Q9, Q10                                                          |
| `systemd-analyze`     | Boot timing                         | Q8, Boot                                                                     |
| `systemd-detect-virt` | Detect VM or container              | Q15                                                                          |
| `tail`                | Last lines                          | Files                                                                        |
| `tcpdump`             | Capture packets                     | Networking                                                                   |
| `tee`                 | Write to screen and file            | Files                                                                        |
| `time`                | Time a command                      | Q14                                                                          |
| `timedatectl`         | Time settings                       | Q8                                                                           |
| `tmux`                | Terminal sessions                   | Processes                                                                    |
| `top`                 | Live process list                   | Q3, Q4, Processes, Monitoring                                                |
| `touch`               | Create or touch a file              | Files                                                                        |
| `tr`                  | Swap characters                     | Files                                                                        |
| `traceroute`          | Path to host                        | Networking                                                                   |
| `type`                | How the shell sees a name           | Q2, Boot, PATH                                                               |
| `ufw`                 | Firewall                            | Networking                                                                   |
| `umask`               | Default permission mask             | Users                                                                        |
| `umount`              | Detach filesystem                   | Storage                                                                      |
| `uname`               | Kernel and system info              | Q2, Q14, Q15, Q18, Boot, Monitoring                                          |
| `uniq`                | Collapse duplicates                 | Files                                                                        |
| `unset`               | Remove a variable                   | Q5                                                                           |
| `update-grub`         | Rebuild GRUB menu                   | Boot                                                                         |
| `update-initramfs`    | Rebuild initramfs                   | Boot                                                                         |
| `uptime`              | Load average                        | Monitoring                                                                   |
| `useradd`             | Create user                         | Users                                                                        |
| `userdel`             | Delete user                         | Users                                                                        |
| `usermod`             | Modify user                         | Users                                                                        |
| `vgcreate`            | LVM volume group                    | Storage                                                                      |
| `vim`                 | Text editor                         | Vim                                                                          |
| `visudo`              | Edit sudo rules                     | Users                                                                        |
| `vmstat`              | Memory and CPU per second           | Q3, Q4, Monitoring                                                           |
| `wait`                | Wait for background jobs            | Q2                                                                           |
| `wc`                  | Count lines and words               | Files                                                                        |
| `which`               | Locate a command                    | PATH                                                                         |
| `while`               | Shell keyword                       | Scripting                                                                    |
| `whoami`              | Current user                        | Users                                                                        |
| `wsl`                 | Windows Subsystem for Linux         | Q17                                                                          |
| `xfs_growfs`          | Grow XFS                            | Storage                                                                      |
