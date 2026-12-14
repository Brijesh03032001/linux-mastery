---
name: setfacl
category: Permissions and ownership
summary: Add, change or remove access control list (ACL) entries, to give specific users or groups their own permissions.
synopsis: setfacl [-bkndRLPvh] [{-m|-x} acl_spec] [{-M|-X} acl_file] file ...
package: acl
level: advanced
related: getfacl, chmod, chgrp, umask
lessons: files-permissions-storage/users-groups-permissions-acls
tags: acl, permissions, default acl, mask
---

## In one sentence

`setfacl` ("set file ACL") grants permissions to **specific users and groups** beyond the single owner
and group that classic permissions allow.

## How to think about it

Classic permissions have three slots: owner, group, others. When a file must be readable by Chen (who
is not the owner) and writable by the `qa` group (which is not the file's group), three slots are not
enough. An **ACL** adds named entries:

| Entry you write | Meaning                                                                 |
| --------------- | ----------------------------------------------------------------------- |
| `u:chen:r`      | The user `chen` may read                                                |
| `g:qa:rw`       | Members of the group `qa` may read and write                            |
| `m::rw`         | The **mask**: the most any named entry or the owning group may get      |
| `o::-`          | Others get nothing                                                      |
| `d:g:qa:rwx`    | A **default** entry on a directory: new files inside inherit `g:qa:rwx` |

Every time you add or change a named entry, `setfacl` recalculates the mask so the new entry works. A
later `chmod` on the group bits changes the mask again, and can silently cut back every named entry.

> **Key idea** An ACL on a directory affects only that directory. To give access to files that will be
> created later, also set a **default** ACL with `-d`.

## Options you will actually use

| Option           | What it does                                                       |
| ---------------- | ------------------------------------------------------------------ |
| `-m SPEC`        | Add or modify entries, such as `-m u:chen:rw,g:qa:r`               |
| `-x SPEC`        | Remove entries, such as `-x u:chen`                                |
| `-b`             | Remove all extended entries, back to plain owner, group and others |
| `-d`             | Apply the operation to the default ACL of a directory              |
| `-k`             | Remove the default ACL                                             |
| `-R`             | Apply to a directory and everything inside it                      |
| `--restore=FILE` | Restore ACLs saved earlier with `getfacl -R`                       |

## Examples

### Let one extra user read a file

```bash
$ setfacl -m u:chen:r report.txt
$ ls -l report.txt
-rw-r-----+ 1 ana devs 512 Mar  3 12:20 report.txt
```

The `+` shows that an ACL now exists. Chen can read the file even though he is neither the owner nor
in `devs`, provided he can reach the directory.

### Give a second group write access

```bash
$ setfacl -m g:qa:rw report.txt
$ getfacl -c report.txt
user::rw-
user:chen:r--
group::r--
group:qa:rw-
mask::rw-
other::---
```

The mask grew to `rw-` automatically so the `qa` entry takes effect. `-c` hides the header lines.

### Make new files in a shared directory inherit access

```bash
$ sudo setfacl -R -m g:devs:rwX /srv/team
$ sudo setfacl -R -d -m g:devs:rwX /srv/team
```

The first line fixes everything that exists now; the second sets the default ACL that future files and
directories will inherit. `X` gives execute only to directories (and to files that are already
executable).

### Remove one entry, or all of them

```bash
$ setfacl -x u:chen report.txt
$ setfacl -b report.txt
```

`-x` removes Chen's entry only; `-b` removes every extended entry and the `+` disappears.

### Repair a mask that chmod reduced

```bash
$ setfacl -m m::rw report.txt
```

After a `chmod 640`, the mask becomes `r--` and every named entry loses write. Setting the mask back
restores them.

## Common mistakes

- **Running `chmod` after `setfacl`.** On a file with an ACL, `chmod g-w` or `chmod 640` changes the
  **mask**, which limits every named user and group. Check with `getfacl` and look for `#effective`.
- **Forgetting the default ACL.** `setfacl -m` on a directory does not reach files created later. Add
  the same entries with `-d`.
- **Forgetting `x` on directories.** A named user with `r` on a directory can list names but cannot
  enter it. Use `rX` or `rwX` so directories get `x`.
- **Expecting copies and archives to keep ACLs.** A plain `cp` drops them; `cp -a` or `cp -p` keeps them,
  and `tar` needs `--acls`.
- **Spaces in the entry.** Write `u:chen:rw`, not `u: chen: rw`.

> **Try it** The [playground](/playground) does not model ACLs, so practise on a real Linux machine
> (install the tools with `sudo apt install acl` if needed): create a file, run
> `setfacl -m u:www-data:r file`, `ls -l file` and `getfacl file`, then `setfacl -b file`.

## Good to know

- When a directory has a default ACL, it replaces the umask for new files created inside it.
- Read the result with [`getfacl`](/commands/getfacl); save and restore whole trees with
  `getfacl -R dir > acl.txt` and `setfacl --restore=acl.txt`.
- For "one team shares one folder", a setgid directory (`chmod 2775`) is often enough; ACLs are for
  when specific additional users or groups need access.
