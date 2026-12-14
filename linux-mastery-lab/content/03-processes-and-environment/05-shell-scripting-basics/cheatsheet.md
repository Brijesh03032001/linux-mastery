# Cheat Sheet: Shell Scripting Basics

## Skeleton

```bash
#!/bin/bash
set -euo pipefail
name="${1:-world}"
for f in *.txt; do [ -e "$f" ] || continue; echo "$f"; done
if [ "$#" -gt 0 ]; then echo "hi $name"; fi
greet() { echo "got $1"; }
greet "$name"
```

## Running

| How                      | Needs                    | Runs in                                        |
| ------------------------ | ------------------------ | ---------------------------------------------- |
| `./s.sh`                 | x bit + shebang          | child process                                  |
| `bash s.sh`              | r only (shebang ignored) | child process                                  |
| `source s.sh` / `. s.sh` | r                        | **current shell** (variables and `cd` persist) |

## Variables

| Syntax                      | Meaning                                          |
| --------------------------- | ------------------------------------------------ |
| `name=v`                    | Assign (**no spaces** around `=`)                |
| `$name`, `${name}`          | Value                                            |
| `${n:-def}`                 | Value, or `def` if empty/unset                   |
| `${n:?}`                    | Value, or abort if empty/unset                   |
| `${#n}`                     | Length                                           |
| `$1 $2`, `$#`, `"$@"`, `$0` | Arguments, count, all (kept intact), script name |
| `$(cmd)`                    | Output of `cmd`                                  |
| `$((a + b))`                | Arithmetic                                       |
| `$?`                        | Exit status of the last command                  |

## Quoting

| Form            | Expands `$var`? | Split + glob? |
| --------------- | --------------- | ------------- |
| `'literal'`     | No              | No            |
| `"$var"`        | Yes             | No (one word) |
| `$var` unquoted | Yes             | **Yes**       |

Always `"$var"` and `"$@"`.

## Tests

| Test                      | True when                              |
| ------------------------- | -------------------------------------- |
| `-f` / `-d` / `-e`        | Regular file / directory / exists      |
| `-r` `-w` `-x`            | Readable / writable / executable       |
| `-z` / `-n`               | String empty / non-empty               |
| `-eq -ne -lt -le -gt -ge` | Numeric compare                        |
| `=` `!=`                  | String compare                         |
| `[[ $x == a* ]]`          | Bash only: pattern match, no splitting |

`[` is a command: spaces around every part. Quote variables inside `[ ]`.

## Flow

| Form                                              | Use                               |
| ------------------------------------------------- | --------------------------------- |
| `if cmd; then ...; elif ...; else ...; fi`        | Branch on a command's exit status |
| `case "$1" in a) ...;; *) ...;; esac`             | Match one value against patterns  |
| `for x in list; do ...; done`                     | Loop over words or a glob         |
| `while read -r line; do ...; done < file`         | Loop over lines                   |
| `cmd1 && cmd2` / `cmd1 \|\| cmd2` / `cmd1 ; cmd2` | If success / if failure / always  |

## Exit statuses

| Status  | Meaning                                                   |
| ------- | --------------------------------------------------------- |
| 0       | Success                                                   |
| 1       | General failure (`grep`: no match)                        |
| 2       | Misuse / serious trouble (`ls` cannot access an argument) |
| 126     | Found but not executable                                  |
| 127     | Command not found                                         |
| 128 + N | Killed by signal N (130 Ctrl+C, 137 KILL, 143 TERM)       |

## Redirection

| Syntax         | Effect                                |
| -------------- | ------------------------------------- |
| `> f`          | Overwrite (truncate first)            |
| `>> f`         | Append                                |
| `2> f`         | Errors to `f`                         |
| `> f 2>&1`     | Output and errors to `f` (this order) |
| `2> /dev/null` | Discard errors                        |
| `< f`          | Input from `f`                        |
| `a \| b`       | Output of `a` into input of `b`       |

## Safety

| Tool                               | Purpose                                                             |
| ---------------------------------- | ------------------------------------------------------------------- |
| `set -e`                           | Stop at first failure (not in `if`, `&&` / `\|\|` lists, after `!`) |
| `set -u`                           | Unset variable = error                                              |
| `set -o pipefail`                  | Pipeline fails if any stage fails                                   |
| `mktemp` + `trap '...' EXIT`       | Temp files, cleaned up on exit                                      |
| `"${dir:?}"`                       | Abort before `rm -rf` on an empty variable                          |
| `bash -n`, `bash -x`, `shellcheck` | Syntax check, trace, lint                                           |

## sh vs bash

Ubuntu `/bin/sh` = **dash** (`readlink -f /bin/sh`). `[[ ]]`, arrays, `${v//a/b}`, `<<<` need `#!/bin/bash`.
