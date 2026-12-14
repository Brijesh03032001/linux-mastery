---
name: rsync
category: Remote access
summary: Synchronise files and directories locally or over SSH, transferring only what changed.
synopsis: rsync [OPTION...] SRC... [DEST]
package: rsync
level: intermediate
related: scp, ssh, cp, tar, du
lessons: networking-and-ssh/ssh
tags: sync, backup, copy, ssh, file transfer
---

## In one sentence

`rsync` makes a destination match a source, copying only the files (and parts of files) that differ,
which makes repeated backups and deployments fast.

## How to think about it

`cp` and `scp` copy everything every time. `rsync` first **compares**: by default it skips any file
whose size and modification time already match at the destination. For files that did change, over a
network it sends only the changed **blocks**. The second run of a big backup can take seconds.

It works locally (`rsync -a src/ dest/`) or between machines over SSH (`rsync -a src/ user@host:dest/`),
using the same `host:path` notation as `scp`. `rsync` must be installed on **both** machines.

The rule that catches everyone is the **trailing slash on the source**:

| Command                    | Result                                                                         |
| -------------------------- | ------------------------------------------------------------------------------ |
| `rsync -a photos/ backup/` | The **contents** of `photos` go into `backup/`                                 |
| `rsync -a photos backup/`  | The **directory** `photos` itself goes into `backup/`, giving `backup/photos/` |

The slash on the destination does not matter; on the source it does.

> **Key idea** Run with `-n` (dry run) first, especially with `--delete`. It prints what would happen
> and changes nothing.

## Options you will actually use

| Option              | What it does                                                                     |
| ------------------- | -------------------------------------------------------------------------------- |
| `-a`                | Archive mode: recurse and preserve permissions, times, symlinks, owner and group |
| `-v`                | List each file transferred                                                       |
| `-h`                | Human-readable numbers                                                           |
| `-z`                | Compress data over the network                                                   |
| `-n` / `--dry-run`  | Show what would be done, do nothing                                              |
| `--delete`          | Delete files at the destination that no longer exist in the source               |
| `-P`                | Keep partial files and show progress (resume large transfers)                    |
| `--exclude=PATTERN` | Skip matching files, such as `--exclude='*.tmp'`                                 |

## Examples

### Back up a directory to another disk

```bash
$ rsync -avh ~/Documents/ /mnt/backup/Documents/
```

Run it again later and only new or changed files are copied.

### Deploy a site to a server

```bash
$ rsync -avz ./public/ ana@203.0.113.10:/srv/www/site/
```

The address is an example. `-z` compresses the transfer.

### Preview a mirror before deleting anything

```bash
$ rsync -avn --delete ./public/ ana@203.0.113.10:/srv/www/site/
```

Lines starting `deleting` show what `--delete` would remove. If the list is right, run it again
without `-n`.

### Resume a large download from a server

```bash
$ rsync -P ana@203.0.113.10:/data/disk.img .
```

If the connection breaks, run the same command again; the partial file is reused.

### Skip build output and caches

```bash
$ rsync -av --exclude='node_modules/' --exclude='*.log' ./app/ backup/app/
```

### Use a custom SSH port

```bash
$ rsync -av -e 'ssh -p 2222' ./data/ ana@203.0.113.10:data/
```

`-e` sets the remote shell command, so any `ssh` option can go there.

## Common mistakes

- **The trailing slash.** `rsync -a src dest/` creates `dest/src/`; `rsync -a src/ dest/` fills
  `dest/`. Decide which one you mean.
- **`--delete` with the wrong paths.** A mistyped source or a missing slash can make `rsync` delete a
  whole destination. Always dry-run with `-n` first.
- **Expecting `-a` to copy everything.** It does not preserve hard links, ACLs or extended attributes;
  add `-H`, `-A` and `-X` when they matter.
- **Ownership as a normal user.** Only root can set file owners, so a non-root `rsync -a` gives copied
  files your ownership at the destination.
- **`rsync: command not found` on the remote side.** Install `rsync` on both machines.

> **Try it** The [playground](/playground) does not simulate `rsync`. On a real Linux machine, make two
> directories, run `rsync -av a/ b/` twice and compare the output of the two runs, then try
> `rsync -av a b/` and look inside `b`.

## Good to know

- `--progress` shows per-file progress; `--info=progress2` shows a single overall progress line.
- `--backup --backup-dir=DIR` keeps the old version of every file `rsync` overwrites or deletes.
