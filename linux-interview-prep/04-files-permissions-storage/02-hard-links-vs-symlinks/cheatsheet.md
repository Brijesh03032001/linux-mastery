# Cheat Sheet: Hard Links vs Symlinks (Q11)

## The answer in one line
**A hard link is another name for the same inode. A symlink is a separate small file containing a path.**

![Inode model](diagrams/inode-model.png)

## The model
- **Directory entry** = name → inode number. **Inode** = metadata + link count + data pointers (no name). **Data blocks** = contents.
- `rm` = `unlink`: removes one name, link count minus 1. Data freed at **count 0 and not open**.

## Side by side

| | Hard link | Symlink |
|---|---|---|
| Is | Another name, same inode | Own file holding a path |
| Inode | Same | Different |
| `ls -l` | Looks normal, link count above 1 | `l`, `name -> target` |
| Size | Same as file | Length of path |
| Cross filesystems | No | Yes |
| To directories | No | Yes |
| Target can be missing | No | Yes (dangling) |
| Original deleted | Still works | Breaks |
| "Original"? | None | The target |
| Permissions | Shared | Link's ignored. Target's apply |

## After `rm original`

![Delete original](diagrams/delete-original.png)

## Gotchas
- Relative symlink resolves from the **link's directory**. Moving the link can break it.
- `cp` follows symlinks (copies content). `cp -P`/`-a` copies the link. `cp -l` makes hard links.
- Deleted-but-open file still uses space (`df` full, `du` small). Restart process or truncate.
- Some editors save via new file + rename, breaking hard-link sharing.
- `fs.protected_hardlinks` restricts linking to files you do not own.

## Commands

| Command | Does |
|---|---|
| `ln a b` / `ln -s a b` | Hard / symbolic link |
| `ln -sf a b` | Replace existing link |
| `ls -li`, `stat` | Inode, link count |
| `readlink -f` | Resolve symlink |
| `find . -xtype l` | Broken symlinks |
| `find / -samefile f` | All names of an inode |
| `df -i` | Inode usage |

## Real uses
Symlink: `libc.so.6`, `/bin -> usr/bin`, `/etc/alternatives`, `current` releases, systemd enable/mask. Hard link: `rsync --link-dest` snapshots, BusyBox.

## Four-beat narration
1. Name vs path (one sentence)
2. Inode model
3. Consequences: delete original, filesystem and directory limits
4. Example: `/bin -> usr/bin`, systemd, backups

## Do not say
- "A hard link is a copy."
- "Deleting frees space."
