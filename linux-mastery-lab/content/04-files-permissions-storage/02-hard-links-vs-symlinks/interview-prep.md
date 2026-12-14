# Interview Prep: Hard Links vs Symlinks (Q11)

## The question, word for word

> "What is the difference between a hard link and a symlink?"

**Type:** "A vs B". Shape: one-line definition of each, the inode explanation (this is what shows depth), the behavioural consequence, one real example.

**What the interviewer is listening for:** "inode", "another name for the same file" vs "a file containing a path", what happens when the original is deleted, and the limits (filesystem boundary, directories).

---

## The 30-second answer

> "A hard link is another name for the same file. It points to the same inode, so both names are equal and the data lives until the last name is removed. A symbolic link is a separate small file that contains a path to another name. So if you delete the original, a hard link still works but a symlink breaks. Hard links can't cross filesystems or point to directories. Symlinks can do both."

---

## The narrated answer (about 80 seconds)

| Beat                   | Say                                                                                                                                                                                                                                                                                                                                                       | Delivery                                              |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| **1. One sentence**    | "A hard link is another **name** for the same file, pointing to the same inode, while a symbolic link is a **separate small file that contains a path** to another name."                                                                                                                                                                                 | Stress "name" and "path". They are the two key words. |
| **2. The inode model** | "On a Linux filesystem, a file's data and metadata live in an inode, and directories just map names to inode numbers. A hard link adds another directory entry for the same inode, so both names are equal and the link count goes up. A symlink gets its own inode, and its content is just the target path, which the kernel follows when you open it." | Slow and clear. This is the core.                     |
| **3. Consequences**    | "That's why, if you delete the original name, a hard link still works, because the data stays until the link count reaches zero, but a symlink breaks and becomes dangling. And it's why hard links can't cross filesystems or point to directories, since inode numbers only mean something within one filesystem, while symlinks can do both."          | "That's why" shows you reason from the model.         |
| **4. Real example**    | "Symlinks are everywhere, like `/bin` pointing to `/usr/bin` on Ubuntu, or the symlinks systemd uses when you enable a service. Hard links are used, for example, by backup tools to snapshot without duplicating unchanged files."                                                                                                                       | Light and quick.                                      |

---

## Follow-up questions and answers

**Q. What is an inode?**
The filesystem's record of a file: owner, group, permissions, size, timestamps, link count and pointers to its data blocks. It does not hold the name. Names live in directory entries that map to inode numbers.

**Q. What happens when you `rm` a file?**
It removes one directory entry (the `unlink` system call) and decrements the link count. The data is freed only when the link count reaches zero and no process still has the file open.

**Q. How can you tell two names are hard links to the same file?**
`ls -i` shows the same inode number, and `ls -l` shows a link count above 1. `find / -samefile name` finds all names.

**Q. Why can't hard links cross filesystems?**
Inode numbers are unique only inside one filesystem, so a directory entry can only refer to inodes in its own filesystem.

**Q. Why can't you hard-link a directory?**
It could create cycles in the directory tree, which would confuse tools such as `find`, `du` and `fsck`. Apart from its name, the only links to a directory are `.` and `..`, which the kernel creates itself. Symlinks to directories are allowed.

**Q. What is a dangling symlink?**
A symlink whose target does not exist. Opening it gives "No such file or directory". `find . -xtype l` lists them.

**Q. What is the permission of a symlink?**
`ls -l` shows `lrwxrwxrwx`, but those bits are ignored. The permissions of the target decide what you can do.

**Q. What is the size of a symlink?**
The length of the path it stores. A link to `a.txt` is 5 bytes.

**Q. What is the difference between a relative and an absolute symlink?**
An absolute target starts with `/` and works from anywhere. A relative target is resolved from the directory containing the link, so moving the link can break it.

**Q. If I edit a file through a hard link, does the other name change?**
Yes, they are the same file. Be aware that some editors save by writing a new file and renaming it, which gives the edited name a new inode and breaks the sharing.

**Q. What happens to a hard link when the original is moved?**
Nothing. Moving or renaming within a filesystem changes only a directory entry. The inode is the same, so all the other names still work.

**Q. What does `cp` do with a symlink?**
By default it follows the link and copies the target's contents. `cp -P` or `cp -a` copies the link itself. `cp -l` makes hard links instead of copies.

**Q. What is the disk-full-but-nothing-big mystery with deleted files?**
A process still has a deleted file open. The name is gone and the link count is already zero, but the kernel frees the inode and its data only when the last process closes the file, so the space stays used. `df` counts it and `du` cannot see it. Restart the process or truncate the file.

**Q. What is `df -i` for?**
Shows inode usage. A filesystem can run out of inodes (many small files) while having free space.

**Q. Give real uses of each.**
Symlinks: shared-library versioning (`libz.so.1 -> libz.so.1.3`), `/bin -> usr/bin`, `/etc/alternatives`, release `current` links, systemd `enable`/`mask`. Hard links: snapshot backups with `rsync --link-dest`, BusyBox multi-call binaries.

---

## Traps to avoid

| Trap                                       | Say this instead                                                            |
| ------------------------------------------ | --------------------------------------------------------------------------- |
| "A hard link is a copy."                   | "Same file, another name."                                                  |
| "The hard link points to the original."    | "There is no original. Both names are equal."                               |
| "A symlink is a shortcut" and nothing else | "A file containing a path, resolved by the kernel."                         |
| Forgetting the inode                       | Always mention it. It is the model that explains everything                 |
| "Deleting frees the space."                | "Deleting removes a name. Space is freed when the link count reaches zero." |

## If you blank out

> "A hard link is a second name for the same file. A symlink is a file that points to a path. Delete the original, and the hard link still works, but the symlink breaks."

## Delivery notes

- The hotel or library analogy is optional. In a technical interview the inode explanation lands better.
- Be ready for "why can't hard links cross filesystems", which is the natural next question.
