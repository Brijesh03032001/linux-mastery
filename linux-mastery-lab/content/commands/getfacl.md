---
name: getfacl
category: Permissions and ownership
summary: Show the access control list (ACL) of files and directories, including named users, groups and the mask.
synopsis: getfacl [-aceEsRLPtpndvh] file ...
package: acl
level: intermediate
related: setfacl, chmod, ls, namei, stat
lessons: files-permissions-storage/users-groups-permissions-acls, processes-and-environment/script-permission-denied
tags: acl, permissions, mask, effective rights
---

## In one sentence

`getfacl` ("get file ACL") prints every permission entry of a file: the classic owner, group and
others, plus any extra **named users and groups** and the **mask** that limits them.

## How to think about it

Classic permissions allow exactly one owner, one group and "everyone else". An **ACL** (access control
list) adds more entries, such as "Chen may read" or "the `qa` group may write". `getfacl` lists them
all:

```text
# file: report.txt        <- header: name, owner and group
# owner: ana
# group: devs
user::rw-                 <- the owner
user:chen:rw-             <- a named user
group::r--                <- the owning group
group:qa:r--              <- a named group
mask::rw-                 <- the most any named entry or the owning group may get
other::---                <- everyone else
```

The **mask** caps the named users, the named groups and the owning group. A named entry's **effective**
permission is its own bits AND the mask. When the mask takes something away, `getfacl` adds a comment
such as `#effective:r--` to the line.

> **Key idea** When a file has named users or groups (and so a `mask::` entry), the group bits that
> `ls -l` shows next to the `+` are the **mask**, not the owning group's entry. Only `getfacl` shows the
> whole truth.

## Options you will actually use

| Option | What it does                                                                         |
| ------ | ------------------------------------------------------------------------------------ |
| `-R`   | List the ACLs of a directory and everything inside it                                |
| `-d`   | Show only the default ACL of a directory (the one new files inherit)                 |
| `-a`   | Show only the access ACL                                                             |
| `-c`   | Omit the `# file`, `# owner` and `# group` header                                    |
| `-e`   | Show the effective rights comment on every entry, even when the mask removes nothing |
| `-p`   | Keep the leading `/` in absolute path names                                          |
| `-n`   | Show numeric user and group IDs instead of names                                     |

## Examples

### Look at a file with no extra entries

```bash
$ getfacl notes.txt
# file: notes.txt
# owner: ana
# group: ana
user::rw-
group::r--
other::r--
```

Without extra entries the ACL is the nine classic permission bits written differently.

### Spot a mask that blocks a named user

```bash
$ ls -l report.txt
-rw-r-----+ 1 ana devs 512 Mar  3 12:20 report.txt
$ getfacl report.txt
# file: report.txt
# owner: ana
# group: devs
user::rw-
user:chen:rw-           #effective:r--
group::r--
mask::r--
other::---
```

Chen's entry says `rw-`, but the mask is `r--`, so he can only read. `getfacl` separates the comment
with tabs, so the spacing on your screen may differ.

### Read the default ACL of a shared directory

```bash
$ getfacl /srv/team
getfacl: Removing leading '/' from absolute path names
# file: srv/team
# owner: root
# group: devs
user::rwx
group::rwx
other::r-x
default:user::rwx
default:group::rwx
default:group:qa:r-x
default:mask::rwx
default:other::r-x
```

The first line is a harmless notice about absolute paths. The `default:` lines are not checked for the
directory itself: they are the entries new files and directories inside `/srv/team` will inherit. If the
directory also has the setgid bit, a `# flags: -s-` line follows the `# group:` line.

### Back up the ACLs of a whole tree

```bash
$ getfacl -R /srv/team > team-acl.txt
```

The saved text can be restored later with `setfacl --restore=team-acl.txt`, run from `/` because the
leading `/` was removed from the names.

## Common mistakes

- **Trusting the group bits of `ls -l`.** On a file whose ACL has a mask, they show the mask. Check the
  real owning-group entry with `getfacl`.
- **Ignoring `#effective`.** A named entry with `rw-` does not mean write access if the mask is `r--`.
- **`getfacl: command not found`.** The tools come in the `acl` package: `sudo apt install acl`.
- **Forgetting the parents.** An ACL on the file does not help if a parent directory blocks traversal;
  check the path with [`namei -l`](/commands/namei).

> **Try it** The [playground](/playground) does not model ACLs, so try this on a real Linux machine:
> create a file, run `getfacl` on it, add an entry with `setfacl -m u:www-data:rw file`, run
> `getfacl` again, then `chmod g-w file` and look for the `#effective` comment.

## Good to know

- `ls -l` marks any file that has an ACL with a `+` after its permission string.
- Most Linux filesystems, including ext4 and XFS, support ACLs out of the box.
- To change the entries, use [`setfacl`](/commands/setfacl).
