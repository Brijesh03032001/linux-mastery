# Interview Prep: Vi/Vim Essentials

**Q. How do you exit vim?**
Press Esc to be in Normal mode, then `:wq` to save and quit, or `:q!` to quit without saving.

**Q. What are Vim's modes?**
Normal (default, keys are commands), Insert (typing text), Command-line (starts with `:`), Visual (selection).

**Q. How do you delete, copy and paste a line?**
`dd` cuts the line, `yy` copies it, `p` pastes it below the current line, `P` above.

**Q. How do you search and replace?**
`/text` to search (`n` for next), `:%s/old/new/g` to replace in the whole file (add `c` to confirm).

**Q. How do you undo and redo?**
`u` and `Ctrl+r`.

**Q. Why did `:w!` fail with permission denied?**
`!` forces past Vim's own checks but does not override filesystem permissions. The kernel refuses to let a normal user write a file that only root may write. Use `sudoedit`, `sudo vim`, or `:w !sudo tee % > /dev/null`.

**Q. What is a swap file?**
A temporary `.swp` file Vim keeps with your unsaved edits, used to recover after a crash. Vim warns if one exists.

**Q. How do you go to a specific line?**
`:42` or `42G`. `gg` top, `G` bottom.

**Q. How do you run a shell command from Vim?**
`:!ls`. `:r !date` inserts its output.

**Q. How do you learn Vim quickly?**
`vimtutor`.

## Trap

"`:w!` overrides permissions."
