// The base image every lab starts from: an Ubuntu 22.04 LTS cloud server, plus package presets
// (nginx, apache2, cups, bluez, dos2unix) that labs install. Versions are illustrative.
import { Machine } from './machine'
import { Vfs, newVfsState, ROOT, type Inode } from './vfs'
import type { MachineState, Pkg } from './types'
import { INSTALL_DIR, PROGRAMS } from './commands'
import { normalizeUnit } from './systemd'

export const LAB_START = Date.UTC(2026, 11, 14, 9, 0, 0)
const GiB = 1024 ** 3

export class ImageBuilder {
  constructor(public m: Machine) {}
  get vfs(): Vfs {
    return this.m.vfs
  }
  dir(path: string, mode = 0o755, uid = 0, gid = 0): number {
    const id = this.vfs.ensureDir(path, mode, uid, gid)
    const n = this.vfs.get(id)
    n.mode = mode
    n.uid = uid
    n.gid = gid
    return id
  }
  file(path: string, content: string, mode = 0o644, uid = 0, gid = 0, minutesAgo = 60 * 24 * 30): Inode {
    const slash = path.lastIndexOf('/')
    const dirId = this.vfs.ensureDir(path.slice(0, slash) || '/')
    const name = path.slice(slash + 1)
    const d = this.vfs.get(dirId)
    const existing = d.entries?.get(name)
    if (existing !== undefined) this.vfs.unlinkEntry(dirId, name)
    const n = this.vfs.createIn(dirId, name, 'file', mode, { uid, gid, groups: [gid] })
    n.uid = uid
    n.gid = gid
    n.mode = mode
    this.vfs.setContent(n, content, ROOT)
    const t = this.m.s.clock - minutesAgo * 60_000
    n.mtime = n.ctime = n.atime = n.btime = t
    return n
  }
  blob(
    path: string,
    size: number,
    mode = 0o644,
    uid = 0,
    gid = 0,
    text = '',
    minutesAgo = 60 * 24 * 30,
  ): Inode {
    const n = this.file(path, '', mode, uid, gid, minutesAgo)
    n.size = size
    n.blob = true
    n.content = text
    return n
  }
  symlink(path: string, target: string, uid = 0, gid = 0): Inode {
    const slash = path.lastIndexOf('/')
    const dirId = this.vfs.ensureDir(path.slice(0, slash) || '/')
    const name = path.slice(slash + 1)
    const d = this.vfs.get(dirId)
    if (d.entries?.has(name)) this.vfs.unlinkEntry(dirId, name)
    const n = this.vfs.createIn(dirId, name, 'symlink', 0o777, { uid, gid, groups: [gid] })
    n.uid = uid
    n.gid = gid
    n.target = target
    n.size = new TextEncoder().encode(target).length
    n.mtime = n.ctime = n.btime = this.m.s.clock - 60 * 24 * 30 * 60_000
    return n
  }
  bin(name: string, dir = INSTALL_DIR[name] ?? '/usr/bin', extra = '', mode = 0o755): Inode {
    const n = this.file(`${dir}/${name}`, `\x7fELF:${name}\n${extra}`, mode)
    n.size = 30000 + ((name.length * 7919) % 120000)
    return n
  }
  dev(path: string, type: 'char' | 'block', major: number, minor: number, mode: number, gid = 0): Inode {
    const n = this.file(path, '', mode, 0, gid)
    n.type = type
    n.rdev = [major, minor]
    n.size = 0
    return n
  }
  mount(
    target: string,
    opts: {
      source: string
      fstype: string
      options: string
      sizeBytes: number
      baseUsedBytes?: number
      devNum: number
      mode?: number
    },
  ): number {
    const mp = this.dir(target)
    const f = this.vfs.newFs({
      fstype: opts.fstype,
      source: opts.source,
      options: opts.options.split(','),
      sizeBytes: opts.sizeBytes,
      baseUsedBytes: opts.baseUsedBytes ?? 0,
      devNum: opts.devNum,
      rootIno: 1,
      firstIno: 2,
      reservedPct: opts.fstype === 'ext4' ? 5 : 0,
    })
    this.vfs.mountOn(mp, f.dev)
    const root = this.vfs.get(f.rootId)
    root.mode = opts.mode ?? 0o755
    return f.rootId
  }
  pkg(p: Partial<Pkg> & { name: string; version: string; description: string }) {
    const existing = this.m.s.packages.findIndex((x) => x.name === p.name)
    const full: Pkg = {
      arch: 'amd64',
      section: 'utils',
      installedSizeKiB: 512,
      files: [],
      suite: 'jammy',
      component: 'main',
      priority: 'optional',
      ...p,
    }
    if (existing >= 0) this.m.s.packages[existing] = full
    else this.m.s.packages.push(full)
  }
  journal(
    ident: string,
    message: string,
    minutesAgo: number,
    opts: { unit?: string; pid?: number; priority?: number; kernel?: boolean } = {},
  ) {
    this.m.s.journal.push({
      time: this.m.s.clock - minutesAgo * 60_000,
      ident,
      message,
      priority: opts.priority ?? 6,
      ...opts,
      ...(ident === 'kernel' ? { kernel: true } : {}),
    })
    this.m.s.journal.sort((a, b) => a.time - b.time)
  }
}

const BIN_PACKAGE: Record<string, string> = {
  bash: 'bash',
  sh: 'dash',
  dash: 'dash',
  rbash: 'bash',
  ls: 'coreutils',
  cat: 'coreutils',
  touch: 'coreutils',
  mkdir: 'coreutils',
  rmdir: 'coreutils',
  rm: 'coreutils',
  cp: 'coreutils',
  mv: 'coreutils',
  ln: 'coreutils',
  chmod: 'coreutils',
  chown: 'coreutils',
  chgrp: 'coreutils',
  stat: 'coreutils',
  readlink: 'coreutils',
  realpath: 'coreutils',
  truncate: 'coreutils',
  tee: 'coreutils',
  head: 'coreutils',
  tail: 'coreutils',
  wc: 'coreutils',
  sort: 'coreutils',
  uniq: 'coreutils',
  cut: 'coreutils',
  tr: 'coreutils',
  nl: 'coreutils',
  od: 'coreutils',
  env: 'coreutils',
  printenv: 'coreutils',
  id: 'coreutils',
  whoami: 'coreutils',
  groups: 'coreutils',
  uname: 'coreutils',
  date: 'coreutils',
  sleep: 'coreutils',
  yes: 'coreutils',
  tty: 'coreutils',
  nproc: 'coreutils',
  true: 'coreutils',
  false: 'coreutils',
  echo: 'coreutils',
  printf: 'coreutils',
  basename: 'coreutils',
  dirname: 'coreutils',
  df: 'coreutils',
  du: 'coreutils',
  seq: 'coreutils',
  nice: 'coreutils',
  grep: 'grep',
  egrep: 'grep',
  fgrep: 'grep',
  sed: 'sed',
  awk: 'mawk',
  mawk: 'mawk',
  find: 'findutils',
  xargs: 'findutils',
  file: 'file',
  less: 'less',
  more: 'util-linux',
  ps: 'procps',
  free: 'procps',
  pgrep: 'procps',
  pkill: 'procps',
  kill: 'procps',
  uptime: 'procps',
  sysctl: 'procps',
  top: 'procps',
  watch: 'procps',
  pidof: 'procps',
  vmstat: 'procps',
  killall: 'psmisc',
  pstree: 'psmisc',
  findmnt: 'util-linux',
  namei: 'util-linux',
  mount: 'mount',
  umount: 'mount',
  swapon: 'mount',
  swapoff: 'mount',
  mkswap: 'util-linux',
  fallocate: 'util-linux',
  chrt: 'util-linux',
  renice: 'bsdutils',
  lsblk: 'util-linux',
  dmesg: 'util-linux',
  su: 'util-linux',
  systemctl: 'systemd',
  journalctl: 'systemd',
  hostname: 'hostname',
  sudo: 'sudo',
  which: 'debianutils',
  tar: 'tar',
  gzip: 'gzip',
  diff: 'diffutils',
  useradd: 'passwd',
  usermod: 'passwd',
  groupadd: 'passwd',
  gpasswd: 'passwd',
  passwd: 'passwd',
  newgrp: 'login',
  adduser: 'adduser',
  addgroup: 'adduser',
  getent: 'libc-bin',
  ldd: 'libc-bin',
  apt: 'apt',
  'apt-get': 'apt',
  'apt-cache': 'apt',
  dpkg: 'dpkg',
  'dpkg-query': 'dpkg',
  lsof: 'lsof',
  nano: 'nano',
  vim: 'vim',
  vi: 'vim',
  'vim.tiny': 'vim-tiny',
  ssh: 'openssh-client',
  scp: 'openssh-client',
  'ssh-keygen': 'openssh-client',
  'ssh-copy-id': 'openssh-client',
  sshd: 'openssh-server',
  openssl: 'openssl',
  mesg: 'util-linux',
  clear: 'ncurses-bin',
  ping: 'iputils-ping',
  curl: 'curl',
  wget: 'wget',
  ip: 'iproute2',
  ss: 'iproute2',
  service: 'init-system-helpers',
  man: 'man-db',
  dd: 'coreutils',
  htop: 'htop',
  tsort: 'coreutils',
}

/** Programs only present when a preset installs them. */
const OPTIONAL = new Set([
  'nginx',
  'dos2unix',
  'unix2dos',
  'labbinary',
  'cyclictest',
  'pro',
  'setfacl',
  'getfacl',
  'emacs',
  'rnano',
  'view',
  'editor',
  'sensible-editor',
  'sudoedit',
  'vim.tiny',
  'vi',
])

const BASE_PACKAGES: {
  name: string
  version: string
  section: string
  description: string
  suite?: string
  priority?: string
  component?: string
  size?: number
  homepage?: string
}[] = [
  {
    name: 'adduser',
    version: '3.118ubuntu5',
    section: 'admin',
    description: 'add and remove users and groups',
    priority: 'important',
  },
  {
    name: 'apt',
    version: '2.4.11',
    section: 'admin',
    description: 'commandline package manager',
    suite: 'jammy-updates',
    priority: 'important',
    size: 4156,
  },
  {
    name: 'bash',
    version: '5.1-6ubuntu1.1',
    section: 'shells',
    description: 'GNU Bourne Again SHell',
    suite: 'jammy-updates',
    priority: 'required',
    size: 1864,
    homepage: 'http://tiswww.case.edu/php/chet/bash/bashtop.html',
  },
  {
    name: 'coreutils',
    version: '8.32-4.1ubuntu1.2',
    section: 'utils',
    description: 'GNU core utilities',
    suite: 'jammy-updates',
    priority: 'required',
    size: 7112,
    homepage: 'http://gnu.org/software/coreutils',
  },
  {
    name: 'dash',
    version: '0.5.11+git20210903+057cd650a4ed-3build1',
    section: 'shells',
    description: 'POSIX-compliant shell',
    priority: 'required',
  },
  {
    name: 'dpkg',
    version: '1.21.1ubuntu2.2',
    section: 'admin',
    description: 'Debian package management system',
    suite: 'jammy-updates',
    priority: 'required',
    size: 6732,
  },
  {
    name: 'file',
    version: '1:5.41-3ubuntu0.1',
    section: 'utils',
    description: 'Recognize the type of data in a file using "magic" numbers',
    suite: 'jammy-updates',
    priority: 'standard',
  },
  {
    name: 'findutils',
    version: '4.8.0-1ubuntu3',
    section: 'utils',
    description: 'utilities for finding files--find, xargs',
    priority: 'required',
  },
  {
    name: 'grep',
    version: '3.7-1build1',
    section: 'utils',
    description: 'GNU grep, egrep and fgrep',
    priority: 'required',
  },
  {
    name: 'libc-bin',
    version: '2.35-0ubuntu3.5',
    section: 'libs',
    description: 'GNU C Library: Binaries',
    suite: 'jammy-updates',
    priority: 'required',
  },
  {
    name: 'libc6',
    version: '2.35-0ubuntu3.5',
    section: 'libs',
    description: 'GNU C Library: Shared libraries',
    suite: 'jammy-updates',
    priority: 'required',
    size: 13592,
  },
  {
    name: 'libssl3',
    version: '3.0.2-0ubuntu1.12',
    section: 'libs',
    description: 'Secure Sockets Layer toolkit - shared libraries',
    suite: 'jammy-updates',
    priority: 'important',
    size: 5822,
  },
  {
    name: 'linux-image-5.15.0-91-generic',
    version: '5.15.0-91.101',
    section: 'kernel',
    description: 'Signed kernel image generic',
    suite: 'jammy-updates',
    size: 11720,
  },
  {
    name: 'login',
    version: '1:4.8.1-2ubuntu2.1',
    section: 'admin',
    description: 'system login tools',
    suite: 'jammy-updates',
    priority: 'required',
  },
  {
    name: 'lsof',
    version: '4.93.2+dfsg-1.1build2',
    section: 'utils',
    description: 'utility to list open files',
    priority: 'standard',
  },
  {
    name: 'mawk',
    version: '1.3.4.20200120-3',
    section: 'interpreters',
    description: 'Pattern scanning and text processing language',
    priority: 'required',
  },
  {
    name: 'mount',
    version: '2.37.2-4ubuntu3',
    section: 'admin',
    description: 'tools for mounting and manipulating filesystems',
    priority: 'required',
  },
  {
    name: 'nano',
    version: '6.2-1',
    section: 'editors',
    description: 'small, friendly text editor inspired by Pico',
    priority: 'standard',
  },
  {
    name: 'openssh-client',
    version: '1:8.9p1-3ubuntu0.4',
    section: 'net',
    description: 'secure shell (SSH) client, for secure access to remote machines',
    suite: 'jammy-updates',
    priority: 'standard',
  },
  {
    name: 'openssh-server',
    version: '1:8.9p1-3ubuntu0.4',
    section: 'net',
    description: 'secure shell (SSH) server, for secure access from remote machines',
    suite: 'jammy-updates',
  },
  {
    name: 'openssl',
    version: '3.0.2-0ubuntu1.12',
    section: 'utils',
    description: 'Secure Sockets Layer toolkit - cryptographic utility',
    suite: 'jammy-updates',
    priority: 'important',
  },
  {
    name: 'passwd',
    version: '1:4.8.1-2ubuntu2.1',
    section: 'admin',
    description: 'change and administer password and group data',
    suite: 'jammy-updates',
    priority: 'required',
  },
  {
    name: 'procps',
    version: '2:3.3.17-6ubuntu2',
    section: 'admin',
    description: '/proc file system utilities',
    priority: 'important',
  },
  {
    name: 'psmisc',
    version: '23.4-2build3',
    section: 'admin',
    description: 'utilities that use the proc file system',
    priority: 'important',
  },
  {
    name: 'sed',
    version: '4.8-1ubuntu2',
    section: 'utils',
    description: 'GNU stream editor for filtering/transforming text',
    priority: 'required',
  },
  {
    name: 'sudo',
    version: '1.9.9-1ubuntu2.4',
    section: 'admin',
    description: 'Provide limited super user privileges to specific users',
    suite: 'jammy-updates',
    priority: 'important',
  },
  {
    name: 'systemd',
    version: '249.11-0ubuntu3.11',
    section: 'admin',
    description: 'system and service manager',
    suite: 'jammy-updates',
    priority: 'important',
    size: 12972,
  },
  {
    name: 'util-linux',
    version: '2.37.2-4ubuntu3',
    section: 'utils',
    description: 'miscellaneous system utilities',
    priority: 'required',
    size: 4048,
  },
  {
    name: 'vim',
    version: '2:8.2.3995-1ubuntu2.15',
    section: 'editors',
    description: 'Vi IMproved - enhanced vi editor',
    suite: 'jammy-updates',
  },
]

const SKEL_PROFILE = `# ~/.profile: executed by the command interpreter for login shells.
# This file is not read by bash(1), if ~/.bash_profile or ~/.bash_login
# exists.
# see /usr/share/doc/bash/examples/startup-files for examples.
# the files are located in the bash-doc package.

# the default umask is set in /etc/profile; for setting the umask
# for ssh logins, install and configure the libpam-umask package.
#umask 022

# if running bash
if [ -n "$BASH_VERSION" ]; then
    # include .bashrc if it exists
    if [ -f "$HOME/.bashrc" ]; then
\t. "$HOME/.bashrc"
    fi
fi

# set PATH so it includes user's private bin if it exists
if [ -d "$HOME/bin" ] ; then
    PATH="$HOME/bin:$PATH"
fi

# set PATH so it includes user's private bin if it exists
if [ -d "$HOME/.local/bin" ] ; then
    PATH="$HOME/.local/bin:$PATH"
fi
`

const SKEL_BASHRC = `# ~/.bashrc: executed by bash(1) for non-login shells.
# Simplified for the simulator: the real Ubuntu file also sets history,
# the prompt, colours and completion.

# enable color support of ls and also add handy aliases
alias ls='ls --color=auto'
alias grep='grep --color=auto'
alias fgrep='fgrep --color=auto'
alias egrep='egrep --color=auto'

# some more ls aliases
alias ll='ls -alF'
alias la='ls -A'
alias l='ls -CF'
`

const ROOT_PROFILE = `# ~/.profile: executed by Bourne-compatible login shells.

if [ "$BASH" ]; then
  if [ -f ~/.bashrc ]; then
    . ~/.bashrc
  fi
fi

mesg n 2> /dev/null || true
`

export const SSHD_CONFIG = `
# This is the sshd server system-wide configuration file.  See
# sshd_config(5) for more information.

Include /etc/ssh/sshd_config.d/*.conf

#Port 22
#AddressFamily any
#ListenAddress 0.0.0.0

#PermitRootLogin prohibit-password
#StrictModes yes
#MaxAuthTries 6

#PubkeyAuthentication yes

# Expect .ssh/authorized_keys2 to be disregarded by default in future.
#AuthorizedKeysFile	.ssh/authorized_keys .ssh/authorized_keys2

# To disable tunneled clear text passwords, change to no here!
PasswordAuthentication no
#PermitEmptyPasswords no

KbdInteractiveAuthentication no

UsePAM yes

X11Forwarding yes
PrintMotd no

# Allow client to pass locale environment variables
AcceptEnv LANG LC_*

# override default of no subsystems
Subsystem	sftp	/usr/lib/openssh/sftp-server
`

export const UNITS: Record<string, string> = {
  'ssh.service': `[Unit]
Description=OpenBSD Secure Shell server
Documentation=man:sshd(8) man:sshd_config(5)
After=network.target auditd.service
ConditionPathExists=!/etc/ssh/sshd_not_to_be_run

[Service]
EnvironmentFile=-/etc/default/ssh
ExecStartPre=/usr/sbin/sshd -t
ExecStart=/usr/sbin/sshd -D $SSHD_OPTS
ExecReload=/usr/sbin/sshd -t
ExecReload=/bin/kill -HUP $MAINPID
KillMode=process
Restart=on-failure
RestartPreventExitStatus=255
Type=notify
RuntimeDirectory=sshd
RuntimeDirectoryMode=0755

[Install]
WantedBy=multi-user.target
Alias=sshd.service
`,
  'cron.service': `[Unit]
Description=Regular background program processing daemon
Documentation=man:cron(8)
After=remote-fs.target nss-user-lookup.target

[Service]
EnvironmentFile=-/etc/default/cron
ExecStart=/usr/sbin/cron -f -P $EXTRA_OPTS
IgnoreSIGPIPE=false
KillMode=process
Restart=on-failure

[Install]
WantedBy=multi-user.target
`,
  'rsyslog.service': `[Unit]
Description=System Logging Service
Requires=syslog.socket
Documentation=man:rsyslogd(8)
Documentation=man:rsyslog.conf(5)
Documentation=https://www.rsyslog.com/doc/

[Service]
Type=notify
ExecStart=/usr/sbin/rsyslogd -n -iNONE
StandardOutput=null
Restart=on-failure

[Install]
WantedBy=multi-user.target
Alias=syslog.service
`,
  'multi-user.target': `[Unit]
Description=Multi-User System
Documentation=man:systemd.special(7)
Requires=basic.target
Conflicts=rescue.service rescue.target
After=basic.target rescue.service rescue.target
AllowIsolate=yes
`,
  'nginx.service': `# Stop dance for nginx
# =======================
#
# ExecStop sends SIGSTOP (graceful stop) to the nginx process.
# If, after 5s (--retry QUIT/5) nginx is still running, systemd takes control
# and sends SIGTERM (fast shutdown) to the main process.
# After another 5s (TimeoutStopSec=5), and if nginx is alive, systemd sends
# SIGKILL to all the remaining processes in the process group (KillMode=mixed).
#
# nginx signals reference doc:
# http://nginx.org/en/docs/control.html
#
[Unit]
Description=A high performance web server and a reverse proxy server
Documentation=man:nginx(8)
After=network.target nss-lookup.target

[Service]
Type=forking
PIDFile=/run/nginx.pid
ExecStartPre=/usr/sbin/nginx -t -q -g 'daemon on; master_process on;'
ExecStart=/usr/sbin/nginx -g 'daemon on; master_process on;'
ExecReload=/usr/sbin/nginx -g 'daemon on; master_process on;' -s reload
ExecStop=-/sbin/start-stop-daemon --quiet --stop --retry QUIT/5 --pidfile /run/nginx.pid
TimeoutStopSec=5
KillMode=mixed

[Install]
WantedBy=multi-user.target
`,
  'apache2.service': `[Unit]
Description=The Apache HTTP Server
After=network.target remote-fs.target nss-lookup.target
Documentation=https://httpd.apache.org/docs/2.4/

[Service]
Type=forking
Environment=APACHE_STARTED_BY_SYSTEMD=true
ExecStart=/usr/sbin/apachectl start
ExecStop=/usr/sbin/apachectl graceful-stop
ExecReload=/usr/sbin/apachectl graceful
KillMode=mixed
PrivateTmp=true
Restart=on-abort

[Install]
WantedBy=multi-user.target
`,
  'cups.service': `[Unit]
Description=CUPS Scheduler
Documentation=man:cupsd(8)
After=network.target nss-user-lookup.target nslcd.service
Requires=cups.socket

[Service]
ExecStart=/usr/sbin/cupsd -l
Type=notify
Restart=on-failure

[Install]
Also=cups.socket cups.path
WantedBy=printer.target multi-user.target
`,
  'cups.socket': `[Unit]
Description=CUPS Scheduler
PartOf=cups.service

[Socket]
ListenStream=/run/cups/cups.sock

[Install]
WantedBy=sockets.target
`,
  'cups.path': `[Unit]
Description=CUPS Scheduler
PartOf=cups.service

[Path]
PathExists=/var/cache/cups/org.cups.cupsd

[Install]
WantedBy=multi-user.target
`,
  'bluetooth.service': `[Unit]
Description=Bluetooth service
Documentation=man:bluetoothd(8)
ConditionPathIsDirectory=/sys/class/bluetooth

[Service]
Type=dbus
BusName=org.bluez
ExecStart=/usr/lib/bluetooth/bluetoothd
NotifyAccess=main
Restart=on-failure
CapabilityBoundingSet=CAP_NET_ADMIN CAP_NET_BIND_SERVICE
LimitNPROC=1
ProtectHome=true
ProtectSystem=full

[Install]
WantedBy=bluetooth.target
Alias=dbus-org.bluez.service
`,
}

export const NGINX_CONF = `user www-data;
worker_processes auto;
pid /run/nginx.pid;
include /etc/nginx/modules-enabled/*.conf;

events {
\tworker_connections 768;
\t# multi_accept on;
}

http {

\t##
\t# Basic Settings
\t##

\tsendfile on;
\ttcp_nopush on;
\ttypes_hash_max_size 2048;
\t# server_tokens off;

\tinclude /etc/nginx/mime.types;
\tdefault_type application/octet-stream;

\t##
\t# SSL Settings
\t##

\tssl_protocols TLSv1 TLSv1.1 TLSv1.2 TLSv1.3; # Dropping SSLv3, ref: POODLE
\tssl_prefer_server_ciphers on;

\t##
\t# Logging Settings
\t##

\taccess_log /var/log/nginx/access.log;
\terror_log /var/log/nginx/error.log;

\t##
\t# Gzip Settings
\t##

\tgzip on;

\t##
\t# Virtual Host Configs
\t##

\tinclude /etc/nginx/conf.d/*.conf;
\tinclude /etc/nginx/sites-enabled/*;
}
`

export const NGINX_DEFAULT_SITE = `##
# Default server configuration
##
server {
\tlisten 80 default_server;
\tlisten [::]:80 default_server;

\troot /var/www/html;

\t# Add index.php to the list if you are using PHP
\tindex index.html index.htm index.nginx-debian.html;

\tserver_name _;

\tlocation / {
\t\t# First attempt to serve request as file, then
\t\t# as directory, then fall back to displaying a 404.
\t\ttry_files $uri $uri/ =404;
\t}
}
`

const MIME = `types {
    text/html                             html htm shtml;
    text/css                              css;
    text/plain                            txt;
    application/javascript                js;
    application/json                      json;
    image/png                             png;
}
`

function passwdFile(): string {
  return (
    [
      'root:x:0:0:root:/root:/bin/bash',
      'daemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin',
      'bin:x:2:2:bin:/bin:/usr/sbin/nologin',
      'sys:x:3:3:sys:/dev:/usr/sbin/nologin',
      'sync:x:4:65534:sync:/bin:/bin/sync',
      'games:x:5:60:games:/usr/games:/usr/sbin/nologin',
      'man:x:6:12:man:/var/cache/man:/usr/sbin/nologin',
      'lp:x:7:7:lp:/var/spool/lpd:/usr/sbin/nologin',
      'mail:x:8:8:mail:/var/mail:/usr/sbin/nologin',
      'www-data:x:33:33:www-data:/var/www:/usr/sbin/nologin',
      'backup:x:34:34:backup:/var/backups:/usr/sbin/nologin',
      'nobody:x:65534:65534:nobody:/nonexistent:/usr/sbin/nologin',
      'systemd-network:x:100:102:systemd Network Management,,,:/run/systemd:/usr/sbin/nologin',
      'systemd-resolve:x:101:103:systemd Resolver,,,:/run/systemd:/usr/sbin/nologin',
      'messagebus:x:102:105::/nonexistent:/usr/sbin/nologin',
      'systemd-timesync:x:103:106:systemd Time Synchronization,,,:/run/systemd:/usr/sbin/nologin',
      'syslog:x:104:111::/home/syslog:/usr/sbin/nologin',
      '_apt:x:105:65534::/nonexistent:/usr/sbin/nologin',
      'sshd:x:109:65534::/run/sshd:/usr/sbin/nologin',
    ].join('\n') + '\n'
  )
}

function groupFile(): string {
  return (
    [
      'root:x:0:',
      'daemon:x:1:',
      'bin:x:2:',
      'sys:x:3:',
      'adm:x:4:syslog',
      'tty:x:5:',
      'disk:x:6:',
      'lp:x:7:',
      'mail:x:8:',
      'news:x:9:',
      'uucp:x:10:',
      'man:x:12:',
      'proxy:x:13:',
      'kmem:x:15:',
      'dialout:x:20:',
      'fax:x:21:',
      'voice:x:22:',
      'cdrom:x:24:',
      'floppy:x:25:',
      'tape:x:26:',
      'sudo:x:27:',
      'audio:x:29:',
      'dip:x:30:',
      'www-data:x:33:',
      'backup:x:34:',
      'operator:x:37:',
      'list:x:38:',
      'irc:x:39:',
      'src:x:40:',
      'gnats:x:41:',
      'shadow:x:42:',
      'utmp:x:43:',
      'video:x:44:',
      'sasl:x:45:',
      'plugdev:x:46:',
      'staff:x:50:',
      'games:x:60:',
      'users:x:100:',
      'nogroup:x:65534:',
      'systemd-journal:x:101:',
      'systemd-network:x:102:',
      'systemd-resolve:x:103:',
      'crontab:x:104:',
      'messagebus:x:105:',
      'systemd-timesync:x:106:',
      'input:x:107:',
      'kvm:x:108:',
      'render:x:109:',
      'lxd:x:110:',
      'syslog:x:111:',
      '_ssh:x:112:',
      'netdev:x:113:',
    ].join('\n') + '\n'
  )
}

export function createBaseMachine(hostname = 'lab'): Machine {
  const s: MachineState = {
    vfs: newVfsState(),
    clock: LAB_START,
    bootTime: LAB_START - 47 * 60_000,
    hostname,
    nextPid: 1,
    procs: new Map(),
    units: new Map(),
    journal: [],
    packages: [],
    swaps: [],
    memory: { totalKiB: 4018120, usedKiB: 612340, sharedKiB: 1092, buffCacheKiB: 1488204 },
    sysctl: new Map([
      ['vm.overcommit_memory', '0'],
      ['vm.overcommit_ratio', '50'],
      ['vm.swappiness', '60'],
      ['crypto.fips_enabled', '0'],
      ['kernel.hostname', hostname],
      ['kernel.osrelease', '5.15.0-91-generic'],
      ['kernel.sched_rt_runtime_us', '950000'],
      ['kernel.sched_rt_period_us', '1000000'],
      ['kernel.dmesg_restrict', '1'],
      ['fs.protected_hardlinks', '1'],
      ['fs.protected_symlinks', '1'],
    ]),
    sessions: [],
    history: [],
    remembered: new Map(),
    cols: 80,
    jobs: [],
    labUser: 'learner',
    procDirs: new Map(),
    seq: 0,
    kernel: {
      release: '5.15.0-91-generic',
      version: '#101-Ubuntu SMP Tue Nov 14 13:30:08 UTC 2023',
      preemptRt: false,
    },
    unitOpen: new Map(),
  }
  const m = new Machine(s)
  const vfs = m.vfs
  const root = vfs.newFs({
    fstype: 'ext4',
    source: '/dev/sda1',
    options: ['rw', 'relatime', 'discard', 'errors=remount-ro'],
    sizeBytes: 40 * GiB,
    baseUsedBytes: Math.round(3.6 * GiB),
    devNum: 0x801,
    rootIno: 2,
    firstIno: 131074,
    reservedPct: 5,
  })
  s.vfs.rootDev = root.dev
  s.vfs.mountOrder.push(root.dev)
  const b = new ImageBuilder(m)

  // the merged-/usr layout of modern Ubuntu
  for (const d of [
    '/usr/bin',
    '/usr/sbin',
    '/usr/lib',
    '/usr/lib64',
    '/usr/lib/x86_64-linux-gnu',
    '/usr/local/bin',
    '/usr/local/sbin',
    '/usr/local/lib',
    '/usr/local/share',
    '/usr/share/doc',
    '/usr/share/man',
    '/usr/include',
    '/usr/src',
    '/usr/games',
  ])
    b.dir(d)
  b.symlink('/bin', 'usr/bin')
  b.symlink('/sbin', 'usr/sbin')
  b.symlink('/lib', 'usr/lib')
  b.symlink('/lib64', 'usr/lib64')
  for (const d of [
    '/boot/grub',
    '/etc',
    '/home',
    '/media',
    '/mnt',
    '/opt',
    '/srv',
    '/snap',
    '/var/log/journal',
    '/var/lib/dpkg/info',
    '/var/lib/apt/lists',
    '/var/lib/systemd',
    '/var/cache/apt/archives/partial',
    '/var/spool/cron',
    '/var/backups',
    '/var/opt',
    '/var/www/html',
    '/var/mail',
    '/var/local',
  ])
    b.dir(d)
  b.dir('/root', 0o700)
  b.dir('/tmp', 0o1777)
  b.dir('/var/tmp', 0o1777)
  b.dir('/var/crash', 0o1777)
  b.symlink('/var/lock', '/run/lock')
  b.symlink('/var/run', '/run')

  // kernel and boot
  b.blob('/boot/vmlinuz-5.15.0-91-generic', 11_725_000, 0o600)
  b.blob('/boot/initrd.img-5.15.0-91-generic', 64_900_000, 0o644)
  b.blob('/boot/System.map-5.15.0-91-generic', 6_250_000, 0o600)
  b.file(
    '/boot/config-5.15.0-91-generic',
    '#\n# Automatically generated file; DO NOT EDIT.\n# Linux/x86 5.15.0-91-generic Kernel Configuration\n#\nCONFIG_PREEMPT_VOLUNTARY=y\n# CONFIG_PREEMPT is not set\n# CONFIG_PREEMPT_RT is not set\nCONFIG_HZ_250=y\nCONFIG_CRYPTO_FIPS=y\n',
  )
  b.symlink('/boot/vmlinuz', 'vmlinuz-5.15.0-91-generic')
  b.symlink('/boot/initrd.img', 'initrd.img-5.15.0-91-generic')
  b.file(
    '/boot/grub/grub.cfg',
    '#\n# DO NOT EDIT THIS FILE\n#\n# It is automatically generated by grub-mkconfig\n#\n',
    0o444,
  )

  // libraries
  for (const lib of [
    'libc.so.6',
    'libssl.so.3',
    'libcrypto.so.3',
    'libpcre2-8.so.0',
    'libselinux.so.1',
    'libtinfo.so.6',
    'libsystemd.so.0',
  ])
    b.bin(lib, '/usr/lib/x86_64-linux-gnu', 'library', 0o644)
  b.bin('ld-linux-x86-64.so.2', '/usr/lib/x86_64-linux-gnu', 'library', 0o755)
  b.symlink('/usr/lib64/ld-linux-x86-64.so.2', '/lib/x86_64-linux-gnu/ld-linux-x86-64.so.2')

  // programs
  const libsFor: Record<string, string> = {
    ls: 'libselinux.so.1,libc.so.6,libpcre2-8.so.0',
    bash: 'libtinfo.so.6,libc.so.6',
    openssl: 'libssl.so.3,libcrypto.so.3,libc.so.6',
    systemctl: 'libsystemd.so.0,libc.so.6',
  }
  for (const name of Object.keys(PROGRAMS)) {
    if (OPTIONAL.has(name)) continue
    if (name === 'sh' || name === 'rbash') continue
    const n = b.bin(name, INSTALL_DIR[name] ?? '/usr/bin', `libs=${libsFor[name] ?? 'libc.so.6'}\n`)
    if (
      name === 'sudo' ||
      name === 'su' ||
      name === 'newgrp' ||
      name === 'passwd' ||
      name === 'gpasswd' ||
      name === 'mount' ||
      name === 'umount'
    )
      n.mode = 0o4755
  }
  b.symlink('/usr/bin/sh', 'dash')
  b.symlink('/usr/bin/rbash', 'bash')
  b.symlink('/usr/bin/vi', '/etc/alternatives/vi')
  b.symlink('/etc/alternatives/vi', '/usr/bin/vim')
  b.symlink('/usr/bin/editor', '/etc/alternatives/editor')
  b.symlink('/etc/alternatives/editor', '/bin/nano')
  b.symlink('/usr/bin/sudoedit', 'sudo')
  b.file('/usr/sbin/nologin', '\x7fELF:nologin\n', 0o755)
  b.file('/usr/lib/openssh/sftp-server', '\x7fELF:sftp-server\n', 0o755)

  // /etc
  b.file('/etc/hostname', `${hostname}\n`)
  b.file(
    '/etc/hosts',
    `127.0.0.1 localhost\n127.0.1.1 ${hostname}\n\n# The following lines are desirable for IPv6 capable hosts\n::1     ip6-localhost ip6-loopback\nfe00::0 ip6-localnet\nff00::0 ip6-mcastprefix\nff02::1 ip6-allnodes\nff02::2 ip6-allrouters\n`,
  )
  b.file(
    '/etc/os-release',
    'PRETTY_NAME="Ubuntu 22.04.3 LTS"\nNAME="Ubuntu"\nVERSION_ID="22.04"\nVERSION="22.04.3 LTS (Jammy Jellyfish)"\nVERSION_CODENAME=jammy\nID=ubuntu\nID_LIKE=debian\nHOME_URL="https://www.ubuntu.com/"\nSUPPORT_URL="https://help.ubuntu.com/"\nBUG_REPORT_URL="https://bugs.launchpad.net/ubuntu/"\nPRIVACY_POLICY_URL="https://www.ubuntu.com/legal/terms-and-policies/privacy-policy"\nUBUNTU_CODENAME=jammy\n',
  )
  b.file(
    '/etc/fstab',
    'LABEL=cloudimg-rootfs\t/\t ext4\tdiscard,errors=remount-ro\t0 1\nLABEL=UEFI\t/boot/efi\tvfat\tumask=0077\t0 1\n',
  )
  b.file(
    '/etc/environment',
    'PATH="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/usr/games:/usr/local/games:/snap/bin"\n',
  )
  b.file('/etc/default/locale', 'LANG=C.UTF-8\n')
  b.file('/etc/passwd', passwdFile())
  b.file('/etc/group', groupFile())
  b.file(
    '/etc/shadow',
    passwdFile()
      .split('\n')
      .filter(Boolean)
      .map((l) => `${l.split(':')[0]}:*:19579:0:99999:7:::`)
      .join('\n') + '\n',
    0o640,
    0,
    42,
  )
  b.file(
    '/etc/gshadow',
    groupFile()
      .split('\n')
      .filter(Boolean)
      .map((l) => `${l.split(':')[0]}:*::`)
      .join('\n') + '\n',
    0o640,
    0,
    42,
  )
  b.file(
    '/etc/sudoers',
    '#\n# This file MUST be edited with the \'visudo\' command as root.\n#\nDefaults\tenv_reset\nDefaults\tmail_badpass\nDefaults\tsecure_path="/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin:/snap/bin"\nDefaults\tuse_pty\n\n# User privilege specification\nroot\tALL=(ALL:ALL) ALL\n\n# Members of the admin group may gain root privileges\n%admin ALL=(ALL) ALL\n\n# Allow members of group sudo to execute any command\n%sudo\tALL=(ALL:ALL) ALL\n\n@includedir /etc/sudoers.d\n',
    0o440,
  )
  b.dir('/etc/sudoers.d', 0o750)
  b.file('/etc/skel/.profile', SKEL_PROFILE)
  b.file('/etc/skel/.bashrc', SKEL_BASHRC)
  b.file(
    '/etc/skel/.bash_logout',
    '# ~/.bash_logout: executed by bash(1) when login shell exits.\n\n# when leaving the console clear the screen to increase privacy\n',
  )
  b.file('/root/.profile', ROOT_PROFILE)
  b.file('/root/.bashrc', SKEL_BASHRC)
  b.dir('/root/.ssh', 0o700)
  b.dir('/etc/ssh/sshd_config.d')
  b.file('/etc/ssh/sshd_config', SSHD_CONFIG)
  b.file(
    '/etc/ssh/ssh_config',
    'Host *\n    SendEnv LANG LC_*\n    HashKnownHosts yes\n    GSSAPIAuthentication yes\n',
  )
  b.file(
    '/etc/ssh/ssh_host_ed25519_key',
    '-----BEGIN OPENSSH PRIVATE KEY-----\n(host key)\n-----END OPENSSH PRIVATE KEY-----\n',
    0o600,
  )
  b.file(
    '/etc/ssh/ssh_host_ed25519_key.pub',
    `ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIH3kq8vS0bYt2lQx9cJ2mPpF0Zr7uDw4sXcN1aE6yTq root@${hostname}\n`,
  )
  b.dir('/etc/systemd/system/multi-user.target.wants')
  b.dir('/etc/systemd/system/sockets.target.wants')
  b.dir('/etc/apt/sources.list.d')
  b.file(
    '/etc/apt/sources.list',
    'deb http://archive.ubuntu.com/ubuntu jammy main restricted universe multiverse\ndeb http://archive.ubuntu.com/ubuntu jammy-updates main restricted universe multiverse\ndeb http://security.ubuntu.com/ubuntu jammy-security main restricted universe multiverse\n',
  )
  b.dir('/etc/default')
  b.file(
    '/etc/default/grub',
    'GRUB_DEFAULT=0\nGRUB_TIMEOUT_STYLE=hidden\nGRUB_TIMEOUT=0\nGRUB_DISTRIBUTOR=`lsb_release -i -s 2> /dev/null || echo Debian`\nGRUB_CMDLINE_LINUX_DEFAULT=""\nGRUB_CMDLINE_LINUX=""\n',
  )

  // logs
  b.blob(
    '/var/log/syslog',
    1_284_311,
    0o640,
    104,
    4,
    `Dec 14 08:13:01 ${hostname} systemd[1]: Started OpenBSD Secure Shell server.\n`,
  )
  b.blob(
    '/var/log/auth.log',
    48_220,
    0o640,
    104,
    4,
    `Dec 14 08:15:27 ${hostname} sshd[1201]: Accepted publickey for ubuntu from 198.51.100.7 port 51522 ssh2: ED25519 SHA256:Zk9X0bH1\n`,
  )
  b.blob(
    '/var/log/kern.log',
    212_904,
    0o640,
    104,
    4,
    `Dec 14 08:13:00 ${hostname} kernel: [    0.000000] Linux version 5.15.0-91-generic\n`,
  )
  b.file(
    '/var/log/dpkg.log',
    '2026-12-01 06:12:44 startup archives unpack\n2026-12-01 06:12:45 upgrade libssl3:amd64 3.0.2-0ubuntu1.10 3.0.2-0ubuntu1.12\n',
  )
  b.dir('/var/log/apt')
  b.blob('/var/cache/apt/pkgcache.bin', 35_118_200)
  b.blob('/var/cache/apt/srcpkgcache.bin', 34_990_100)
  b.file('/var/lib/dpkg/status', '')
  b.dir('/home')

  // mounted filesystems
  b.mount('/boot/efi', {
    source: '/dev/sda15',
    fstype: 'vfat',
    options:
      'rw,relatime,fmask=0077,dmask=0077,codepage=437,iocharset=iso8859-1,shortname=mixed,errors=remount-ro',
    sizeBytes: 104_652_800,
    baseUsedBytes: 6_340_608,
    devNum: 0x80f,
  })
  const devRoot = b.mount('/dev', {
    source: 'udev',
    fstype: 'devtmpfs',
    options: 'rw,nosuid,relatime,size=1983240k,nr_inodes=495810,mode=755,inode64',
    sizeBytes: 1983240 * 1024,
    devNum: 0x5,
  })
  void devRoot
  b.dev('/dev/null', 'char', 1, 3, 0o666)
  b.dev('/dev/zero', 'char', 1, 5, 0o666)
  b.dev('/dev/random', 'char', 1, 8, 0o666)
  b.dev('/dev/urandom', 'char', 1, 9, 0o666)
  b.dev('/dev/tty', 'char', 5, 0, 0o666, 5)
  b.dev('/dev/sda', 'block', 8, 0, 0o660, 6)
  b.dev('/dev/sda1', 'block', 8, 1, 0o660, 6)
  b.dev('/dev/sda15', 'block', 8, 15, 0o660, 6)
  b.mount('/dev/shm', {
    source: 'tmpfs',
    fstype: 'tmpfs',
    options: 'rw,nosuid,nodev,inode64',
    sizeBytes: 2009060 * 1024,
    devNum: 0x18,
    mode: 0o1777,
  })
  b.mount('/dev/pts', {
    source: 'devpts',
    fstype: 'devpts',
    options: 'rw,nosuid,noexec,relatime,gid=5,mode=620,ptmxmode=000',
    sizeBytes: 0,
    devNum: 0x16,
  })
  const procRoot = b.mount('/proc', {
    source: 'proc',
    fstype: 'proc',
    options: 'rw,nosuid,nodev,noexec,relatime',
    sizeBytes: 0,
    devNum: 0x15,
    mode: 0o555,
  })
  vfs.get(procRoot).gen = 'proc-root'
  const pf = (p: string, gen: string, mode = 0o444) => {
    const n = b.file(`/proc/${p}`, '', mode)
    n.gen = gen
    n.size = 0
  }
  pf('meminfo', 'meminfo')
  pf('swaps', 'swaps')
  pf('version', 'version')
  pf('cmdline', 'cmdline')
  pf('mounts', 'mounts')
  pf('uptime', 'uptime')
  pf('loadavg', 'loadavg')
  for (const [k] of s.sysctl)
    pf(
      `sys/${k.replace(/\./g, '/')}`,
      `sysctl:${k}`,
      k.startsWith('crypto.') || k === 'kernel.osrelease' ? 0o444 : 0o644,
    )
  b.symlink('/proc/self', '1')
  b.mount('/sys', {
    source: 'sysfs',
    fstype: 'sysfs',
    options: 'rw,nosuid,nodev,noexec,relatime',
    sizeBytes: 0,
    devNum: 0x14,
  })
  for (const d of ['/sys/kernel', '/sys/fs/cgroup', '/sys/class/net', '/sys/block']) b.dir(d)
  b.mount('/run', {
    source: 'tmpfs',
    fstype: 'tmpfs',
    options: 'rw,nosuid,nodev,noexec,relatime,size=401812k,mode=755,inode64',
    sizeBytes: 401812 * 1024,
    baseUsedBytes: 1_150_976,
    devNum: 0x19,
  })
  b.dir('/run/systemd/system')
  b.dir('/run/sshd')
  b.dir('/run/user')
  b.mount('/run/lock', {
    source: 'tmpfs',
    fstype: 'tmpfs',
    options: 'rw,nosuid,nodev,noexec,relatime,size=5120k,inode64',
    sizeBytes: 5120 * 1024,
    devNum: 0x1a,
    mode: 0o1777,
  })
  // keep the mount table in the order a real boot produces
  const order = ['/', '/sys', '/proc', '/dev', '/dev/pts', '/run', '/dev/shm', '/run/lock', '/boot/efi']
  s.vfs.mountOrder.sort((a, c) => order.indexOf(vfs.mountTarget(a)) - order.indexOf(vfs.mountTarget(c)))

  // base packages
  const pkgFiles = (pkg: string) =>
    Object.entries(BIN_PACKAGE)
      .filter(([, p]) => p === pkg)
      .map(([bin]) => `${INSTALL_DIR[bin] ?? '/usr/bin'}/${bin}`)
  for (const p of BASE_PACKAGES)
    b.pkg({
      name: p.name,
      version: p.version,
      section: p.section,
      description: p.description,
      suite: p.suite ?? 'jammy',
      priority: p.priority ?? 'optional',
      installedSizeKiB: p.size ?? 400,
      ...(p.homepage ? { homepage: p.homepage } : {}),
      files: [...pkgFiles(p.name), `/usr/share/doc/${p.name}/copyright`],
    })
  const sshPkg = m.s.packages.find((p) => p.name === 'openssh-server')
  if (sshPkg) sshPkg.files.push('/lib/systemd/system/ssh.service', '/usr/sbin/sshd')
  const kpkg = m.s.packages.find((p) => p.name.startsWith('linux-image'))
  if (kpkg) kpkg.files = ['/boot/vmlinuz-5.15.0-91-generic']
  for (const p of BASE_PACKAGES)
    b.file(
      `/usr/share/doc/${p.name}/copyright`,
      `Format: https://www.debian.org/doc/packaging-manuals/copyright-format/1.0/\nUpstream-Name: ${p.name}\n`,
    )

  // base units, enabled and running
  for (const u of ['ssh.service', 'cron.service', 'rsyslog.service'])
    b.file(`/usr/lib/systemd/system/${u}`, UNITS[u] as string)
  b.file('/usr/lib/systemd/system/multi-user.target', UNITS['multi-user.target'] as string)
  for (const d of ['cron', 'rsyslogd']) b.bin(d, '/usr/sbin')

  // boot-time processes
  m.spawn({
    pid: 1,
    comm: 'systemd',
    args: ['/sbin/init'],
    uid: 0,
    ppid: 0,
    state: 'S',
    flags: 's',
    vszKiB: 167784,
    rssKiB: 13096,
    start: s.bootTime,
    cpuSec: 3,
  })
  m.spawn({
    pid: 2,
    comm: 'kthreadd',
    args: ['[kthreadd]'],
    uid: 0,
    ppid: 0,
    state: 'S',
    start: s.bootTime,
    vszKiB: 0,
    rssKiB: 0,
  })
  m.spawn({
    pid: 13,
    comm: 'ksoftirqd/0',
    args: ['[ksoftirqd/0]'],
    uid: 0,
    ppid: 2,
    state: 'S',
    start: s.bootTime,
    vszKiB: 0,
    rssKiB: 0,
  })
  m.spawn({
    pid: 41,
    comm: 'kswapd0',
    args: ['[kswapd0]'],
    uid: 0,
    ppid: 2,
    state: 'S',
    start: s.bootTime,
    vszKiB: 0,
    rssKiB: 0,
  })
  m.spawn({
    pid: 352,
    comm: 'systemd-journal',
    args: ['/lib/systemd/systemd-journald'],
    uid: 0,
    ppid: 1,
    state: 'S',
    flags: 's',
    vszKiB: 47984,
    rssKiB: 15112,
    start: s.bootTime,
  })
  m.spawn({
    pid: 391,
    comm: 'systemd-udevd',
    args: ['/lib/systemd/systemd-udevd'],
    uid: 0,
    ppid: 1,
    state: 'S',
    flags: 's',
    vszKiB: 25812,
    rssKiB: 6124,
    start: s.bootTime,
  })
  m.spawn({
    pid: 531,
    comm: 'systemd-network',
    args: ['/lib/systemd/systemd-networkd'],
    uid: 100,
    ppid: 1,
    state: 'S',
    flags: 's',
    vszKiB: 16264,
    rssKiB: 8020,
    start: s.bootTime,
  })
  m.spawn({
    pid: 533,
    comm: 'systemd-resolve',
    args: ['/lib/systemd/systemd-resolved'],
    uid: 101,
    ppid: 1,
    state: 'S',
    flags: 's',
    vszKiB: 25528,
    rssKiB: 12844,
    start: s.bootTime,
  })
  m.spawn({
    pid: 588,
    comm: 'systemd-logind',
    args: ['/lib/systemd/systemd-logind'],
    uid: 0,
    ppid: 1,
    state: 'S',
    flags: 's',
    vszKiB: 15140,
    rssKiB: 7236,
    start: s.bootTime,
  })
  m.spawn({
    pid: 712,
    comm: 'agetty',
    args: ['/sbin/agetty', '-o', '-p -- \\u', '--noclear', 'tty1', 'linux'],
    uid: 0,
    ppid: 1,
    state: 'S',
    flags: 's+',
    tty: 'tty1',
    vszKiB: 6172,
    rssKiB: 1092,
    start: s.bootTime,
  })
  s.nextPid = 800
  const sd = m.systemd
  s.clock = s.bootTime + 4000
  for (const u of ['ssh.service', 'cron.service', 'rsyslog.service']) {
    b.symlink(`/etc/systemd/system/multi-user.target.wants/${u}`, `/lib/systemd/system/${u}`)
    const unit = sd.get(u)
    if (unit) unit.sysv = u !== 'rsyslog.service'
    sd.start(u, { quietJournal: true })
  }
  s.clock = LAB_START
  s.nextPid = 1180
  b.journal(
    'kernel',
    `Linux version 5.15.0-91-generic (buildd@lcy02-amd64-045) (gcc (Ubuntu 11.4.0-1ubuntu1~22.04) 11.4.0, GNU ld (GNU Binutils for Ubuntu) 2.38) #101-Ubuntu SMP Tue Nov 14 13:30:08 UTC 2023 (Ubuntu 5.15.0-91.101-generic 5.15.131)`,
    47,
    { kernel: true, priority: 5 },
  )
  b.journal(
    'kernel',
    'Command line: BOOT_IMAGE=/vmlinuz-5.15.0-91-generic root=LABEL=cloudimg-rootfs ro console=tty1 console=ttyS0',
    47,
    { kernel: true },
  )
  b.journal('systemd', 'Started OpenBSD Secure Shell server.', 46.9, { unit: 'ssh.service', pid: 1 })
  b.journal('systemd', 'Started Regular background program processing daemon.', 46.9, {
    unit: 'cron.service',
    pid: 1,
  })
  b.journal('systemd', 'Started System Logging Service.', 46.9, { unit: 'rsyslog.service', pid: 1 })
  b.journal('systemd', 'Reached target Multi-User System.', 46.8, { pid: 1 })
  b.journal('systemd', 'Startup finished in 2.418s (kernel) + 6.203s (userspace) = 8.621s.', 46.8, { pid: 1 })
  return m
}

// ---------------- presets ----------------

export function installPreset(b: ImageBuilder, name: string) {
  const m = b.m
  const unit = (n: string, sysv = false) => {
    b.file(`/usr/lib/systemd/system/${n}`, UNITS[n] as string)
    const u = m.systemd.get(n)
    if (u) u.sysv = sysv
  }
  switch (name) {
    case 'nginx': {
      b.bin('nginx', '/usr/sbin')
      b.file('/etc/nginx/nginx.conf', NGINX_CONF)
      b.file('/etc/nginx/mime.types', MIME)
      b.dir('/etc/nginx/conf.d')
      b.dir('/etc/nginx/modules-enabled')
      b.file('/etc/nginx/sites-available/default', NGINX_DEFAULT_SITE)
      b.symlink('/etc/nginx/sites-enabled/default', '/etc/nginx/sites-available/default')
      b.dir('/var/log/nginx', 0o755, 33, 4)
      b.file('/var/log/nginx/access.log', '', 0o640, 33, 4)
      b.file('/var/log/nginx/error.log', '', 0o640, 33, 4)
      b.dir('/var/lib/nginx')
      b.file(
        '/var/www/html/index.nginx-debian.html',
        '<!DOCTYPE html>\n<html>\n<head>\n<title>Welcome to nginx!</title>\n</head>\n<body>\n<h1>Welcome to nginx!</h1>\n</body>\n</html>\n',
      )
      b.file(
        '/etc/init.d/nginx',
        '#!/bin/sh\n### BEGIN INIT INFO\n# Provides:\t  nginx\n### END INIT INFO\n',
        0o755,
      )
      unit('nginx.service', true)
      b.pkg({
        name: 'nginx',
        version: '1.18.0-6ubuntu14.4',
        section: 'httpd',
        description: 'small, powerful, scalable web/proxy server',
        suite: 'jammy-updates',
        depends:
          'nginx-core (<< 1.18.0-6ubuntu14.4.1~) | nginx-full (<< 1.18.0-6ubuntu14.4.1~) | nginx-light (<< 1.18.0-6ubuntu14.4.1~) | nginx-extras (<< 1.18.0-6ubuntu14.4.1~), nginx-core (>= 1.18.0-6ubuntu14.4) | nginx-full (>= 1.18.0-6ubuntu14.4) | nginx-light (>= 1.18.0-6ubuntu14.4) | nginx-extras (>= 1.18.0-6ubuntu14.4)',
        homepage: 'https://nginx.net',
        files: ['/usr/share/doc/nginx'],
      })
      b.pkg({
        name: 'nginx-core',
        version: '1.18.0-6ubuntu14.4',
        section: 'httpd',
        description: 'nginx web/proxy server (standard version)',
        suite: 'jammy-updates',
        installedSizeKiB: 1189,
        homepage: 'https://nginx.net',
        files: ['/usr/sbin/nginx', '/usr/share/doc/nginx-core'],
      })
      b.pkg({
        name: 'nginx-common',
        version: '1.18.0-6ubuntu14.4',
        section: 'httpd',
        description: 'small, powerful, scalable web/proxy server - common files',
        suite: 'jammy-updates',
        files: [
          '/etc/nginx/nginx.conf',
          '/etc/nginx/mime.types',
          '/etc/nginx/sites-available/default',
          '/etc/init.d/nginx',
          '/lib/systemd/system/nginx.service',
          '/var/www/html/index.nginx-debian.html',
        ],
      })
      break
    }
    case 'apache2':
      b.bin('apachectl', '/usr/sbin')
      b.bin('apache2', '/usr/sbin')
      b.dir('/etc/apache2/sites-enabled')
      b.file(
        '/etc/apache2/apache2.conf',
        '# This is the main Apache server configuration file.\nServerRoot "/etc/apache2"\n',
      )
      b.file('/etc/init.d/apache2', '#!/bin/sh\n', 0o755)
      unit('apache2.service', true)
      b.pkg({
        name: 'apache2',
        version: '2.4.52-1ubuntu4.7',
        section: 'httpd',
        description: 'Apache HTTP Server',
        suite: 'jammy-updates',
        homepage: 'https://httpd.apache.org/',
        files: ['/usr/sbin/apachectl', '/lib/systemd/system/apache2.service'],
      })
      break
    case 'cups':
      b.bin('cupsd', '/usr/sbin')
      b.dir('/etc/cups')
      b.file('/etc/cups/cupsd.conf', 'LogLevel warn\nListen localhost:631\nListen /run/cups/cups.sock\n')
      b.dir('/var/cache/cups')
      b.file('/var/cache/cups/org.cups.cupsd', '')
      b.file('/etc/init.d/cups', '#!/bin/sh\n', 0o755)
      unit('cups.service', true)
      unit('cups.socket')
      unit('cups.path')
      b.pkg({
        name: 'cups',
        version: '2.4.1op1-1ubuntu4.7',
        section: 'net',
        description: 'Common UNIX Printing System(tm) - PPD/driver support, web interface',
        suite: 'jammy-updates',
        homepage: 'https://github.com/OpenPrinting/cups/',
        files: [
          '/usr/sbin/cupsd',
          '/lib/systemd/system/cups.service',
          '/lib/systemd/system/cups.socket',
          '/lib/systemd/system/cups.path',
        ],
      })
      break
    case 'bluez':
      b.bin('bluetoothd', '/usr/lib/bluetooth')
      b.dir('/sys/class/bluetooth')
      b.file('/etc/init.d/bluetooth', '#!/bin/sh\n', 0o755)
      unit('bluetooth.service', true)
      b.pkg({
        name: 'bluez',
        version: '5.64-0ubuntu1',
        section: 'admin',
        description: 'Bluetooth tools and daemons',
        homepage: 'http://www.bluez.org',
        files: ['/usr/lib/bluetooth/bluetoothd', '/lib/systemd/system/bluetooth.service'],
      })
      break
    case 'dos2unix':
      b.bin('dos2unix')
      b.bin('unix2dos')
      b.pkg({
        name: 'dos2unix',
        version: '7.4.2-2',
        section: 'text',
        description: 'convert text file line endings between CRLF and LF',
        component: 'universe',
        homepage: 'https://waterlan.home.xs4all.nl/dos2unix.html',
        files: ['/usr/bin/dos2unix', '/usr/bin/unix2dos'],
      })
      break
    default:
      throw new Error(`unknown preset ${name}`)
  }
  m.systemd.reloadAll()
  m.s.journal = m.s.journal.filter((e) => e.message !== 'Reloading.')
}

export { normalizeUnit }
