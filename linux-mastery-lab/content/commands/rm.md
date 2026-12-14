---
name: rm
category: Working with files
summary: Remove files and, with -r, whole directory trees, permanently.
synopsis: rm [OPTION]... [FILE]...
package: coreutils
level: beginner
related: rmdir, find, mv, ln, ls
lessons: files-permissions-storage/files-and-text-tools, files-permissions-storage/hard-links-vs-symlinks
tags: delete, remove, recursive, safety
---

## In one sentence

`rm` ("remove") deletes names from directories, and there is **no recycle bin**: what it removes is
gone.

## How to think about it

`rm` does not "erase" a file. It removes one **name** (a directory entry) and lowers the file's
**link count**, the number of names pointing to it. The kernel frees the data only when the link count
reaches zero **and** no running process still has the file open. Two consequences:

1. Deleting depends on the **parent directory**: you need write and execute permission on the
   directory, not on the file. You can delete a read-only file in your own directory.
2. Deleting a big log that a program still has open does not free the space until that program closes
   it or exits.

> **Key idea** Before any `rm -r`, run the same path with `ls` first. Read what it lists. Then delete.

## Options you will actually use

| Option | What it does                                                                    |
| ------ | ------------------------------------------------------------------------------- |
| `-r`   | Remove directories and everything inside them, recursively (`-R` is the same)   |
| `-f`   | Force: never ask, and say nothing about names that do not exist                 |
| `-i`   | Ask before every single removal                                                 |
| `-I`   | Ask once before removing more than three files, or before any recursive removal |
| `-v`   | Print each name as it is removed                                                |
| `-d`   | Remove empty directories (like `rmdir`)                                         |
| `--`   | End of options, so a file named `-f` can be removed with `rm -- -f`             |

## Examples

### Remove a file

```bash
$ rm old.txt
```

No question, no message, no undo.

### Watch what is being removed

```bash
$ rm -v a.txt b.txt
removed 'a.txt'
removed 'b.txt'
```

### Remove a directory and its contents

```bash
$ rm build
rm: cannot remove 'build': Is a directory
$ ls build
app.o  main.o
$ rm -r build
```

`rm` refuses directories unless you add `-r`. Listing first shows exactly what will disappear.

### Delete only if it exists

```bash
$ rm nothere.txt
rm: cannot remove 'nothere.txt': No such file or directory
$ rm -f nothere.txt
```

`-f` makes a missing file a silent success, which is useful in cleanup scripts. It does **not** give
you permission you do not have.

### Remove a file whose name starts with a dash

```bash
$ rm -- -notes.txt
```

Without `--`, `rm` would read `-notes.txt` as a bundle of options. `rm ./-notes.txt` also works.

## Common mistakes

- **An empty variable in a path.** If `DIR` is empty, `rm -rf "$DIR"/*` becomes `rm -rf /*` and
  starts deleting the whole system. (`rm -rf "$DIR"/` becomes `rm -rf /`, which GNU `rm` refuses by
  default, but `/*` is not protected.) Write `rm -rf -- "${DIR:?}"/*`: if `DIR` is empty, bash stops
  with `bash: DIR: parameter null or not set` and runs nothing.
- **A stray space.** `rm -r ~ /backup` (meant `~/backup`) removes your entire home directory, then
  tries `/backup`. Read the line before you press Enter.
- **Believing `-f` means "try harder".** It only silences prompts and missing-file errors. Without
  write permission on the directory you still get `Permission denied`.
- **Expecting free space at once.** If a process holds the file open, `df` shows no change until the
  process lets go.

> **Try it** In the [playground](/playground), run `mkdir -p junk/a`, `touch junk/a/f`, `rm junk`
> (read the error), then `rm -rv junk` and read the order in which `rm` removes things.

## Good to know

- `rm -rv` removes the files first and each directory after it is empty, printing
  `removed directory 'name'` for directories.
- When the file is write-protected and you are typing at a terminal, `rm` asks before removing it;
  `-f` skips that question.
- In a **sticky** directory such as `/tmp`, you may delete only your own files, even though everyone can
  write there.
- For an empty directory, [`rmdir`](/commands/rmdir) is the safer tool: it cannot delete contents by
  mistake.
