---
name: diff
category: Viewing and searching text
summary: Compare two files or directories line by line and show exactly what differs.
synopsis: diff [OPTION]... FILES
package: diffutils
level: intermediate
related: cat, sort, uniq, grep
lessons:
tags: compare, patch, changes, config
---

## In one sentence

`diff` compares two files and prints the **changes that turn the first into the second**.

## How to think about it

`diff` finds a small set of line changes between an old and a new version. Its output is a list of
instructions, always read **from the first file towards the second**:

| Marker                                      | Means                                                                     |
| ------------------------------------------- | ------------------------------------------------------------------------- |
| `<` (normal format) or `-` (unified format) | A line only in the **first** file: removed                                |
| `>` (normal format) or `+` (unified format) | A line only in the **second** file: added                                 |
| `1c1`, `3a4`, `5d4`                         | Normal format: **c**hange, **a**dd or **d**elete at these line numbers    |
| `@@ -1,3 +1,3 @@`                           | Unified format: the block starts at line 1 and spans 3 lines in each file |

The unified format (`-u`) is the one you will meet everywhere: in code reviews, `git diff` and patch
files. It shows a few unchanged lines around each change for context.

`diff` also answers with its **exit status**: 0 if the files are the same, 1 if they differ, 2 if
something went wrong.

> **Key idea** Order matters. `diff old new` describes how to get from `old` to `new`; swap them and
> every `+` becomes `-`.

## Options you will actually use

| Option    | What it does                                                       |
| --------- | ------------------------------------------------------------------ |
| `-u`      | Unified format: changes marked `-` and `+` with 3 lines of context |
| `-r`      | Compare directories recursively                                    |
| `-q`      | Only say whether the files differ, not how                         |
| `-i`      | Ignore differences in upper and lower case                         |
| `-w`      | Ignore all white space when comparing lines                        |
| `-B`      | Ignore changes that only add or remove blank lines                 |
| `-y`      | Show the two files side by side                                    |
| `--color` | Colour removed and added lines                                     |

## Examples

### Compare two versions of a file

```bash
$ cat old.conf
port=80
user=www
log=on
$ cat new.conf
port=8080
user=www
log=on
$ diff old.conf new.conf
1c1
< port=80
---
> port=8080
```

`1c1` means "line 1 of the first file changes into line 1 of the second".

### Read the unified format

```bash
$ diff -u old.conf new.conf
--- old.conf	2026-03-03 10:00:00.123456789 +0000
+++ new.conf	2026-03-03 10:05:00.987654321 +0000
@@ -1,3 +1,3 @@
-port=80
+port=8080
 user=www
 log=on
```

The header names each file and, after a tab, its modification time (yours will differ). Lines starting with a
space are unchanged context.

### Ask only whether the files differ

```bash
$ diff -q old.conf new.conf
Files old.conf and new.conf differ
$ diff -q old.conf old.conf
```

No output, with exit status 0, means identical.

### Compare two directory trees

```bash
$ diff -rq site site-backup
```

You get a line such as `Only in site: new-page.html` for each file present on one side only, and
`Files ... differ` for each file whose contents changed.

### Save the changes as a patch

```bash
$ diff -u old.conf new.conf > port.patch
```

A patch file can be reviewed, emailed, or applied to another copy with the `patch` program.

## Common mistakes

- **Reading the direction backwards.** `<` and `-` belong to the **first** file you named, `>` and `+`
  to the second.
- **Every line differs because of line endings.** A file edited on Windows ends lines with `\r\n`. Use
  `diff --strip-trailing-cr` or convert the file first.
- **Treating exit status 1 as a failure.** In a script with `set -e`, `diff` stops the script when the
  files differ, even though that is a normal answer. Test it with `if diff -q a b > /dev/null; then`.
- **Comparing unsorted lists.** Two lists with the same items in a different order look completely
  different. Sort both first: `diff <(sort a.txt) <(sort b.txt)`.

> **Try it** The [playground](/playground) does not include `diff`, so try it on a real Linux machine:
> copy a configuration file (`cp /etc/hosts hosts.new`), change one line in the copy with an editor, then
> run `diff /etc/hosts hosts.new` and `diff -u /etc/hosts hosts.new`.

## Good to know

- `diff` on binary files only reports `Binary files a and b differ`. Use `cmp` to find the first
  differing byte.
- `diff -y -W 80` sets the width of the side-by-side view.
- `vimdiff a b` and `git diff --no-index a b` show the same differences with colours and navigation.
