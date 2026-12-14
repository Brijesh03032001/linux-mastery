---
name: rmdir
category: Working with files
summary: Remove directories, but only when they are empty.
synopsis: rmdir [OPTION]... DIRECTORY...
package: coreutils
level: beginner
related: rm, mkdir, find, ls
lessons: files-permissions-storage/files-and-text-tools
tags: directory, delete, empty, safety
---

## In one sentence

`rmdir` ("remove directory") deletes a directory only if it is **empty**, which makes it the safe way
to clean up.

## How to think about it

Think of `rmdir` as `rm` with a built-in safety catch. It asks the kernel to remove a directory, and
the kernel refuses if the directory still contains any name, even a hidden one. Nothing inside can be
lost by mistake, because if there is anything inside, nothing happens.

| Tool        | Removes a directory with contents?   |
| ----------- | ------------------------------------ |
| `rmdir dir` | No: fails with `Directory not empty` |
| `rm -d dir` | No: the same rule as `rmdir`         |
| `rm -r dir` | Yes: deletes everything inside first |

> **Key idea** Reach for `rmdir` first. If it complains that the directory is not empty, look inside
> before deciding whether `rm -r` is really what you want.

## Options you will actually use

| Option                       | What it does                                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `-p`                         | Also remove each parent in the path once it becomes empty (`rmdir -p a/b/c` removes `c`, then `b`, then `a`) |
| `-v`                         | Print a message for each directory removed                                                                   |
| `--ignore-fail-on-non-empty` | Stay quiet about directories that are not empty, and remove the rest                                         |
| `--`                         | End of options, so `rmdir -- -tmp` removes a directory whose name starts with a dash                         |

## Examples

### Remove an empty directory

```bash
$ rmdir empty-folder
```

No output means success.

### See why a directory will not go away

```bash
$ rmdir photos
rmdir: failed to remove 'photos': Directory not empty
$ ls -A photos
.thumbnails
```

Plain `ls` would show nothing; `ls -A` reveals the hidden entry that keeps the directory non-empty.

### Remove a chain of empty directories

```bash
$ mkdir -p a/b/c
$ rmdir -pv a/b/c
rmdir: removing directory, 'a/b/c'
rmdir: removing directory, 'a/b'
rmdir: removing directory, 'a'
```

`-p` walks back up the path, removing each directory that is now empty.

### Clean up every empty directory under a tree

```bash
$ find ~/projects -mindepth 1 -type d -empty -delete
```

When there are many empty directories, [`find`](/commands/find) can locate and remove them in one go.
`-delete` works from the deepest level up, so parents that become empty are removed too;
`-mindepth 1` protects `~/projects` itself.

### Try to remove a file by mistake

```bash
$ rmdir notes.txt
rmdir: failed to remove 'notes.txt': Not a directory
```

`rmdir` only ever removes directories, so it cannot take a file with it.

## Common mistakes

- **"It looks empty, but `rmdir` says it is not."** Hidden files (names starting with `.`) count. List
  them with `ls -A`.
- **Using `rm -rf` out of habit for a directory that should be empty.** If it unexpectedly contains
  files, `rm -rf` deletes them silently. `rmdir` would have stopped and told you.
- **Removing a directory that is in use.** If a shell is sitting inside it, the removal still succeeds,
  but that shell is left in a directory that no longer exists. `cd` somewhere else first.

> **Try it** In the [playground](/playground), run `mkdir -p box/inner`, `touch box/inner/.keep`,
> `rmdir box/inner` (read the error), `ls -A box/inner`, then `rm box/inner/.keep` and
> `rmdir -pv box/inner`.

## Good to know

- You need write and execute permission on the **parent** directory to remove a directory, exactly as
  for deleting a file.
- A mount point that has something mounted on it cannot be removed; the kernel reports it as busy.
