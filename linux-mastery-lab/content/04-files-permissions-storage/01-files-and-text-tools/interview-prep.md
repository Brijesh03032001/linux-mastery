# Interview Prep: Files, Searching and Text Tools (supports Q11)

**Q. What does `rm -rf` do, and why is it dangerous?**
`-r` removes directories and everything inside them, and `-f` turns off prompts and ignores files that do not exist. There is no recycle bin, so a wrong path or an empty variable (`"$DIR"/*` becoming `/*`) can delete a lot instantly. Check paths, guard variables with `${VAR:?}`, and list with `ls` first.

**Q. `cp` vs `mv`?**
`cp` makes a separate copy with its own inode. `mv` renames or moves: on the same filesystem it only changes the name, so it is instant; across filesystems it copies the data and then deletes the original.

**Q. `find` vs `grep`?**
`find` selects files by attributes (name, type, size, age). `grep` searches inside files for text.

**Q. How do you find files modified in the last day?**
`find . -type f -mtime -1`.

**Q. How do you run a command on each file `find` returns?**
`find . -name '*.log' -exec cmd {} \;` runs `cmd` once per file, `-exec cmd {} +` runs it with many files at once, and `find ... -print0 | xargs -0 cmd` passes the names safely through a pipe.

**Q. How do you list only the filenames containing a string?**
`grep -rl 'string' dir`.

**Q. How do you search without regex meaning?**
`grep -F 'a.b*'`.

**Q. How do you follow a log live?**
`tail -f file`, or `tail -F` to survive rotation, or `journalctl -u svc -f`.

**Q. What is the difference between `>`, `>>` and `2>&1`?**
`>` overwrites the file, `>>` appends to it, and `2>&1` sends stderr to wherever stdout is going at that point, so `cmd > f 2>&1` puts both in `f`.

**Q. What does a pipe carry?**
Only stdout. Use `2>&1 |` to include stderr.

**Q. What does `tr` do?**
Translates or deletes characters from standard input, such as `tr 'a-z' 'A-Z'` or `tr -d '\r'`.

**Q. How do you count the lines in a file?**
`wc -l file`.

**Q. Does `touch` change file contents?**
No. It creates an empty file or updates timestamps.

**Q. How do you find broken symlinks?**
`find . -xtype l`.

**Q. How do you show top talkers from a log?**
`awk '{print $1}' log | sort | uniq -c | sort -rn | head`.

## Traps

"`rm -f` is safe." · "`find` searches contents." · "A pipe carries errors."
