---
name: scp
category: Remote access
summary: Copy files between machines over an SSH connection.
synopsis: scp [-346ABCOpqRrsTv] [-c cipher] [-D sftp_server_path] [-F ssh_config] [-i identity_file] [-J destination] [-l limit] [-o ssh_option] [-P port] [-S program] [-X sftp_option] source ... target
package: openssh-client
level: beginner
related: ssh, rsync, ssh-keygen, cp, tar
lessons: networking-and-ssh/ssh
tags: ssh, copy, file transfer, remote
---

## In one sentence

`scp` ("secure copy") works like `cp`, except that either side can be on another machine, and the data
travels inside an encrypted SSH connection.

## How to think about it

`scp` uses the same login as [`ssh`](/commands/ssh): the same keys, the same `~/.ssh/config` aliases,
the same host-key checks. What is new is only the way you write a **remote path**:

```text
user@host:path
```

The **colon** is what makes it remote. A path after the colon without a leading `/` is relative to
the remote user's home directory.

| Command                           | Copies                                     |
| --------------------------------- | ------------------------------------------ |
| `scp report.pdf ana@host:`        | Local file to the remote home directory    |
| `scp ana@host:/var/log/app.log .` | Remote file to the current local directory |
| `scp -r site/ ana@host:/srv/`     | A whole directory, recursively             |

`scp` copies every byte every time. For large or repeated transfers, [`rsync`](/commands/rsync) sends
only what changed and can resume.

> **Key idea** No colon, no network: `scp file host` copies `file` to a local file named `host`.

## Options you will actually use

| Option        | What it does                                                                 |
| ------------- | ---------------------------------------------------------------------------- |
| `-r`          | Copy directories recursively                                                 |
| `-P PORT`     | Connect to this SSH port (capital `P`, unlike `ssh -p`)                      |
| `-p`          | Preserve modification times, access times and permissions                    |
| `-i KEYFILE`  | Use this private key                                                         |
| `-C`          | Compress data in transit (helps on slow links)                               |
| `-J JUMPHOST` | Go through a jump host                                                       |
| `-O`          | Use the legacy SCP protocol where SFTP is the default (for very old servers) |

## Examples

### Upload a file to your home directory on a server

```bash
$ scp report.pdf ana@203.0.113.10:
```

The trailing colon means "the remote home directory". The address is an example.

### Download a log file

```bash
$ scp ana@203.0.113.10:/var/log/nginx/error.log .
```

The `.` is the current local directory.

### Copy a directory

```bash
$ scp -r ./site ana@203.0.113.10:/srv/www/
```

### Use a custom port and key

```bash
$ scp -P 2222 -i ~/.ssh/deploy_key build.tar.gz ana@203.0.113.10:/tmp/
```

### Use an alias from ~/.ssh/config

```bash
$ scp backup.tar.gz web:backups/
```

If `~/.ssh/config` defines `Host web`, its user, address, port and key all apply.

## Common mistakes

- **`-p` for the port.** In `scp`, lowercase `-p` preserves times and the port is uppercase `-P`; in
  `ssh` the port is lowercase `-p`.
- **Forgetting the colon.** `scp file ana@host` silently creates a local file named `ana@host`.
- **Unquoted wildcards in remote paths.** Quote the remote path so your local shell does not try to
  expand the `*` itself: `scp 'ana@host:/var/log/*.log' .`
- **Re-copying a huge directory after a broken transfer.** `scp` cannot resume. Use `rsync -P`.

> **Try it** The [playground](/playground) has no second machine, so try `scp` on a real Linux machine
> with SSH access to another one (a VM works): copy a file there, list it with `ssh host ls -l`, and copy
> it back under a new name.

## Good to know

- Since OpenSSH 9.0, `scp` uses the SFTP protocol underneath by default (Ubuntu 24.04 ships OpenSSH
  9.6; Ubuntu 22.04's 8.9 still uses the legacy protocol). The command line stays the same.
- `sftp user@host` opens an interactive file-transfer session with `ls`, `get` and `put`.
