# Interview Prep: PATH and Command Lookup (supports Q5, Q6, Q7)

**Q. What is `PATH`?**
An environment variable holding a colon-separated list of directories the shell searches, left to right, for the program you typed. The first executable match wins.

**Q. How does the shell find `ls`?**
It checks for an alias, function and builtin, then the hash cache, then searches `PATH` directories in order and runs the first match, such as `/usr/bin/ls`.

**Q. Why does `./script.sh` work but `script.sh` not?**
A name with a slash is used as a path directly. A bare name is searched only in `PATH`, and the current directory is deliberately not in `PATH`, so someone cannot plant a program named like a system command.

**Q. How do you add a directory to `PATH` correctly?**
`export PATH="$HOME/bin:$PATH"`, and put it in `~/.profile` to make it permanent. Never drop the old value.

**Q. What is the difference between a builtin and an external command?**
A builtin runs inside the shell (`cd`, `export`, `echo`). An external command is a file started as a new process. `cd` must be builtin because a child cannot change the parent's directory.

**Q. How do you check what a command name resolves to?**
`type -a name` (all matches, in lookup order), `command -v name` (what would run), and `which name`, which searches only `PATH` and does not know about aliases, functions or builtins.

**Q. Why does a command work in my shell but not under `sudo`?**
`sudo` uses `secure_path`, not your `PATH`. Use the full path or add the directory to `secure_path`.

**Q. `PATH` vs `LD_LIBRARY_PATH`?**
`PATH`: the shell looks for programs. `LD_LIBRARY_PATH`: the dynamic loader looks for shared libraries.

**Q. What do `.`, `..`, `~` and `-` mean?**
Current directory, parent directory, home directory, and (with `cd`) the previous directory.

**Q. What does `ls -ltr` mean?**
Long format, sorted by modification time, reversed (oldest first).

**Q. Why is `.` not in `PATH`?**
Security: a malicious executable left in the current directory (for example in `/tmp`) could shadow a real command such as `ls`.

**Q. What is `hash`?**
Bash remembers the locations of commands it has found. `hash -r` clears it, useful after moving a program.

## Traps

"`export PATH=/new/dir`." · "`PATH` finds libraries." · "`which` always matches what runs."
