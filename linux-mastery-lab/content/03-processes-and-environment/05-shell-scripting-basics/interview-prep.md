# Interview Prep: Shell Scripting Basics (supports Q7)

**Q. What is a shebang?**
The first line `#!/path/to/interpreter`. When you execute the file, the kernel starts that interpreter and passes it the script's path as an argument.

**Q. How do you run a script?**
`chmod +x script.sh` then `./script.sh`, or `bash script.sh` (no execute bit needed), or `source script.sh` to run it in the current shell.

**Q. Why quote variables?**
Unquoted, the shell splits on whitespace and expands wildcards, so a value with spaces becomes several arguments and `*` becomes file names. `"$var"` keeps it as one word.

**Q. Single vs double quotes?**
Single quotes are literal. Double quotes expand `$var` and `$(cmd)` but keep the text as one word.

**Q. What is an exit code?**
A number a command returns: 0 success, non-zero failure. `$?` has the last one. `&&` and `||` branch on it.

**Q. What does `set -euo pipefail` do?**
`-e` exit on error, `-u` error on unset variables, `pipefail` fail a pipeline if any stage fails. Useful, but `-e` has exceptions (conditions, `&&`/`||` lists), so do not rely on it alone.

**Q. What is the difference between `>` and `>>` and `2>&1`?**
`>` overwrites, `>>` appends, `2>&1` sends stderr to the same place as stdout.

**Q. How do you pass arguments?**
`$1`, `$2`, `$#` for the count, `"$@"` for all, preserving spaces.

**Q. Why can't a script change my current directory?**
It runs in a child process. Use `source`, or a function in the shell.

**Q. What is command substitution?**
`$(cmd)` replaces itself with the command's output.

**Q. `[ ]` vs `[[ ]]`?**
`[ ]` is a command (POSIX, another name for `test`), so unquoted variables inside it are split and globbed. `[[ ]]` is Bash syntax: no splitting, and `==` can match patterns.

**Q. Why does my Bash script fail with `sh script.sh`?**
On Ubuntu `sh` is dash, which lacks Bash features.

**Q. How do you clean up temp files on exit?**
`tmp=$(mktemp)` and `trap 'rm -f "$tmp"' EXIT`.

**Q. How do you debug a script?**
`bash -x script.sh` (trace), `bash -n script.sh` (syntax check), `shellcheck`.

## Traps

"Unquoted is fine." · "`[` is syntax." · "`set -e` catches everything."
