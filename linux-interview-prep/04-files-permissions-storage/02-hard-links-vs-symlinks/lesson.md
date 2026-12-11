# Lesson 4.2: Hard Links vs Symbolic Links

> **Interview question (Q11):** "What is the difference between a hard link and a symlink?"
> **Priority:** High. **Reading time:** about 25 minutes.
> **Builds on:** Lesson 1.3 (filesystem layout). The key idea is the **inode**, introduced below.

## What you will be able to do after this lesson

- Explain what an inode is and why a file's name is not part of the file.
- Define hard link and symbolic link in one sentence each, using the inode model.
- Predict what happens to each when the original is deleted, moved or copied.
- State the limits of each (same filesystem, directories, dangling links).
- Give real uses of each.

All behaviours in this lesson were tested before being written down.

---

## 1. Start with a library

In a library, the **book** sits on one shelf. The **catalogue cards** tell you where to find it.

- A **hard link** is a **second catalogue card for the very same book**. Both cards point to the shelf. If you throw away the first card, the second still leads to the book. The book only leaves the library when the **last** card is gone.
- A **symbolic link** (symlink, soft link) is a **card that says "see the card titled *a.txt*"**. It does not point at the book. It points at *another card by name*. If that other card is thrown away, the note leads nowhere.

This is the whole lesson in two sentences. Everything else follows from understanding what the "card" and the "book" really are on a Linux filesystem.

---

## 2. The model: names, inodes and data

On a Linux filesystem such as ext4, a file is made of three separate things.

| Piece | What it holds |
|---|---|
| **Data blocks** | The contents of the file |
| **Inode** | Everything *about* the file except its name: owner, group, permissions, size, timestamps, the **link count**, and pointers to the data blocks. Identified by a number |
| **Directory entry** | A line in a directory that maps a **name** to an **inode number** |

Two facts follow:

1. **The name is not stored in the file.** It lives in the directory. A file can have several names, or momentarily none.
2. **"Deleting" a file removes a name.** The system call is literally `unlink`. It removes one directory entry and lowers the inode's **link count** by one. When the link count reaches **0** and **no process has the file open**, the system frees the inode and its data.

You can see inode numbers with `ls -i` and everything about an inode with `stat`.

---

## 3. Hard link

> A hard link is an additional directory entry (an additional name) that points to the **same inode** as an existing file.

![The inode model for hard links and symbolic links](diagrams/inode-model.png)

Created with `ln a.txt hard.txt`. After that:

- `a.txt` and `hard.txt` show the **same inode number** and a **link count of 2**.
- They are **equal**. There is no "original" and no "copy". Neither name is more real than the other.
- Edit through either name and the other shows the change, because it is the same file.
- Same permissions, owner and timestamps, since those are stored in the shared inode. Changing them through one name changes them for both.

Tested output: both names showed inode `129657244`, link count `2`, and the same size.

**Limits:**

| Limit | Why |
|---|---|
| **Same filesystem only** | Inode numbers are unique only within one filesystem. A directory entry cannot point into another one |
| **Not to directories** | It could create loops in the tree and confuse tools like `find` and `fsck`. (The kernel manages `.` and `..` itself.) Tested: `ln d dhard` fails with "Is a directory" on macOS, and Linux also refuses |
| **Cannot tell which is "original"** | There is no original |

Also: for security, Linux can restrict hard links to files you do not own (`fs.protected_hardlinks`, on by default on most distributions).

---

## 4. Symbolic link

> A symbolic link is a **separate, tiny file** of its own type (`l`) whose content is a **path**. The kernel reads that path and follows it whenever you open the link.

Created with `ln -s a.txt soft.txt`. After that:

- `soft.txt` has its **own inode** (a different number), and its **size is the length of the path it stores**. Tested: `a.txt` has 5 characters, and the link's size was `5`.
- Opening `soft.txt` makes the kernel read the stored path, `a.txt`, and open that instead. This is called *following* or *resolving* the link.
- The link and its target are **independent**. They have different inodes, permissions and timestamps.
- `ls -l` shows `lrwxrwxrwx` for any symlink. Those permissions are meaningless. **The target's permissions are what count.**

**Abilities:**

| Ability | Detail |
|---|---|
| **Cross filesystems** | The path is just text, so it can point anywhere, even to another disk or network mount |
| **Point to directories** | Tested: `ln -s d dsoft` works |
| **Point to something that does not exist (yet)** | Called a **dangling** or **broken** link |
| **Relative or absolute** | A relative target is resolved from the **directory containing the link**, not from where you are standing |

**Gotcha.** A relative link depends on its own location. Tested: a link `sub/rel.txt -> ../hard.txt` worked, but after `mv sub/rel.txt .` it broke, because `../hard.txt` from the new location pointed nowhere.

---

## 5. What happens when you delete, move or copy

![Deleting the original name](diagrams/delete-original.png)

Tested on a file `a.txt` with a hard link `hard.txt` and a symlink `soft.txt`:

| Action | Hard link | Symlink |
|---|---|---|
| **`rm a.txt`** (remove the original name) | `hard.txt` still works. Link count falls from 2 to 1. Data is intact | `soft.txt` becomes **dangling**: `cat: soft.txt: No such file or directory` |
| **`mv a.txt elsewhere`** | The hard link still works, since the inode did not change | The symlink breaks, because the path it stored is gone |
| **Rename the link itself** | Fine. Just a new name for the same inode (tested: the inode stayed `129657244`) | Fine for absolute links. Relative links may break if the new location changes what the path means |
| **Write through the link** | Changes the shared file | Changes the target's file (it follows) |
| **Last name removed** | Data freed when link count hits 0 and nothing has it open | Removing the symlink never touches the target |
| **`cp link newfile`** | `cp` copies the contents. New file, new inode | By default `cp` follows a symlink and copies the **target's contents**. `cp -P` or `cp -a` copies the link itself |

**An extra point about "deleted but still occupying space".** If a process still has a file open when its last name is removed, the data remains until the process closes it. That is why a deleted log file can keep using disk space (`df` shows full, `du` does not). The fix is to restart the process or truncate the file. (Lesson 4.4.)

---

## 6. Side by side

| | Hard link | Symbolic link |
|---|---|---|
| What it is | Another **name** for the same inode | A separate file containing a **path** |
| Inode | **Same** as the target | **Own** inode |
| Shown by `ls -l` | Looks like a normal file, link count above 1 | `l` type, `name -> target` |
| Size | Same as the file | Length of the stored path |
| Cross filesystems | **No** | **Yes** |
| Link to a directory | **No** | **Yes** |
| Target can be missing | No. A hard link always has a file | **Yes** (dangling) |
| Original deleted | Data survives while another name exists | Link **breaks** |
| Which is the "original"? | Neither | The target |
| Permissions | Shared (same inode) | Link's own are ignored. Target's apply |
| Typical command | `ln target name` | `ln -s target name` |

**One-line rule of thumb:** a hard link is *another name for the file*. A symlink is *a pointer to a name*.

---

## 7. Where each is used in the real world

| Use | Type | Example |
|---|---|---|
| Library versioning | Symlink | `libc.so.6 -> libc-2.39.so`, so programs link to a stable name while the file changes |
| The `/bin` to `/usr/bin` merge | Symlink | On modern Ubuntu, `/bin -> usr/bin` (you saw this in your own `ls -l /` output) |
| Alternatives system | Symlink | `/etc/alternatives/editor -> /usr/bin/vim.basic` |
| **systemd enable and mask** | Symlink | `enable` creates a link in a `.wants` directory, `mask` links a unit to `/dev/null` (Lesson 6.2) |
| Release switching | Symlink | `current -> releases/2026-12-10`, repointed atomically to deploy |
| Space-efficient snapshots and backups | Hard link | `rsync --link-dest` and tools like rsnapshot hard-link unchanged files between snapshots |
| Multi-call binaries | Either | BusyBox exposes many commands as links to one binary |

---

## 8. Commands to know

| Command | Does |
|---|---|
| `ln target name` | Create a hard link |
| `ln -s target name` | Create a symbolic link |
| `ln -sf target name` | Replace an existing link |
| `ls -li` | Show inode numbers and link counts |
| `stat file` | Full inode information |
| `readlink name`, `readlink -f name` | Show a symlink's target, or the fully resolved path |
| `find . -type l` | Find symlinks |
| `find . -xtype l` | Find broken symlinks |
| `find / -samefile file` or `find / -inum N` | Find all names of one inode |
| `df -i` | Inode usage per filesystem |

---

## 9. Common misconceptions

| What people say | What is true |
|---|---|
| "A hard link is a copy." | It is the same file with a second name. No data is duplicated. |
| "The hard link points to the original." | It points to the same inode. There is no original. |
| "A symlink is like a Windows shortcut, nothing more." | Close, but the kernel resolves symlinks transparently for almost every operation. |
| "Deleting a file frees space." | Deleting removes a name. Space is freed only when the link count reaches 0 and nothing holds the file open. |
| "Symlink permissions matter." | `lrwxrwxrwx` is ignored. The target's permissions apply. |
| "Hard links work across disks." | Only within one filesystem. |
| "A symlink always works if the target exists." | A relative symlink depends on where the link sits. |

---

## 10. Tell it like this

**Step 1. The one-sentence answer (15 seconds).**
> "A hard link is another **name** for the same file, pointing to the same inode, while a symbolic link is a **separate small file that contains a path** to another name."

**Step 2. The inode explanation (25 seconds).**
> "On a Linux filesystem, a file's data and metadata live in an inode, and directories just map names to inode numbers. A hard link adds another directory entry for the same inode, so both names are equal and the link count goes up. A symlink gets its own inode, and its content is just the target path, which the kernel follows when you open it."

**Step 3. The behavioural difference (25 seconds).**
> "That's why, if you delete the original name, a hard link still works, because the data stays until the link count reaches zero, but a symlink breaks and becomes dangling. And it's why hard links can't cross filesystems or point to directories, since inode numbers only mean something within one filesystem, while symlinks can do both."

**Step 4. A real example (15 seconds).**
> "Symlinks are everywhere, like `/bin` pointing to `/usr/bin` on Ubuntu, or the symlinks systemd uses when you enable a service. Hard links are used, for example, by backup tools to snapshot without duplicating unchanged files."

Total: about 80 seconds.

---

## 11. Self-test

<details>
<summary>1. What is an inode?</summary>

The filesystem structure holding a file's metadata (owner, permissions, size, timestamps, link count, block pointers). It does not contain the name.
</details>

<details>
<summary>2. Where is a file's name stored?</summary>

In a directory entry, which maps a name to an inode number.
</details>

<details>
<summary>3. If I <code>rm</code> the original file, what happens to a hard link and a symlink to it?</summary>

The hard link still works, since the data stays until the link count is 0. The symlink becomes dangling.
</details>

<details>
<summary>4. Why can't a hard link cross filesystems?</summary>

Inode numbers are unique only within one filesystem, so a directory entry cannot refer to an inode on another.
</details>

<details>
<summary>5. Why can't you hard link a directory?</summary>

It could create loops in the directory tree and break tools that walk it. Symlinks to directories are allowed.
</details>

<details>
<summary>6. How can you tell a hard-linked file from an ordinary one?</summary>

`ls -l` shows a link count greater than 1, and `ls -i` shows the same inode number for each name.
</details>

<details>
<summary>7. What is a dangling symlink and how do you find them?</summary>

A symlink whose target no longer exists. `find . -xtype l`.
</details>

<details>
<summary>8. What does the size of a symlink show?</summary>

The length in bytes of the path it stores.
</details>

---

## 12. One-paragraph summary

On a Linux filesystem, names live in directories and map to inodes, which hold a file's metadata and data pointers. A hard link adds another name for the same inode, raising its link count, so both names are equal and the data survives until the last name is removed. A symbolic link is a separate small file that stores a path, so it can cross filesystems and point to directories, but it breaks if the target is removed or moved. Hard links are limited to one filesystem and cannot point to directories. Symlinks are far more common in everyday use.

**Next:** `interview-prep.md` and `cheatsheet.md`, then Lesson 4.3 (users, groups and permissions).
