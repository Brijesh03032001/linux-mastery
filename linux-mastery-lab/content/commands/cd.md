---
name: cd
category: Navigating the filesystem
summary: Change the shell's current working directory.
synopsis: cd [-L|[-P [-e]] [-@]] [dir]
package: bash builtin
level: beginner
related: pwd, ls, mkdir, type, source
lessons: processes-and-environment/path-and-command-lookup, linux-foundations/kernel-vs-shell
tags: navigation, working directory, builtin, path
---

## In one sentence

`cd` ("change directory") moves your shell to another directory, so that relative paths and new
files start from there.

## How to think about it

The **working directory** is a property of a process: the place relative paths are measured from.
`cd` changes the working directory of the shell itself. That is why `cd` must be a **builtin**, a
command built into the shell rather than a separate program: a separate program would change its own
directory, exit, and leave your shell exactly where it was.

`cd` accepts **absolute paths** (starting at `/`) and **relative paths** (starting from where you
are), plus a few shortcuts:

| You type       | You go to                                                          |
| -------------- | ------------------------------------------------------------------ |
| `cd /var/log`  | The absolute path `/var/log`                                       |
| `cd projects`  | `projects` inside the current directory                            |
| `cd ..`        | The parent directory (one level up)                                |
| `cd` or `cd ~` | Your home directory (`$HOME`)                                      |
| `cd -`         | The previous directory (`$OLDPWD`), and it prints where you landed |
| `cd ~chen`     | The home directory of the user `chen`                              |

> **Key idea** `cd` needs execute (`x`) permission on the target directory and on every directory
> above it. Read permission is not enough.

## Options you will actually use

| Option        | What it does                                                                        |
| ------------- | ----------------------------------------------------------------------------------- |
| (no argument) | Go to your home directory                                                           |
| `-`           | Go back to the previous directory and print its path                                |
| `-L`          | Follow symbolic links logically, so `pwd` shows the link name (the default)         |
| `-P`          | Resolve symbolic links and land in the physical directory                           |
| `-e`          | With `-P`: return a failure status if the new directory's path cannot be worked out |

## Examples

### Jump to a directory and come home

```bash
$ cd /var/log
$ pwd
/var/log
$ cd
$ pwd
/home/ana
```

`cd` with no argument always takes you home. Your home path will differ.

### Move with relative paths

```bash
$ cd /usr/share
$ cd ../bin
$ pwd
/usr/bin
```

`..` means "the parent", so `../bin` is the `bin` directory next to `share`.

### Switch back and forth between two directories

```bash
$ cd /etc/apt
$ cd /var/log/apt
$ cd -
/etc/apt
$ cd -
/var/log/apt
```

`cd -` toggles between the last two directories and prints the one it moves to.

### Read the error messages

```bash
$ cd /nope
bash: cd: /nope: No such file or directory
$ cd /root
bash: cd: /root: Permission denied
```

The second error appears because `/root` is mode `700` on Ubuntu: only root may enter it.

### Land in the real directory behind a link

```bash
$ cd -P /bin
$ pwd
/usr/bin
```

On Ubuntu `/bin` is a symbolic link to `usr/bin`; `-P` resolves it as you enter.

## Common mistakes

- **`sudo cd /root`.** `sudo` runs programs, and `cd` is not a program, so you get
  `sudo: cd: command not found`. Even if it worked, the directory change would end with that process.
  Use `sudo ls /root`, or open a root shell with `sudo -i`.
- **Unquoted names with spaces.** `cd My Documents` passes two arguments and bash answers
  `bash: cd: too many arguments`. Write `cd "My Documents"` or `cd My\ Documents`.
- **Quoting the tilde.** `cd "~/projects"` looks for a directory literally named `~`. The shell expands
  `~` only when it is unquoted: `cd ~/projects` or `cd "$HOME/projects"`.
- **Expecting a script to move your shell.** `./goto.sh` containing `cd /srv` changes the directory of
  the script's process only. Run it with `source goto.sh` if you want your shell to move.

> **Try it** In the [playground](/playground), run `cd /etc`, `pwd`, `cd ..`, `pwd`, `cd -` and finally
> `cd` on its own, and predict each answer before you press Enter.

## Good to know

- `type cd` prints `cd is a shell builtin`. You will not find `cd` in `/usr/bin`.
- `pushd DIR` and `popd` keep a stack of directories, useful when you hop between several places.
- If the variable `CDPATH` is set, `cd name` also looks for `name` inside the directories it lists.
  Leave it unset unless you know you want it, since it can make `cd` land somewhere surprising.
