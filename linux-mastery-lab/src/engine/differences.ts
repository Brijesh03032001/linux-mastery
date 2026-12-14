// "What differs from real Linux": shown in the terminal drawer and mirrored at the end of
// docs/ACCURACY.md. Keep the two in step.

export interface Difference {
  topic: string
  text: string
}

export const SIM_DIFFERENCES: Difference[] = [
  {
    topic: 'Nothing really runs',
    text: 'The shell is a deterministic model written in TypeScript, running in a Web Worker in your browser. No real program, kernel or network is involved.',
  },
  {
    topic: 'The system',
    text: 'It models Ubuntu 22.04 LTS (bash 5.1, GNU coreutils 8.32, systemd 249, util-linux 2.37, OpenSSH 8.9) with only the files, users, services and packages a lab needs. Package file lists are abbreviated.',
  },
  {
    topic: 'Passwords',
    text: '`sudo`, `su` and `newgrp` never ask for a password. Real Ubuntu asks for your password (sudo) or the target user’s password (su).',
  },
  {
    topic: 'Time',
    text: 'The clock is simulated: it moves two seconds per command, and `sleep` jumps it forward. Dates and uptimes are illustrative.',
  },
  {
    topic: 'Programs and scripts',
    text: 'bash, sh and `env bash` scripts run line by line in the same shell model; python3 or perl scripts are not run. Compound commands are limited to `if` and `for`; `while`, `case`, functions, subshells, here-documents and `$(( ))` print a (simulated) note. `sh` behaves like bash, not dash. `set -e`, `-u` and `-x` are accepted but have no effect.',
  },
  {
    topic: 'Interactive programs',
    text: 'Editors (nano, vim) open the Files panel; less and more print the whole file; top, htop and watch are not modelled; `tail -f` and `journalctl -f` print and stop; `fg` is not modelled. An unfinished quote reports the error `bash -c` gives instead of a `>` continuation prompt.',
  },
  {
    topic: 'History',
    text: 'Up and Down recall earlier lines and `history` lists them (ignoring lines that start with a space), but history expansion (`!!`, `!n`) is off.',
  },
  {
    topic: 'Permissions',
    text: 'Owner/group/other bits, setuid/setgid/sticky, directory traversal, root rules, noexec mounts and login-time group lists are modelled. ACLs, capabilities, AppArmor/SELinux and fs.protected_* are not, and `rm` does not stop to ask (it notes where it would have).',
  },
  {
    topic: 'Processes',
    text: 'Processes are table entries with fixed, illustrative CPU and memory figures. Signals terminate, stop and continue them, and some lab programs catch SIGTERM.',
  },
  {
    topic: 'systemd',
    text: 'Unit files, enable/disable (with Also=), mask/unmask, daemon-reload, socket and path triggers, and start checks for nginx and sshd are modelled. Timers, drop-ins, templates, aliases, ordering and restart policies are not. `systemctl status` omits the Tasks, Memory, CPU and CGroup lines; `list-units` shows only this lab’s units.',
  },
  {
    topic: 'Networking',
    text: 'There is no network: ssh, scp, curl, ping and `apt install` do not connect anywhere. The SSH labs work on server-side state (sshd, ~/.ssh, authorized_keys, known_hosts).',
  },
  {
    topic: 'Packages',
    text: 'apt and dpkg answer queries (list, show, policy, -l, -L, -S, -s) from a fixed package database. Installing or removing packages is not modelled; `apt clean` empties the download cache.',
  },
  {
    topic: 'Storage',
    text: 'Usage is computed from file sizes rounded up to 4 KiB, and large files are modelled by size only. Part of each root filesystem is system data not listed file by file (du says so). Block devices, partitions, LVM and mkfs are not modelled; swap files can be created, formatted and enabled.',
  },
  {
    topic: 'Files panel',
    text: 'Saving writes through symlinks, like nano. If you lack permission but are in the sudo group it saves as root and keeps the owner and mode, like sudoedit.',
  },
  {
    topic: 'Startup files and defaults',
    text: 'Login shells read ~/.profile (which reads ~/.bashrc). /etc/profile and /etc/bash.bashrc are not read, and ~/.bashrc is a simplified copy holding Ubuntu’s default aliases. The umask is 022 for everyone.',
  },
  {
    topic: 'Unmodelled commands',
    text: 'Ubuntu’s command-not-found helper is not modelled, so unknown names give bash’s plain `command not found`. Real commands this shell does not model print a note marked (simulated) instead of pretending.',
  },
]
