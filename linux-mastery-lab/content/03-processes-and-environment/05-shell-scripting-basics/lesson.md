# Lesson 3.5: Shell Scripting Basics

> **Syllabus topic 13 (shell scripting; some advanced commands "haven't received the same hands-on practice").** Shebangs, executing scripts, quoting, variables, conditions, loops, exit codes. Related to Q7.
> **Priority:** Low for a purely theoretical interview, but useful for follow-ups. **Reading time:** 35 minutes.
> The examples below are written for Bash on Ubuntu, and their output is what Bash prints there.

## What you will be able to do after this lesson

- Write and explain a small script: shebang, variables, arguments, conditions, loops, functions.
- Explain quoting, and why unquoted variables are dangerous.
- Use exit codes and `&&` / `||`, and explain `set -euo pipefail` with its caveats.
- Explain the difference between `bash script`, `./script` and `source script`.
- Read the common exit statuses (0, 1, 2, 126, 127, 130) and say what each one means.

---

## 1. Start with a recipe card for the shell

Some jobs you do by hand again and again: back up a few configuration files, check that a service answers, clean old logs. Typing the same commands each time is slow, and sooner or later you mistype one. A script fixes both problems.

A **shell script** is a **text file of commands** that the shell runs in order, top to bottom, exactly as if you had typed them. A task you do by hand once can then be repeated **reliably and automatically**.

Think of it as a recipe card handed to the shell, which follows it line by line. The analogy breaks in a useful way: a recipe card cannot react to what happens, but a script can. Add a few extras (variables, conditions, loops, functions) and it becomes a small programming language that can check results and choose what to do next.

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

Saved as `first.sh`, made executable with `chmod u+x first.sh`, and run as `./first.sh Asha` in a directory with two `.txt` files, it prints `hello Asha, 2 text files` and then `func got: Asha`.

Line by line:

1. `#!/bin/bash` is the **shebang**: it tells the kernel which interpreter runs the file ([Lesson 3.4](../04-script-permission-denied/lesson.md)).
2. `set -euo pipefail` switches on stricter error handling (section 6).
3. `name="${1:-world}"` takes the first argument, or `world` if there is none.
4. The `for` loop visits every name matching `*.txt`. If nothing matches, the pattern stays as the literal text `*.txt`, so `[ -e "$f" ]` (does this file exist?) fails and `continue` skips to the next round.
5. `$((count + 1))` does arithmetic, so `count` ends up as the number of `.txt` files.
6. `if` chooses which message to print.
7. `greet() { ... }` defines a **function**, a named block of commands. Inside it, `$1` is the function's own first argument, here the value of `$name`.

| Part                          | Meaning                                                                                     |
| ----------------------------- | ------------------------------------------------------------------------------------------- |
| `#!/bin/bash`                 | **Shebang**: tells the kernel which interpreter runs the file                               |
| `name=value`                  | Assign a variable. **No spaces around `=`**                                                 |
| `$name`, `${name}`            | Use a variable. `${1:-default}` gives a default if empty or unset. `${#name}` is the length |
| `$1 $2 ...`, `$#`, `$@`, `$0` | **Positional parameters**: the arguments, their count, all of them, and the script's name   |
| `$(command)`                  | **Command substitution**: replaced by the command's output                                  |
| `$((expr))`                   | **Arithmetic expansion**: replaced by the result                                            |
| `$?`                          | **Exit status** of the last command (section 6)                                             |

> **Common mistake** Writing `name = Asha` with spaces. The shell reads that as "run the command `name` with the arguments `=` and `Asha`", and prints `bash: name: command not found`. Assignments never have spaces around `=`.

> **Try it** The [playground](/playground)'s shell runs `if` and `for`, but not functions, `continue` or `$(( ))`, so try this shorter script there. Run `nano hello.sh` (the playground opens its Files panel), enter the lines below and save. Then run `chmod u+x hello.sh`, `./hello.sh`, `touch a.txt b.txt` and `./hello.sh Asha`, and explain each output.
>
> ```bash
> #!/bin/bash
> name="${1:-world}"
> for f in *.txt; do
>   echo "found $f"
> done
> if [ "$#" -eq 0 ]; then
>   echo "hello $name, no arguments"
> else
>   echo "hello $name, $# argument(s)"
> fi
> ```

---

## 3. Running a script: three ways

| How                                 | Effect                                                                                                    |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `./script.sh`                       | Needs the **execute bit** and uses the **shebang**. Runs in a **child process**                           |
| `bash script.sh`                    | Needs only read. Ignores the shebang. Child process                                                       |
| `source script.sh` or `. script.sh` | Runs the commands **in the current shell**, so variables and `cd` **persist**. Used for environment files |

A child process cannot change its parent's environment or directory ([Lesson 3.2](../02-environment-variables/lesson.md)), so `source` is the way a script changes your shell.

![Three ways to run a script](diagrams/ways-to-run.png)

---

## 4. Quoting: the source of most bugs

Before the shell runs a command line, it rewrites it. For every unquoted variable, it takes three steps:

1. **Expansion:** replace `$v` with its value.
2. **Word splitting:** cut that value into separate words wherever there is a space, tab or newline.
3. **Globbing:** treat any word containing `*`, `?` or `[` as a file-name pattern, and replace it with the matching file names.

Quotes control which of these steps happen.

| Quoting      | Effect                                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------ |
| `'single'`   | **Literal**. Nothing expands. `'$HOME'` stays `$HOME`                                                        |
| `"double"`   | `$variables` and `$(commands)` **expand**, but the result stays **one word** and `*` stays a plain character |
| **unquoted** | All three steps: expansion, **word splitting** and **globbing**                                              |

See it happen. `printf` repeats its format once per argument, so each argument lands on its own line in brackets:

```bash
$ v="two words"
$ printf '[%s]\n' $v
[two]
[words]
$ printf '[%s]\n' "$v"
[two words]
```

Unquoted, `$v` was split into two arguments. Quoted, it stayed one.

The same thing breaks file names that contain spaces:

```bash
$ f='my file.txt'
$ ls -l $f
ls: cannot access 'my': No such file or directory
ls: cannot access 'file.txt': No such file or directory
$ ls -l "$f"
-rw-r--r-- 1 asha asha 0 Dec 11 10:02 'my file.txt'
```

(The owner and date will differ.)

> **Key idea** Always double-quote variable expansions (`"$var"`, `"$@"`), unless you deliberately want splitting and globbing.

> **Try it** In the [playground](/playground), run the two examples above (create the file first with `touch 'my file.txt'`). Then compare `echo '$HOME'` with `echo "$HOME"`.

---

## 5. Conditions and loops

**How `if` works.** `if` does not evaluate a true-or-false expression the way most languages do. It **runs a command** and looks at its exit status: 0 means "then", anything else means "else". Any command works:

```bash
$ if grep -q root /etc/passwd; then echo found; else echo missing; fi
found
```

`grep -q` prints nothing; it only sets its exit status (0 if it found a match). The familiar `[ ... ]` is a command too: another name for the `test` command, which checks a condition and exits with 0 (true) or 1 (false).

The forms you will use most:

```bash
if [ -f file ]; then ...; elif [ -d file ]; then ...; else ...; fi
[[ $x == a* ]]            # Bash extended test (pattern matching, safer with spaces)
case "$1" in start) ...;; stop) ...;; *) ...;; esac
for i in 1 2 3; do ...; done
for f in *.log; do ...; done
while read -r line; do ...; done < file
```

`case` compares one value against several patterns and runs the first branch that matches. `while read -r line` reads a file one line at a time; `-r` keeps backslashes as ordinary characters.

| Test                      | Meaning                                                        |
| ------------------------- | -------------------------------------------------------------- |
| `-f` / `-d` / `-e`        | Is a regular file / is a directory / exists                    |
| `-r -w -x`                | Readable / writable / executable by you                        |
| `-z` / `-n`               | String is empty / non-empty                                    |
| `-eq -ne -lt -le -gt -ge` | **Numeric** comparison. `=` and `!=` are **string** comparison |

Because `[` is a command, it needs spaces around it and around every part, like any other command and its arguments. `[ -f /etc/passwd]` fails with ``bash: [: missing `]'``, because `/etc/passwd]` is one word.

`[[ ... ]]` is Bash's own syntax, not a command. Inside it, variables are not split or globbed, and `==` can match patterns such as `a*`. It does not exist in plain `sh` (section 7).

> **Common mistake** `[ $name = admin ]` with `name` empty. After expansion the shell runs `[ = admin ]`, and Bash prints `bash: [: =: unary operator expected`. Quote it, `[ "$name" = admin ]`, or use `[[ $name = admin ]]`.

---

## 6. Exit codes, `&&`, `||`

Every command returns a number when it ends, its **exit status**: **0 = success**, **non-zero = failure**. The shell keeps the last one in `$?`.

```bash
$ ls /nonexistent
ls: cannot access '/nonexistent': No such file or directory
$ echo $?
2
```

| Status  | Conventional meaning                                                                     |
| ------- | ---------------------------------------------------------------------------------------- |
| 0       | Success                                                                                  |
| 1       | General failure. For `grep`: "no line matched", which is not an error                    |
| 2       | Misuse or serious trouble. `ls` uses it when it cannot access an argument                |
| 126     | The command was found but could not be executed (for example, `Permission denied`)       |
| 127     | Command not found                                                                        |
| 128 + N | Killed by signal N: 130 after Ctrl+C (signal 2), 137 after KILL (9), 143 after TERM (15) |

You can chain commands on their status:

```bash
cmd1 && cmd2     # run cmd2 only if cmd1 succeeded
cmd1 || cmd2     # run cmd2 only if cmd1 failed
cmd1 ; cmd2      # run both regardless
```

For example, `mkdir -p backup && cp app.conf backup/` copies only if the directory could be made, and `cd /data || exit 1` stops a script rather than carrying on in the wrong directory.

A script's own exit status is that of its last command, or whatever `exit N` says. This is how the calling shell learns whether it worked:

```mermaid title="Where an exit status goes"
sequenceDiagram
  participant Sh as Your shell
  participant Sc as Child bash running s.sh
  Sh->>Sc: fork + exec ./s.sh a b
  Note over Sc: $1 is a, $2 is b
  Sc->>Sc: runs each line in order
  Sc-->>Sh: exit 3
  Note over Sh: echo $? prints 3
```

> **Try it** In the [playground](/playground), run `ls /nonexistent; echo $?`, then `grep -q root /etc/passwd; echo $?` and `grep -q nosuchuser /etc/passwd; echo $?`. Then try `false || echo failed` and `true && echo ok`.

### Redirection

| Syntax         | Effect                                                    |
| -------------- | --------------------------------------------------------- |
| `> file`       | Send output to a file, **truncating** (emptying) it first |
| `>> file`      | **Append** output to the file                             |
| `2> file`      | Send errors (stderr) to a file                            |
| `> file 2>&1`  | Send output to the file, then errors to the same place    |
| `2> /dev/null` | Throw errors away                                         |
| `< file`       | Read input from a file                                    |
| `cmd1 \| cmd2` | Pipe the output of `cmd1` into the input of `cmd2`        |

`echo one > t; echo two > t` leaves the file `t` containing only `two`, because each `>` empties the file first.

> **Common mistake** Writing `cmd 2>&1 > file` and expecting both streams in the file. Redirections are applied left to right: `2>&1` first points errors at the terminal (where output goes _at that moment_), and only then is output moved to the file. Write `cmd > file 2>&1`.

### Safe mode: `set -euo pipefail`

| Option        | Effect                                                      | Caveat                                                                                                                                           |
| ------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `-e`          | Exit on the first failing command                           | Not triggered inside `if` and `while` conditions, in `&&` / `\|\|` lists (except the last command), or after `!`, and has other surprising rules |
| `-u`          | Treat **unset variables as errors**                         | Catches typos like `$HOM`                                                                                                                        |
| `-o pipefail` | A pipeline fails if **any** stage fails (not only the last) | Without it, `bad \| wc -l` looks successful                                                                                                      |

One surprise of `-e`: `((count++))` with `count` at 0. The expression's value is the old value, 0, and `(( ))` returns a failing status when its value is 0, so the script stops on that line. `count=$((count + 1))`, used in the first script, is an assignment and always succeeds.

`set -euo pipefail` is good practice, but not a substitute for explicit error checks such as `|| exit 1`.

---

## 7. sh vs bash

On Ubuntu, `/bin/sh` is **dash**, a small and fast shell that follows the POSIX standard and little else. Interactive terminals and `#!/bin/bash` scripts use **Bash**. You can check where `sh` really points:

```bash
$ readlink -f /bin/sh
/usr/bin/dash
```

Bash-only features (`[[ ]]`, arrays, `${var//a/b}`, `<<<`) **fail under `sh script.sh`**, and also when a script starting with `#!/bin/sh` uses them. Use `#!/bin/bash` if you use them, or write plain POSIX code for `#!/bin/sh`.

---

## 8. Good habits

- Start with a **shebang** and `set -euo pipefail` (understanding the caveats).
- **Quote** every expansion. Use `"$@"` to pass arguments through unchanged.
- **Check arguments** and print a usage message when they are wrong.
- Use **functions** and meaningful names, and `local` variables inside functions.
- Use `mktemp` for temporary files and `trap 'cleanup' EXIT` to clean up, even when the script fails.
- **Avoid parsing `ls`** output. Use globs or `find -print0`.
- Check syntax with `bash -n script`, trace each command as it runs with `bash -x script`, and use `shellcheck` if it is installed.
- Never write `rm -rf "$dir"/*` when `$dir` might be empty: it becomes `rm -rf /*`, which deletes everything you are allowed to delete. (GNU `rm` refuses a bare `/`, but not `/*`.) Write `rm -rf "${dir:?}"/*`, which aborts if `dir` is empty or unset.

---

## 9. Tell it like this (about 45 seconds)

> "A shell script is a text file of commands, started with a shebang so the kernel knows the interpreter, and made executable with `chmod +x`. It has variables, arguments like `$1`, conditions, loops and functions, and every command returns an exit status where zero means success, which I chain with `&&` and `||`. The biggest source of bugs is quoting: unquoted variables get split on spaces and expanded as wildcards, so I always double-quote them. A script runs in a child process, so to change my current shell I source it. I usually add `set -euo pipefail`, knowing its caveats."

---

## 10. Self-test

<details>
<summary>1. What does the shebang do?</summary>

It names the interpreter that the kernel starts to run the script, for example `#!/bin/bash`.
</details>

<details>
<summary>2\. <code>./s.sh</code>, <code>bash s.sh</code>, <code>source s.sh</code>?</summary>

`./s.sh` executes the file using its shebang: it needs `x` and runs in a child process. `bash s.sh` runs Bash with the file as input: it needs only `r` and also runs in a child. `source s.sh` runs the commands in the current shell, so variables and `cd` persist.
</details>

<details>
<summary>3\. Why quote <code>"$var"</code>?</summary>

Unquoted, the shell splits the value on whitespace and expands wildcards, so a value with spaces becomes several arguments and `*` becomes a list of file names. Quoted, it stays exactly one argument.
</details>

<details>
<summary>4. Single vs double quotes?</summary>

Single quotes are literal: nothing expands. Double quotes expand variables and command substitutions but keep the result as one word.
</details>

<details>
<summary>5. What is exit code 0?</summary>

Success. Any non-zero value is a failure of some kind. `$?` holds the status of the last command.
</details>

<details>
<summary>6\. <code>></code> vs <code>>></code>?</summary>

`>` truncates the file and writes from the start. `>>` appends to the end of the file.
</details>

<details>
<summary>7\. What does <code>pipefail</code> do?</summary>

It makes a pipeline fail if any command in it fails. Without it, the pipeline's status is only that of the last command.
</details>

<details>
<summary>8\. Why might a Bash script fail under <code>sh</code>?</summary>

On Ubuntu `sh` is dash, which lacks Bash features such as `[[ ]]`, arrays and `${var//a/b}`.
</details>

<details>
<summary>9\. <code>[ $name = admin ]</code> fails with "unary operator expected" when <code>name</code> is empty. Why, and what is the fix?</summary>

Unquoted, the empty variable disappears, so the shell runs `[ = admin ]`, which is not a valid test. Write `[ "$name" = admin ]`, so the empty string stays an argument, or use `[[ $name = admin ]]`.
</details>

<details>
<summary>10\. A script copies a file in its middle and prints "done" at the end. The copy failed, yet <code>echo $?</code> afterwards shows 0. Why, and how would you make the failure count?</summary>

A script's exit status is that of its last command, and `echo "done"` succeeded. Check the important step explicitly, for example `cp a b || exit 1`, or use `set -e` so the script stops at the first failure.
</details>

<details>
<summary>11. What is the difference between exit status 126 and 127?</summary>

127 means the shell could not find the command at all. 126 means it found the file but could not execute it, for example because the execute bit is missing ("Permission denied").
</details>

## 11. Summary

A script is a text file with a shebang, run in a child process (or sourced into the current shell). It uses variables, arguments, conditions, loops, functions and exit codes, where 0 means success and `if`, `&&` and `||` all decide on that status. Always quote expansions, because unquoted variables are split and globbed. `set -euo pipefail` helps but has caveats. On Ubuntu `/bin/sh` is dash, so Bash-specific syntax needs `#!/bin/bash`.
