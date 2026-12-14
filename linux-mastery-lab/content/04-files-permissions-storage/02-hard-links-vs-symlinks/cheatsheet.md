# Cheat Sheet: Hard Links vs Symlinks (Q11)

## The answer in one line

**A hard link is another name for the same inode. A symlink is a separate small file containing a path.**

![Inode model](diagrams/inode-model.png)

## The model

| Piece           | Holds                                                                                   |
| --------------- | --------------------------------------------------------------------------------------- |
| Directory entry | **Name → inode number** (that is all)                                                   |
| Inode           | Owner, group, permissions, size, timestamps, **link count**, data pointers. **No name** |
| Data blocks     | The contents                                                                            |
| `rm` = `unlink` | Removes one name, link count − 1. Data freed at **count 0 and not open**                |

## Side by side

|                       | Hard link                                  | Symlink                              |
| --------------------- | ------------------------------------------ | ------------------------------------ |
| Is                    | Another name, same inode                   | Own file holding a path              |
| Inode                 | Same                                       | Different                            |
| `ls -l`               | Looks normal, link count above 1           | `l`, `name -> target`                |
| Size                  | Same as file                               | Length of path (`a.txt` → 5)         |
| Cross filesystems     | No                                         | Yes                                  |
| To directories        | No (only `.` and `..`, made by the kernel) | Yes                                  |
| Target can be missing | No                                         | Yes (dangling)                       |
| Original deleted      | Still works                                | Breaks                               |
| "Original"?           | None                                       | The target                           |
| Permissions           | Shared                                     | `lrwxrwxrwx` ignored. Target's apply |

## After `rm original`

![Delete original](diagrams/delete-original.png)

## Gotchas

| Gotcha                   | Remember                                                                                  |
| ------------------------ | ----------------------------------------------------------------------------------------- |
| Relative symlink         | Resolved from the **link's directory**. Moving the link can break it                      |
| `cp` and links           | Follows symlinks (copies content). `cp -P`/`-a` copies the link. `cp -l` makes hard links |
| Deleted but open         | Still uses space (`df` full, `du` small). Restart the process or truncate                 |
| Editors                  | Some save via new file + rename, breaking hard-link sharing                               |
| `fs.protected_hardlinks` | Can only hard-link files you own (or can read and write)                                  |
| Directory link count     | New dir = 2 (name + `.`), +1 per subdirectory (its `..`) on ext4                          |
| `ln -sf` on a dir link   | Add `-n` (`ln -sfn`), or the new link lands **inside** the directory                      |

## Commands

| Command                                       | Does                                                  |
| --------------------------------------------- | ----------------------------------------------------- |
| `ln a b` / `ln -s a b`                        | Hard / symbolic link                                  |
| `ln -sf a b` · `ln -sfn a b`                  | Replace existing link · replace a link to a directory |
| `ls -li`, `stat`                              | Inode number, link count                              |
| `readlink l` · `readlink -f l` · `realpath l` | Stored target · fully resolved path                   |
| `namei path`                                  | Each step of a path, following links                  |
| `find . -type l` · `find . -xtype l`          | Symlinks · broken symlinks                            |
| `find / -xdev -samefile f` · `-inum N`        | All names of one inode                                |
| `df -i`                                       | Inode usage                                           |

## Real uses

Symlink: `libz.so.1 -> libz.so.1.3`, `/bin -> usr/bin`, `/etc/alternatives`, `current` releases, systemd enable/mask. Hard link: `rsync --link-dest` snapshots, BusyBox. Atomic switch: `ln -s new tmp && mv -T tmp current`.

## Four-beat narration

1. Name vs path (one sentence)
2. Inode model
3. Consequences: delete original, filesystem and directory limits
4. Example: `/bin -> usr/bin`, systemd, backups

## Do not say

- "A hard link is a copy."
- "Deleting frees space."
