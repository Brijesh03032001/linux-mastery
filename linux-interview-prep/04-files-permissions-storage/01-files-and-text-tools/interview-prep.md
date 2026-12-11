# Interview Prep: Files, Searching and Text Tools (supports Q11)

**Q. What does `rm -rf` do, and why is it dangerous?**
`-r` removes directories recursively, `-f` suppresses prompts and errors. There is no recycle bin, so a wrong path or an empty variable can delete a lot instantly. Check paths, use `${VAR:?}`, and list first.

**Q. `cp` vs `mv`?**
`cp` makes a separate copy. `mv` renames or moves, instantly on the same filesystem, and copies then deletes across filesystems.

**Q. `find` vs `grep`?**
`find` selects files by attributes (name, type, size, age). `grep` searches inside files for text.

**Q. How do you find files modified in the last day?**
`find . -type f -mtime -1`.

**Q. How do you run a command on each file `find` returns?**
`find . -name '*.log' -exec cmd {} \;` or `find ... -print0 | xargs -0 cmd`.

**Q. How do you list only the filenames containing a string?**
`grep -rl 'string' dir`.

**Q. How do you search without regex meaning?**
`grep -F 'a.b*'`.

**Q. How do you follow a log live?**
`tail -f file`, or `tail -F` to survive rotation, or `journalctl -u svc -f`.

**Q. What is the difference between `>`, `>>` and `2>&1`?**
Overwrite, append, send stderr to wherever stdout goes.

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
