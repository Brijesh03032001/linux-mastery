---
name: mkdir
category: Working with files
summary: Create one or more new directories, including any missing parents.
synopsis: mkdir [OPTION]... DIRECTORY...
package: coreutils
level: beginner
related: rmdir, touch, cd, chmod, umask
lessons: files-permissions-storage/files-and-text-tools
tags: directory, create, parents
---

## In one sentence

`mkdir` ("make directory") creates new, empty directories, and with `-p` builds a whole path of them
in one step.

## How to think about it

A **directory** is a special file that holds a list of names. `mkdir` asks the kernel to create one
inside an existing **parent** directory. Two rules follow:

1. The parent must already exist, unless you use `-p` ("parents"), which creates each missing level
   from the top down.
2. You need write and execute permission on the parent, because adding a name changes the parent's
   list.

A new directory starts with two entries you do not see with plain `ls`: `.` (itself) and `..` (its
parent). Its permissions are `777` minus your **umask**, so usually `755` or `775`.

> **Key idea** `mkdir -p` is safe to repeat: if the directory is already there it does nothing and
> reports no error. That makes it the right choice in scripts.

## Options you will actually use

| Option    | What it does                                                                         |
| --------- | ------------------------------------------------------------------------------------ |
| `-p`      | Create missing parent directories; no error if the directory already exists          |
| `-v`      | Print a message for each directory created                                           |
| `-m MODE` | Set the permissions of the new directory, as in `chmod` (the umask is not applied)   |
| `--`      | End of options, so `mkdir -- -tmp` creates a directory whose name starts with a dash |

## Examples

### Create a directory

```bash
$ mkdir projects
$ ls -ld projects
drwxr-xr-x 2 ana ana 4096 Mar  3 10:50 projects
```

The `d` marks a directory. The link count is 2: the name `projects` and the `.` inside it. With
umask `002` you would see `drwxrwxr-x`.

### Build a nested path in one go

```bash
$ mkdir -pv logs/2026/12
mkdir: created directory 'logs'
mkdir: created directory 'logs/2026'
mkdir: created directory 'logs/2026/12'
```

`-p` creates each missing level and `-v` tells you which ones it made.

### Read the two classic errors

```bash
$ mkdir a/b/c
mkdir: cannot create directory ‘a/b/c’: No such file or directory
$ mkdir projects
mkdir: cannot create directory ‘projects’: File exists
```

The first fails because `a/b` does not exist (add `-p`). Note that `mkdir` quotes names with curly
quotes `‘ ’` in its error messages when your terminal uses UTF-8.

### Create a private directory

```bash
$ mkdir -m 700 private
$ ls -ld private
drwx------ 2 ana ana 4096 Mar  3 10:52 private
```

`-m` sets the exact mode at creation time, so the directory is never readable by others, not even
for a moment.

### Create a project skeleton

```bash
$ mkdir -p site/{css,js,img}
$ ls site
css  img  js
```

The shell expands the braces into three paths; `ls` lists them in alphabetical order.

## Common mistakes

- **Forgetting `-p` for nested paths.** Without it, every parent must already exist.
- **Spaces in names.** `mkdir my project` creates two directories, `my` and `project`. Quote the name:
  `mkdir "my project"`.
- **Creating under a system directory as yourself.** `mkdir /opt/app` gives
  `mkdir: cannot create directory ‘/opt/app’: Permission denied`. Use `sudo mkdir /opt/app`, then
  hand it over with [`sudo chown ana: /opt/app`](/commands/chown) if you will work in it.
- **Expecting `-m` to apply to every level.** With `-p -m 700 a/b/c`, only `c` gets `700`; the parents
  get the normal umask-based mode.

> **Try it** In the [playground](/playground), run `mkdir -pv lab/a/b`, then `mkdir lab` (read the
> error), then `find lab` to see the tree you built.

## Good to know

- To remove an empty directory use [`rmdir`](/commands/rmdir); for a directory with contents,
  [`rm -r`](/commands/rm).
- New directories inside a directory with the **setgid** bit inherit its group, and the setgid bit
  itself (see [`chmod`](/commands/chmod)).
