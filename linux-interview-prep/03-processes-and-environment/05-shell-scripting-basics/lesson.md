# Lesson 3.5: Shell Scripting Basics

> **Syllabus topic 13 (shell scripting; some advanced commands "haven't received the same hands-on practice").** Shebangs, executing scripts, quoting, variables, conditions, loops, exit codes. Related to Q7.
> **Priority:** Low for a purely theoretical interview, but useful for follow-ups. **Reading time:** 25 minutes.
> The examples below were run under Bash before being written down.

## What you will be able to do after this lesson

- Write and explain a small script: shebang, variables, arguments, conditions, loops, functions.
- Explain quoting, and why unquoted variables are dangerous.
- Use exit codes and `&&` / `||`, and explain `set -euo pipefail` with its caveats.
- Explain the difference between `bash script`, `./script` and `source script`.

---

## 1. Start with a recipe card for the shell

A shell script is a **text file of commands** that the shell runs in order, so a task you do by hand once can be repeated **reliably and automatically**. Add a few extras (variables, ifs, loops, functions) and it is a small programming language.

---

## 2. A first script

```bash
#!/bin/bash
set -euo pipefail

name="${1:-world}"          # first argument, default "world"
count=0
for f in *.txt; do
  [ -e "$f" ] || continue   # skip if the glob matched nothing
  count=$((count + 1))
done

if [ "$count" -gt 1 ]; then
  echo "hello $name, $count text files"
else
  echo "hello $name, few files"
fi

greet() { echo "func got: $1"; }
greet "$name"
```

(Run in a directory with two `.txt` files: it printed `hello Asha, 2 text files` and `func got: Asha`.)

| Part | Meaning |
|---|---|
| `#!/bin/bash` | **Shebang**: tells the kernel which interpreter runs the file (Lesson 3.4) |
| `name=value` | Variable. **No spaces around `=`** |
| `$name`, `${name}` | Use a variable. `${1:-default}` gives a default if empty. `${#name}` is the length |
| `$1 $2 ...`, `$#`, `$@`, `$0` | Arguments, count, all arguments, script name |
| `$(command)` | **Command substitution**: the command's output |
| `$((expr))` | Arithmetic |
| `$?` | **Exit status** of the last command |

---

## 3. Running a script: three ways

| How | Effect |
|---|---|
| `./script.sh` | Needs the **execute bit** and uses the **shebang**. Runs in a **child process** |
| `bash script.sh` | Needs only read. Ignores the shebang. Child process |
| `source script.sh` or `. script.sh` | Runs the commands **in the current shell**, so variables and `cd` **persist**. Used for environment files |

(Lesson 3.2: a child cannot change its parent's environment, so `source` is how a script changes your shell.)

![Three ways to run a script](diagrams/ways-to-run.png)

---

## 4. Quoting: the source of most bugs

| Quoting | Effect |
|---|---|
| `'single'` | **Literal**. Nothing expands. `'$HOME'` stays `$HOME` |
| `"double"` | `$variables` and `$(commands)` **expand**, but spaces and `*` stay **one word** |
| **unquoted** | The shell **splits on whitespace and expands wildcards** (word splitting and globbing) |

Tested under Bash:
```
v="two words"
printf '[%s]\n' $v      # [two] [words]   (split into two arguments)
printf '[%s]\n' "$v"    # [two words]     (one argument)
```
And a file named `my file.txt`: `ls -l $f` fails (`my` and `file.txt` are separate names), while `ls -l "$f"` works.

**Rule: always double-quote variable expansions** (`"$var"`, `"$@"`), unless you deliberately want splitting.

---

## 5. Conditions and loops

```bash
if [ -f file ]; then ...; elif [ -d file ]; then ...; else ...; fi
[[ $x == a* ]]            # Bash extended test (pattern matching, safer with spaces)
case "$1" in start) ...;; stop) ...;; *) ...;; esac
for i in 1 2 3; do ...; done
for f in *.log; do ...; done
while read -r line; do ...; done < file
```

| Test | Meaning |
|---|---|
| `-f` / `-d` / `-e` | file / directory / exists |
| `-r -w -x` | readable / writable / executable |
| `-z` / `-n` | string empty / non-empty |
| `-eq -ne -lt -gt` | **numeric** compare. `=` `!=` are **string** compare |

`[ ... ]` is a **command** (so keep spaces inside the brackets).

---

## 6. Exit codes, `&&`, `||`

Every command returns a number: **0 = success**, **non-zero = failure**. `$?` holds the last. (Tested: `ls /nonexistent` gave exit 1.)

```
cmd1 && cmd2     # run cmd2 only if cmd1 succeeded
cmd1 || cmd2     # run cmd2 only if cmd1 failed
cmd1 ; cmd2      # run both regardless
```

A script's own exit status is that of its last command, or whatever `exit N` says.

### Redirection (tested)
`>` **truncates** (overwrites) a file, `>>` **appends**, `2>` redirects errors, `2>&1` sends errors where output goes, `|` pipes output to the next command's input. (`echo one > t; echo two > t` leaves `two`.)

### Safe-mode: `set -euo pipefail`

| Option | Effect | Caveat |
|---|---|---|
| `-e` | Exit on the first failing command | Not triggered inside `if` conditions, `&&`/`||` lists, and has surprising rules |
| `-u` | Treat **unset variables as errors** | Catches typos like `$HOM` |
| `-o pipefail` | A pipeline fails if **any** stage fails (not only the last) | Without it, `bad | wc -l` looks successful |

Good practice, but not a substitute for explicit error checks.

---

## 7. sh vs bash

On Ubuntu, `/bin/sh` is **dash**, a minimal POSIX shell, while interactive use and `#!/bin/bash` use **Bash**. Bash-only features (`[[ ]]`, arrays, `${var//a/b}`, `<<<`) **fail under `sh script.sh`**. Use `#!/bin/bash` if you use them, or write POSIX code for `#!/bin/sh`.

---

## 8. Good habits

- Start with a **shebang** and `set -euo pipefail` (understanding the caveats).
- **Quote** every expansion. Use `"$@"` to pass arguments through.
- **Check arguments** and print a usage message.
- Use **functions** and meaningful names, and `local` variables inside them.
- Use `mktemp` for temporary files and `trap 'cleanup' EXIT` to clean up.
- **Avoid parsing `ls`**. Use globs or `find -print0`.
- Test with `shellcheck` if available, and `bash -n script` for syntax.
- Never `rm -rf "$dir/"` when `$dir` might be empty: use `${dir:?}` to abort.

---

## 9. Tell it like this (about 45 seconds)

> "A shell script is a text file of commands, started with a shebang so the kernel knows the interpreter, and made executable with `chmod +x`. It has variables, arguments like `$1`, conditions, loops and functions, and every command returns an exit status where zero means success, which I chain with `&&` and `||`. The biggest source of bugs is quoting: unquoted variables get split on spaces and expanded as wildcards, so I always double-quote them. A script runs in a child process, so to change my current shell I source it. I usually add `set -euo pipefail`, knowing its caveats."

---

## 10. Self-test

<details><summary>1. What does the shebang do?</summary>Names the interpreter the kernel starts to run the script.</details>
<details><summary>2. <code>./s.sh</code>, <code>bash s.sh</code>, <code>source s.sh</code>?</summary>Execute with shebang (needs x, child process). Run with Bash (needs only r, child). Run in the current shell (variables and cd persist).</details>
<details><summary>3. Why quote <code>"$var"</code>?</summary>Unquoted, the shell splits on whitespace and expands wildcards.</details>
<details><summary>4. Single vs double quotes?</summary>Single: literal. Double: expands variables and commands but keeps one word.</details>
<details><summary>5. What is exit code 0?</summary>Success. Non-zero is failure. `$?` holds it.</details>
<details><summary>6. <code>&gt;</code> vs <code>&gt;&gt;</code>?</summary>Truncate and write vs append.</details>
<details><summary>7. What does <code>pipefail</code> do?</summary>Makes a pipeline fail if any command in it fails.</details>
<details><summary>8. Why might a Bash script fail under <code>sh</code>?</summary>On Ubuntu `sh` is dash, which lacks Bash features such as `[[ ]]`.</details>

## 11. Summary

A script is a text file with a shebang, run in a child process (or sourced into the current shell). It uses variables, arguments, conditions, loops, functions and exit codes. Always quote expansions. `set -euo pipefail` helps but has caveats. On Ubuntu `/bin/sh` is dash, so Bash-specific syntax needs `#!/bin/bash`.
