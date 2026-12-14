# Cheat Sheet: PATH and Command Lookup

![Resolution](diagrams/command-resolution.png)

## Paths

| Symbol       | Meaning                                                    |
| ------------ | ---------------------------------------------------------- |
| `/`          | Root of the tree; a path starting with `/` is **absolute** |
| `~`, `~user` | Your home, another user's home                             |
| `.`          | Current directory                                          |
| `..`         | Parent directory                                           |
| `cd -`       | Back to the previous directory                             |

Relative paths start from the current working directory. `/root` is root's home, not `/`.

## Lookup order (bare name)

| Step | Checks                                                  |
| ---- | ------------------------------------------------------- |
| 0    | Name contains a **slash**? Run that file, **no search** |
| 1    | Alias                                                   |
| 2    | Function                                                |
| 3    | Builtin                                                 |
| 4    | Hash table (remembered locations)                       |
| 5    | **`PATH`, left to right: first executable match wins**  |
| 6    | `command not found`, exit status 127                    |

## `./script.sh` vs `script.sh`

| Typed         | What happens                                                                       |
| ------------- | ---------------------------------------------------------------------------------- |
| `script.sh`   | Searched in `PATH` only. `.` is **not in PATH** (security), so `command not found` |
| `./script.sh` | Has a slash: that exact file is run (needs `x`, see Lesson 3.4)                    |

## PATH edits

| Goal             | Command                                                                                   |
| ---------------- | ----------------------------------------------------------------------------------------- |
| Add, mine wins   | `export PATH="$HOME/bin:$PATH"`                                                           |
| Add, system wins | `export PATH="$PATH:$HOME/bin"`                                                           |
| Permanent        | The same line in `~/.profile` (Ubuntu already adds `~/bin`, `~/.local/bin` if they exist) |
| Under sudo       | `sudo` uses `secure_path`, not your `PATH`: give the full path                            |

Never `export PATH=/new/dir` alone. An empty entry (`::`, leading or trailing `:`) means the current directory.

## Tools

| Command                           | Answers                                                    |
| --------------------------------- | ---------------------------------------------------------- |
| [`type`](/commands/type) `name`   | What the shell will run: alias, function, builtin or file  |
| `type -a name`                    | Every match, in lookup order                               |
| `command -v name`                 | The one thing that would run                               |
| [`which`](/commands/which) `name` | First file in `PATH` (blind to aliases and builtins)       |
| `hash`, `hash -r`                 | Show / clear remembered locations (after moving a program) |

## `ls`

| Option     | Meaning                                                       |
| ---------- | ------------------------------------------------------------- |
| `-l`       | Long: type+permissions, links, owner, group, size, time, name |
| `-a`       | Include hidden (`.name`) files                                |
| `-t`, `-r` | Sort by time, reverse. `ls -ltr` = newest last                |
| `-h`       | Human-readable sizes                                          |
| `-d`       | The directory itself, not its contents                        |

## PATH vs LD_LIBRARY_PATH

|         | PATH                | LD_LIBRARY_PATH                  |
| ------- | ------------------- | -------------------------------- |
| Used by | the shell           | the dynamic loader (`ld.so`)     |
| Finds   | programs            | shared libraries (`.so`)         |
| When    | you type a command  | a program starts                 |
| Error   | `command not found` | `cannot open shared object file` |

## Builtin vs external

| Builtins (inside the shell)                       | External (files, new process)        |
| ------------------------------------------------- | ------------------------------------ |
| `cd`, `export`, `echo`, `type`, `alias`, `source` | `ls`, `cat`, `grep`, `/usr/bin/echo` |

`cd` must be a builtin: a child process cannot change its parent's directory.
