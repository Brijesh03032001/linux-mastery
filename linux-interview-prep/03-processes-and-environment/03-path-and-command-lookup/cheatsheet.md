# Cheat Sheet: PATH and Command Lookup

![Resolution](diagrams/command-resolution.png)

## Paths
`/` root · `~` home · `.` here · `..` parent · `cd -` previous. Absolute starts with `/`. Relative is from the current directory.

## Lookup order (bare name)
alias → function → builtin → hash cache → **`PATH` left to right (first match wins)**. A name with a **slash** skips the search.

## `./script.sh` vs `script.sh`
`.` is **not in PATH** (security), so `script.sh` fails with `command not found`.

## PATH edits
`export PATH="$HOME/bin:$PATH"` (keep the old value!). Permanent: `~/.profile`. `sudo` uses `secure_path`.

## Tools
`type -a`, `command -v`, `which`, `hash`, `hash -r`.

## `ls`
`-l` long · `-a` hidden · `-t` by time · `-r` reverse · `-h` human sizes · `-d` directory itself. `ls -ltr` oldest first.

## PATH vs LD_LIBRARY_PATH

| | PATH | LD_LIBRARY_PATH |
|---|---|---|
| Used by | shell | dynamic loader |
| Finds | programs | shared libraries |
| Error | `command not found` | `cannot open shared object file` |

## Builtin vs external
`cd`, `export`, `echo`, `type` are builtins. `ls`, `cat`, `grep` are files. `cd` must be builtin.
