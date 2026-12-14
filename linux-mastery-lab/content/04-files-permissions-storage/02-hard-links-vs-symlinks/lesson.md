# Lesson 4.2: Hard Links vs Symbolic Links

> **Interview question (Q11):** "What is the difference between a hard link and a symlink?"
> **Priority:** High. **Reading time:** about 30 minutes.
> **Builds on:** Lesson 1.3 (filesystem layout). The key idea is the **inode**, introduced below.

## What you will be able to do after this lesson

- Explain what an inode is and why a file's name is not part of the file.
- Define hard link and symbolic link in one sentence each, using the inode model.
- Predict what happens to each when the original is deleted, moved or copied.
- State the limits of each (same filesystem, directories, dangling links).
- Give real uses of each.

---

## 1. Start with a library

In a library, the **book** sits on one shelf. The **catalogue cards** tell you where to find it.

- A **hard link** is a **second catalogue card for the very same book**. Both cards point to the shelf. If you throw away the first card, the second still leads to the book. The book only leaves the library when the **last** card is gone.
- A **symbolic link** (symlink, soft link) is a **card that says "see the card titled _a.txt_"**. It does not point at the book. It points at _another card, by its title_. If that other card is thrown away, the note leads nowhere.

This is the whole lesson in two sentences. Everything else follows from understanding what the "card" and the "book" really are on a Linux filesystem.

> **Analogy** Where the library picture breaks: a real catalogue card carries a lot of information about the book. A Linux "card" carries almost nothing: only a name and a number. Everything else, including who may read the file, is stored with the file itself.

---

## 2. The model: names, inodes and data

On a Linux filesystem such as ext4, a file is made of three separate things.

| Piece               | What it holds                                                                                                                                                                               |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Data blocks**     | The contents of the file                                                                                                                                                                    |
| **Inode**           | Everything _about_ the file except its name: owner, group, permissions, size, timestamps, the **link count**, and pointers to the data blocks. Identified by a number, the **inode number** |
| **Directory entry** | One line in a directory that maps a **name** to an **inode number**                                                                                                                         |

The **link count** is the number of directory entries (names) that point to an inode.

```mermaid title="From a name to the data"
flowchart LR
  N["directory entry: a.txt"] -->|"inode number"| I["inode: owner, permissions, size, link count"]
  I -->|"block pointers"| D["data blocks: the contents"]
```

You can see this with real commands. [`ls -i`](/commands/ls) adds the inode number in front of each name, and [`stat`](/commands/stat) prints everything the inode holds:

```bash
$ echo hello > a.txt
$ ls -li a.txt
1310722 -rw-rw-r-- 1 ana ana 6 Dec 14 10:15 a.txt
```

Reading the line from the left: inode number `1310722`, permissions, **link count `1`** (one name), owner, group, size 6 bytes (five letters plus the newline `echo` adds), date, name. The inode number, permissions, owner and date will differ on your machine.

Two facts follow from the model:

1. **The name is not stored in the file.** It lives in the directory. A file can have several names, or briefly none.
2. **"Deleting" a file removes a name.** The system call `rm` uses is literally called `unlink`. It removes one directory entry and lowers the inode's link count by one. When the link count reaches **0** and **no process has the file open**, the system frees the inode and its data.

```mermaid title="What rm really does"
flowchart TD
  R["rm name"] --> U["remove that directory entry"]
  U --> L["link count minus 1"]
  L --> Q{"link count now 0?"}
  Q -->|"no"| K["file lives on under its other names"]
  Q -->|"yes"| O{"still open in a process?"}
  O -->|"yes"| W["data kept until the last close"]
  O -->|"no"| F["inode and data blocks freed"]
```

> **Key idea** A directory maps names to inode numbers. The inode is the file. A hard link adds a name; a symbolic link adds a whole new small file that contains a path.

---

## 3. Hard link

> **Note** A hard link is an additional directory entry (an additional name) that points to the **same inode** as an existing file.

![The inode model for hard links and symbolic links](diagrams/inode-model.png)

Create one with [`ln`](/commands/ln) and look again:

```bash
$ ln a.txt hard.txt
$ ls -li a.txt hard.txt
1310722 -rw-rw-r-- 2 ana ana 6 Dec 14 10:15 a.txt
1310722 -rw-rw-r-- 2 ana ana 6 Dec 14 10:15 hard.txt
$ echo world >> hard.txt
$ cat a.txt
hello
world
```

1. Both names show the **same inode number** and a **link count of 2**.
2. Text appended through `hard.txt` appears when you read `a.txt`, because there is only one file.

What this means:

- The two names are **equal**. There is no "original" and no "copy". Neither name is more real than the other.
- Permissions, owner and timestamps are stored in the shared inode, so they are always the same for both names. Changing them through one name changes them for both.
- No data is duplicated. A hard link costs one directory entry, nothing more.

**Limits:**

| Limit                               | Why                                                                                                                                                            |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Same filesystem only**            | Inode numbers are unique only within one filesystem. A directory entry cannot point into another one                                                           |
| **Not to directories**              | It could create loops in the tree and confuse tools that walk it, such as `find`, `du` and `fsck`. GNU `ln` refuses with "hard link not allowed for directory" |
| **Cannot tell which is "original"** | There is no original                                                                                                                                           |

The kernel does make two kinds of hard links to directories itself: every directory contains `.` (a link to itself) and `..` (a link to its parent). That is why, on ext4, a new empty directory has a link count of **2** (its name in the parent, plus its own `.`), and each subdirectory adds one more (its `..`):

```bash
$ mkdir d
$ ls -ld d
drwxrwxr-x 2 ana ana 4096 Dec 14 10:20 d
```

Also, for security, Linux lets you hard-link a file only if you own it or can both read and write it (the setting `fs.protected_hardlinks`, on by default on Ubuntu and most distributions). This blocks old tricks in shared directories such as `/tmp`, and stops a user from keeping a vulnerable setuid program alive under a second name after it has been upgraded.

> **Common mistake** Expecting a hard link to keep two names in sync after editing with any program. Some editors save by writing a **new** file and renaming it over the old name. That name now points to a new inode, and the other hard link still holds the old contents.

---

## 4. Symbolic link

> **Note** A symbolic link is a **separate, tiny file** of its own type (`l`) whose content is a **path**. The kernel reads that path and follows it whenever you open the link.

```bash
$ ln -s a.txt soft.txt
$ ls -li soft.txt
1310730 lrwxrwxrwx 1 ana ana 5 Dec 14 10:16 soft.txt -> a.txt
$ readlink soft.txt
a.txt
```

What the output shows:

- `soft.txt` has its **own inode** (a different number) and type `l`.
- Its **size is the length of the path it stores**: `a.txt` has 5 characters, so the size is 5.
- `ls -l` shows the stored path after `->`, and [`readlink`](/commands/readlink) prints it on its own.

Opening `soft.txt` makes the kernel read the stored path, `a.txt`, and open that instead. This is called _following_ or _resolving_ the link.

```mermaid title="What the kernel does for cat soft.txt"
flowchart LR
  A["name soft.txt"] --> B["its own inode, type symlink"]
  B --> C["stored text: a.txt"]
  C -->|"look up again, from the link's directory"| D["name a.txt"]
  D --> E["inode of a.txt"]
  E --> F["data blocks"]
```

- The link and its target are **independent**. They have different inodes, permissions and timestamps.
- `ls -l` shows `lrwxrwxrwx` for every symlink on Linux. Those bits are never used. **The target's permissions are what count**, and `chmod` on a symlink changes the target.

**Abilities:**

| Ability                                          | Detail                                                                                                    |
| ------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| **Cross filesystems**                            | The path is just text, so it can point anywhere, even to another disk or a network mount                  |
| **Point to directories**                         | `ln -s d dsoft` works                                                                                     |
| **Point to something that does not exist (yet)** | Called a **dangling** or **broken** link                                                                  |
| **Relative or absolute**                         | A relative target is resolved from the **directory containing the link**, not from where you are standing |

### The relative-path gotcha, step by step

A relative link depends on where the link itself sits.

1. A link `sub/rel.txt -> ../hard.txt` is created inside `sub/`. Read from `sub/`, `../hard.txt` means "`hard.txt` one level up", which exists. It works.
2. `mv sub/rel.txt .` moves the link up one level. Its stored text is still `../hard.txt`.
3. Read from its new directory, `../hard.txt` now points one level **above** that, where there is no `hard.txt`. The link is broken.

The same trap catches people who run `ln -s notes.txt /tmp/n` from their home directory: the link sits in `/tmp`, so it points to `/tmp/notes.txt`. Use an absolute target (`ln -s ~/notes.txt /tmp/n`) when the link lives elsewhere. [`readlink -f`](/commands/readlink) or [`realpath`](/commands/realpath) shows the fully resolved path, and `namei` shows every step of a chain of links.

---

## 5. What happens when you delete, move or copy

![Deleting the original name](diagrams/delete-original.png)

Tested on a file `a.txt` with a hard link `hard.txt` and a symlink `soft.txt`:

| Action                                    | Hard link                                                                  | Symlink                                                                                                           |
| ----------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **`rm a.txt`** (remove the original name) | `hard.txt` still works. Link count falls from 2 to 1. Data is intact       | `soft.txt` becomes **dangling**: `cat: soft.txt: No such file or directory`                                       |
| **`mv a.txt elsewhere`**                  | The hard link still works, since the inode did not change                  | The symlink breaks, because nothing exists at the path it stored                                                  |
| **Rename the link itself**                | Fine. Just a new name for the same inode (the inode number stays the same) | Fine in the same directory. A relative link may break if it moves to another directory                            |
| **Write through the link**                | Changes the shared file                                                    | Changes the target's file (it follows)                                                                            |
| **Last name removed**                     | Data freed when the link count hits 0 and nothing has it open              | Removing the symlink never touches the target                                                                     |
| **`cp link newfile`**                     | `cp` copies the contents. New file, new inode                              | By default `cp` follows a symlink and copies the **target's contents**. `cp -P` or `cp -a` copies the link itself |

**Deleted but still occupying space.** If a process still has a file open when its last name is removed, the data remains until the process closes it. That is why a deleted log file can keep using disk space: `df` shows the disk full, `du` does not find the space. The fix is to restart the process or truncate the file. (Lesson 4.4.)

> **Try it** In the [playground](/playground), run `echo hello > a.txt`, `ln a.txt hard.txt`, `ln -s a.txt soft.txt` and `ls -li`. Compare the inode numbers and link counts. Then `rm a.txt`, `cat hard.txt` (still works), `cat soft.txt` (broken) and `find . -xtype l` to list the broken link.

---

## 6. Side by side

|                          | Hard link                                    | Symbolic link                          |
| ------------------------ | -------------------------------------------- | -------------------------------------- |
| What it is               | Another **name** for the same inode          | A separate file containing a **path**  |
| Inode                    | **Same** as the target                       | **Own** inode                          |
| Shown by `ls -l`         | Looks like a normal file, link count above 1 | `l` type, `name -> target`             |
| Size                     | Same as the file                             | Length of the stored path              |
| Cross filesystems        | **No**                                       | **Yes**                                |
| Link to a directory      | **No**                                       | **Yes**                                |
| Target can be missing    | No. A hard link always has a file            | **Yes** (dangling)                     |
| Original deleted         | Data survives while another name exists      | Link **breaks**                        |
| Which is the "original"? | Neither                                      | The target                             |
| Permissions              | Shared (same inode)                          | Link's own are ignored. Target's apply |
| Typical command          | `ln target name`                             | `ln -s target name`                    |

**One-line rule of thumb:** a hard link is _another name for the file_. A symlink is _a pointer to a name_.

---

## 7. Where each is used in the real world

| Use                                   | Type      | Example                                                                                                                                                          |
| ------------------------------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Library versioning                    | Symlink   | `libz.so.1 -> libz.so.1.3` (the version differs between releases), so programs load a stable name while the real file changes on upgrade                         |
| The `/bin` to `/usr/bin` merge        | Symlink   | On modern Ubuntu, `/bin -> usr/bin` (you saw this in your own `ls -l /` output)                                                                                  |
| Alternatives system                   | Symlink   | `/usr/bin/editor -> /etc/alternatives/editor -> /bin/nano`. Choosing another editor repoints the second link                                                     |
| **systemd enable and mask**           | Symlink   | `enable` creates a link in a `.wants` directory, `mask` links a unit to `/dev/null` ([Lesson 6.2](../../06-systemd-and-services/02-stop-disable-mask/lesson.md)) |
| Release switching                     | Symlink   | `current -> releases/2026-12-10`, repointed in one step to deploy or roll back                                                                                   |
| Space-efficient snapshots and backups | Hard link | `rsync --link-dest` and tools like rsnapshot hard-link unchanged files between snapshots                                                                         |
| Multi-call binaries                   | Either    | BusyBox exposes many commands as links to one binary                                                                                                             |

For release switching, `ln -sfn releases/new current` replaces the link, but it removes the old link and then creates the new one, so for a moment `current` does not exist. For a truly atomic switch, create the new link under a temporary name and rename it over the old one, because a rename is atomic: `ln -s releases/new tmp && mv -T tmp current`.

---

## 8. Commands to know

| Command                                                     | Does                                                                                                                 |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| [`ln`](/commands/ln) `target name`                          | Create a hard link                                                                                                   |
| `ln -s target name`                                         | Create a symbolic link                                                                                               |
| `ln -sf target name`                                        | Replace an existing link                                                                                             |
| `ln -sfn target name`                                       | Replace a link that points to a **directory** (without `-n`, `ln` would create the new link _inside_ that directory) |
| `ls -li`                                                    | Show inode numbers and link counts                                                                                   |
| [`stat`](/commands/stat) `file`                             | Full inode information                                                                                               |
| [`readlink`](/commands/readlink) `name`, `readlink -f name` | Show a symlink's stored target, or the fully resolved path                                                           |
| [`realpath`](/commands/realpath) `name`                     | The fully resolved absolute path                                                                                     |
| [`namei`](/commands/namei) `path`                           | Every component of a path, following each link                                                                       |
| [`find`](/commands/find) `. -type l`                        | Find symlinks                                                                                                        |
| `find . -xtype l`                                           | Find broken symlinks                                                                                                 |
| `find / -samefile file` or `find / -inum N`                 | Find all names of one inode (stay on one filesystem with `-xdev`)                                                    |
| [`df`](/commands/df) `-i`                                   | Inode usage per filesystem                                                                                           |

---

## 9. Common misconceptions

| What people say                                       | What is true                                                                                                |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| "A hard link is a copy."                              | It is the same file with a second name. No data is duplicated.                                              |
| "The hard link points to the original."               | It points to the same inode. There is no original.                                                          |
| "A symlink is like a Windows shortcut, nothing more." | Close, but the kernel resolves symlinks transparently for almost every operation.                           |
| "Deleting a file frees space."                        | Deleting removes a name. Space is freed only when the link count reaches 0 and nothing holds the file open. |
| "Symlink permissions matter."                         | `lrwxrwxrwx` is ignored. The target's permissions apply.                                                    |
| "Hard links work across disks."                       | Only within one filesystem.                                                                                 |
| "A symlink always works if the target exists."        | A relative symlink depends on where the link sits.                                                          |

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

The filesystem's record of a file: owner, group, permissions, size, timestamps, link count and pointers to the data blocks. It does not contain the name.
</details>

<details>
<summary>2. Where is a file's name stored?</summary>

In a directory entry, which maps a name to an inode number.
</details>

<details>
<summary>3. If I <code>rm</code> the original file, what happens to a hard link and a symlink to it?</summary>

The hard link still works, since the data stays until the link count is 0. The symlink becomes dangling, because nothing exists at the path it stores.
</details>

<details>
<summary>4. Why can't a hard link cross filesystems?</summary>

Inode numbers are unique only within one filesystem, so a directory entry cannot refer to an inode on another.
</details>

<details>
<summary>5. Why can't you hard link a directory?</summary>

It could create loops in the directory tree and break tools that walk it. Only the kernel makes directory links, the `.` and `..` entries. Symlinks to directories are allowed.
</details>

<details>
<summary>6. How can you tell a hard-linked file from an ordinary one?</summary>

`ls -l` shows a link count greater than 1, and `ls -i` shows the same inode number for each name. `find / -samefile name` lists all the names.
</details>

<details>
<summary>7. What is a dangling symlink and how do you find them?</summary>

A symlink whose target no longer exists. `find . -xtype l`.
</details>

<details>
<summary>8. What does the size of a symlink show?</summary>

The length in bytes of the path it stores. A link to `a.txt` has size 5.
</details>

<details>
<summary>9. A file has a link count of 3. You <code>rm</code> one of its names. Is any disk space freed?</summary>

No. The link count drops to 2 and the inode and data stay, reachable through the two remaining names. Space is freed only when the count reaches 0 and no process has the file open.
</details>

<details>
<summary>10. In your home directory you run <code>ln -s notes.txt /tmp/n</code>. Why is <code>/tmp/n</code> broken?</summary>

The link stores the relative path `notes.txt`, which is resolved from the link's own directory, `/tmp`. It points to `/tmp/notes.txt`, which does not exist. Use an absolute target: `ln -s ~/notes.txt /tmp/n`.
</details>

<details>
<summary>11. Why does a new, empty directory show a link count of 2 in <code>ls -ld</code>?</summary>

Two directory entries point to its inode: its name in the parent directory, and its own `.` entry. Each subdirectory you create inside it adds one more, through that subdirectory's `..`.
</details>

---

## 12. One-paragraph summary

On a Linux filesystem, names live in directories and map to inodes, which hold a file's metadata and data pointers. A hard link adds another name for the same inode, raising its link count, so both names are equal and the data survives until the last name is removed and nothing holds the file open. A symbolic link is a separate small file that stores a path, so it can cross filesystems and point to directories, but it breaks if the target is removed or moved, and a relative path is resolved from the link's own directory. Hard links are limited to one filesystem and cannot point to directories. Symlinks are far more common in everyday use.

**Next:** `interview-prep.md` and `cheatsheet.md`, then Lesson 4.3 (users, groups and permissions).
