# Lesson 4.5: Vi/Vim Essentials

> **Syllabus topic 6.** Normal, insert and command-line modes. Saving and quitting: `:w`, `:wq`, `:q!`. Navigation, searching, substitution, copying, deleting, pasting and undo. Why `!` does not automatically override filesystem permissions.
> **Priority:** Low for a theory interview, but "how do you exit vim?" is a classic. **Reading time:** 15 minutes.

## What you will be able to do after this lesson

- Explain Vim's **modes**, which is the one idea that makes it make sense.
- Save, quit, move, search, replace, copy, delete, paste and undo.
- Explain why `:w!` does not give you permission to write a read-only file.

---

## 1. Start with a keyboard that has two personalities

In most editors, typing a letter inserts that letter. In **vi/Vim** a key's meaning depends on the **mode** you are in: in one mode keys **type text**, in another keys **are commands** (`dd` deletes a line). It looks odd, but it lets you edit without leaving the keyboard's main area or using the mouse, which is useful over SSH. `vi` is on virtually every Linux system, so it is the editor you can rely on in a rescue shell.

![The modes of Vim](diagrams/vim-modes.png)

| Mode | How you get there | What it is for |
|---|---|---|
| **Normal** | The **default**. Press **Esc** from anywhere | Navigate and issue commands |
| **Insert** | `i` (insert before), `a` (append after), `o` (open a new line below), `I`, `A`, `O` | Type text |
| **Command-line** | `:` from Normal | Save, quit, search and replace, run commands |
| **Visual** | `v` (characters), `V` (lines), Ctrl+v (block) | Select text |

**If lost: press Esc (maybe twice).** You are then in Normal mode.

---

## 2. Saving and quitting (all from Normal mode, typing `:`)

| Command | Meaning |
|---|---|
| `:w` | Write (save) |
| `:q` | Quit (refuses if there are unsaved changes) |
| `:wq` or `:x` or `ZZ` | Save and quit |
| `:q!` | **Quit and discard** changes |
| `:w file` | Save as another file |
| `:w !sudo tee %` | Save a file you opened without permission, using sudo |

### What `!` means

`!` means **force past Vim's own safety checks**, for example "quit even though the buffer is modified" (`:q!`). It does **not** override the **operating system's file permissions**. `:w!` can overwrite a file that Vim marked read-only (a flag or a permission Vim can work around as the owner), but if the **kernel** says you may not write that file (it is root-owned and you are a normal user), `:w!` **still fails** with "Permission denied" (E212). The kernel decides, not the editor.

That is why you use `sudoedit file` (or `sudo vim file`) from the start, or the `:w !sudo tee %` trick, which writes the buffer through a privileged command.

---

## 3. Moving around (Normal mode)

| Keys | Movement |
|---|---|
| `h j k l` | Left, down, up, right (arrow keys also work) |
| `w`, `b` | Next word, previous word |
| `0`, `^`, `$` | Start of line, first non-blank, end of line |
| `gg`, `G`, `5G` or `:5` | Top, bottom, line 5 |
| `Ctrl+f`, `Ctrl+b` | Page down, page up |
| `%` | Jump to the matching bracket |

---

## 4. Editing (Normal mode)

| Keys | Action |
|---|---|
| `x` | Delete the character |
| `dd` | **Delete (cut) the line** |
| `dw`, `d$`, `d0` | Delete a word, to the end of line, to the start |
| `yy` | **Yank (copy) the line**. `yw` copies a word |
| `p`, `P` | **Paste** after / before the cursor |
| `u` | **Undo** |
| `Ctrl+r` | **Redo** |
| `.` | Repeat the last change |
| `cw`, `cc` | Change a word / the whole line (deletes then enters Insert mode) |
| `3dd`, `5yy` | A **count** repeats: delete 3 lines, copy 5 |
| `>>`, `<<` | Indent / unindent |

Deleting and yanking both fill the **same register**, which is why `dd` followed by `p` is how you **move** a line.

---

## 5. Searching and replacing

| Command | Meaning |
|---|---|
| `/text` then Enter | Search forward. `n` next match, `N` previous |
| `?text` | Search backward |
| `*` | Search for the word under the cursor |
| `:s/old/new/` | Replace the first match on **this line** |
| `:s/old/new/g` | Replace **all** on this line |
| `:%s/old/new/g` | Replace **in the whole file** |
| `:%s/old/new/gc` | Same, but **confirm** each |
| `:set number` | Show line numbers |
| `:set paste` | Avoid auto-indent mangling when pasting |

---

## 6. Useful extras

`:e file` open another file · `:r file` insert a file · `:!command` run a shell command · `vimtutor` is an interactive 30-minute tutorial · `:help topic`. **Swap files:** Vim creates `.file.swp`. If it crashes, the next open warns you ("swap file exists"): recover with `:recover` or delete the swap if you are sure.

---

## 7. Tell it like this (about 30 seconds)

> "Vim is modal: in Normal mode keys are commands, in Insert mode they type text, and from Normal mode, `:` opens the command line. I press `i` to insert and Esc to go back. To save and quit I use `:wq`, and `:q!` to quit without saving. I move with `h j k l`, `w`, `0`, `$`, `gg` and `G`, delete a line with `dd`, copy with `yy`, paste with `p`, undo with `u`, search with `/`, and replace across the file with `:%s/old/new/g`. The `!` forces past Vim's own checks but doesn't override file permissions, since the kernel decides that, so for root-owned files I use `sudoedit`."

---

## 8. Self-test

<details><summary>1. How do you get out of Insert mode? Quit without saving? Save and quit?</summary>Esc. `:q!`. `:wq`.</details>
<details><summary>2. What does <code>dd</code> then <code>p</code> do?</summary>Cuts a line and pastes it below the cursor, so it moves the line.</details>
<details><summary>3. How do you replace every "foo" with "bar" in the file?</summary>`:%s/foo/bar/g`.</details>
<details><summary>4. Why does <code>:w!</code> fail on a root-owned file?</summary>`!` overrides Vim's checks but not operating system permissions. Use `sudoedit` or `:w !sudo tee %`.</details>
<details><summary>5. Undo and redo?</summary>`u` and `Ctrl+r`.</details>

## 9. Summary

Vim is modal: Normal (commands), Insert (typing), Command-line (`:` commands), Visual (selection). Esc returns to Normal. `:w`, `:q`, `:wq`, `:q!` save and quit. Move with `hjkl`, `w`, `0`, `$`, `gg`, `G`. Edit with `dd`, `yy`, `p`, `u`, `Ctrl+r`. Search with `/`, replace with `:%s/a/b/g`. `!` does not override filesystem permissions.
