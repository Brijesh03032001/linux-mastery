# Interview Prep: Processes and Signals (supports Q5, Q7, Q9)

**Q. What is a process? How does it differ from a program and a thread?**
A program is code on disk. A process is a running instance with its own virtual address space, open files and PID. Threads run inside a process and share its memory.

**Q. How is a process created?**
`fork` copies the parent, then `exec` replaces the child's program. The parent can `wait` for the exit status.

**Q. What are zombie and orphan processes?**
A zombie has exited but its parent has not reaped it, so it holds only a process-table entry. You fix the parent. An orphan is a running process whose parent exited, adopted by PID 1.

**Q. What does `D` state mean?**
Uninterruptible sleep, usually waiting for I/O. It cannot be killed until the I/O returns. Many D processes point to a storage or NFS problem, and they raise the load average.

**Q. What is the difference between SIGTERM and SIGKILL?**
TERM (15) can be handled, so the program can clean up. KILL (9) cannot be caught or ignored and ends the process immediately. Use TERM first.

**Q. What are SIGSTOP and SIGCONT?**
STOP (cannot be caught) pauses a process. CONT resumes it. Ctrl+Z sends the catchable SIGTSTP.

**Q. What does SIGHUP do?**
Sent when the terminal closes. Many daemons treat it as "reload configuration".

**Q. How do you keep a process running after logout?**
`nohup`, `disown`, `tmux` or `screen`, or run it as a systemd service.

**Q. What do the `ps aux` columns VSZ and RSS mean?**
VSZ is all the virtual memory mapped into the process, used or not. RSS is the part currently in RAM.

**Q. `TIME` in `ps` is small but the process has been running for hours. Why?**
TIME is CPU time, not age. A process that mostly waits uses very little CPU. `etime` shows how long it has existed.

**Q. What is nice?**
A priority hint from -20 (highest) to 19 (lowest), default 0. Only root can lower a nice value (that is, raise priority). It biases the scheduler and gives no guarantee.

**Q. What are file descriptors 0, 1, 2? How does redirection work?**
stdin, stdout, stderr. The shell connects them to files or pipes before starting the program.

**Q. How do you find which process uses a port?**
`sudo ss -tlnp` (without root you do not see the process names of other users' sockets) or `sudo lsof -i :PORT`.

**Q. How do you find a process by name and stop it?**
`pgrep -a name`, then `kill PID`, or `pkill name`.

**Q. How do you find files held open by a process?**
`ls -l /proc/<pid>/fd` or `lsof -p PID`.

## Traps

"kill -9 first." · "Kill a zombie." · "Closing the terminal ends all processes" (only the attached ones, via SIGHUP).
