# Lesson 4.5: Vi/Vim Essentials

> **Syllabus topic 6.** Normal, insert and command-line modes. Saving and quitting: `:w`, `:wq`, `:q!`. Navigation, searching, substitution, copying, deleting, pasting and undo. Why `!` does not automatically override filesystem permissions.
> **Priority:** Low for a theory interview, but "how do you exit vim?" is a classic. **Reading time:** 20 minutes.

## What you will be able to do after this lesson

- Explain Vim's **modes**, which is the one idea that makes it make sense.
- Save, quit, move, search, replace, copy, delete, paste and undo.
- Combine an operator, a count and a motion (`d3w`) instead of memorising every command.
- Explain why `:w!` does not give you permission to write a read-only file.

---

## 1. Start with a keyboard that has two personalities

In most editors, typing a letter inserts that letter. In **vi/Vim**, a key's meaning depends on the **mode** you are in. A **mode** is the state that decides what your keys do: in one mode keys **type text**, in another keys **are commands** (`dd` deletes a line).

It looks odd, but it means you can edit without leaving the main area of the keyboard or touching the mouse, which is useful over SSH. `vi` is on virtually every Linux system, so it is the editor you can rely on in a rescue shell or on a minimal server. On Ubuntu, `vi` starts Vim ("Vi IMproved").

One more term: Vim edits a **buffer**, an in-memory copy of the file. Nothing reaches the disk until you **write** (save) the buffer.

![The modes of Vim](diagrams/vim-modes.png)

| Mode             | How you get there                                                                                                                                        | What it is for                               |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| **Normal**       | The **default**. Press **Esc** from anywhere                                                                                                             | Navigate and issue commands                  |
| **Insert**       | `i` (insert before the cursor), `a` (append after), `o` (open a new line below), `I` (start of the line's text), `A` (end of line), `O` (new line above) | Type text                                    |
| **Command-line** | `:` from Normal                                                                                                                                          | Save, quit, search and replace, run commands |
| **Visual**       | `v` (characters), `V` (lines), Ctrl+v (block)                                                                                                            | Select text, then act on it (`d`, `y`)       |

**If lost: press Esc (maybe twice).** You are then in Normal mode.

> **Analogy** Modes are like the gears of a car: the same pedal does different things in drive and in reverse. Where it breaks: a car always shows its gear on the dashboard, while Vim at most shows `-- INSERT --` at the bottom of the screen, and nothing at all in Normal mode. When in doubt, press Esc.

### Your first edit, step by step

```mermaid title="Your first edit, start to finish"
flowchart LR
  A["vim notes.txt"] --> B["Normal mode"]
  B -->|"i"| C["Insert mode: type"]
  C -->|"Esc"| B
  B -->|":wq then Enter"| D["saved, back in the shell"]
```

1. `vim notes.txt` opens the file (or a new, empty buffer if it does not exist). You start in **Normal** mode.
2. Press `i`. The bottom line normally shows `-- INSERT --`. Type a line of text.
3. Press **Esc**. You are back in Normal mode; the `-- INSERT --` marker disappears.
4. Type `:wq` and press Enter. `:` opens the command line at the bottom, `w` writes the buffer to the file, `q` quits.

> **Try it** On a real Linux machine, run `vimtutor`: a hands-on lesson inside Vim itself that takes about 30 minutes. (In the [playground](/playground), `vim` opens a simple editor panel instead of real Vim, so practise these keys on a real machine.)

---

## 2. Saving and quitting (all from Normal mode, typing `:`)

| Command                      | Meaning                                                       |
| ---------------------------- | ------------------------------------------------------------- |
| `:w`                         | Write (save)                                                  |
| `:q`                         | Quit (refuses if there are unsaved changes)                   |
| `:wq` or `:x` or `ZZ`        | Save and quit (`:x` and `ZZ` write only if something changed) |
| `:q!`                        | **Quit and discard** changes                                  |
| `:w file`                    | Save a copy under another name                                |
| `:w !sudo tee % > /dev/null` | Save a file you opened without permission, using sudo         |

### What `!` means

`!` means **force past Vim's own safety checks**, for example "quit even though the buffer is modified" (`:q!`). It does **not** override the **operating system's file permissions**.

Two cases show the difference:

1. **You own the file, but it is read-only** (for example mode `444`). Vim refuses a plain `:w` and suggests adding `!`. `:w!` then works, because as the owner you are allowed to change the file's mode; Vim is only overriding its own caution.
2. **The kernel says you may not write the file** (it belongs to root and you are a normal user). `:w!` **still fails** with error E212, "Can't open file for writing". The kernel decides, not the editor.

> **Key idea** `!` overrides **Vim's** checks. It never overrides the **kernel's** permission checks (Lesson 4.3).

That is why you edit system files with `sudoedit file` (or `sudo vim file`) from the start. `sudoedit` copies the file to a temporary file, opens your editor on it **as you**, then copies the result back **as root** when you quit, so the editor itself never runs with root privileges.

If you have already made changes as a normal user, `:w !sudo tee % > /dev/null` rescues them:

1. `:w !cmd` (note the space before `!`) sends the whole buffer to the **standard input** of `cmd`, instead of writing a file.
2. `%` stands for the current file's name.
3. `sudo tee %` runs [`tee`](/commands/tee) as root, which writes its input into that file (and `> /dev/null` hides the copy it would print). Vim then notices the file changed on disk and asks whether to reload it.

> **Try it** In the [playground](/playground), run `ls -l /etc/hosts` and `id`. The file belongs to root, and only its owner may write (`rw-r--r--`), so no editor running as you could save changes to it, with or without `!`.

---

## 3. Moving around (Normal mode)

| Keys                    | Movement                                     |
| ----------------------- | -------------------------------------------- |
| `h j k l`               | Left, down, up, right (arrow keys also work) |
| `w`, `b`                | Next word, previous word                     |
| `0`, `^`, `$`           | Start of line, first non-blank, end of line  |
| `gg`, `G`, `5G` or `:5` | Top, bottom, line 5                          |
| `Ctrl+f`, `Ctrl+b`      | Page down, page up                           |
| `%`                     | Jump to the matching bracket                 |

Most movements accept a **count** in front: `5j` moves down five lines, `3w` moves forward three words.

---

## 4. Editing (Normal mode)

| Keys             | Action                                                               |
| ---------------- | -------------------------------------------------------------------- |
| `x`              | Delete the character                                                 |
| `dd`             | **Delete (cut) the line**                                            |
| `dw`, `d$`, `d0` | Delete a word, to the end of line, to the start                      |
| `yy`             | **Yank (copy) the line**. `yw` copies a word                         |
| `p`, `P`         | **Paste** after / before the cursor (for whole lines: below / above) |
| `u`              | **Undo**                                                             |
| `Ctrl+r`         | **Redo**                                                             |
| `.`              | Repeat the last change                                               |
| `cw`, `cc`       | Change a word / the whole line (deletes, then enters Insert mode)    |
| `3dd`, `5yy`     | A **count** repeats: delete 3 lines, copy 5                          |
| `>>`, `<<`       | Indent / unindent                                                    |

### The grammar: operator, count, motion

You do not need to memorise every combination, because Vim commands are built like short sentences:

| Part                    | Examples                                                      | Meaning        |
| ----------------------- | ------------------------------------------------------------- | -------------- |
| **Operator** (the verb) | `d` delete, `c` change, `y` yank                              | What to do     |
| **Count** (optional)    | `2`, `3`                                                      | How many times |
| **Motion** (the object) | `w` word, `$` end of line, `0` start of line, `G` end of file | How far        |

So `d3w` deletes three words, `c$` changes everything to the end of the line, `yG` copies from here to the end of the file, and `dgg` deletes from here to the top. Doubling the operator (`dd`, `yy`, `cc`) means "the whole line".

> **Key idea** Learn a few operators and a few motions, and you can combine them freely. The command you need is usually "operator + motion".

Deleting and yanking both fill the same **register** (Vim's clipboard, the unnamed register), which is why `dd` followed by `p` is how you **move** a line: cut it here, paste it below the line the cursor is now on.

> **Common mistake** Typing `:wq` while still in Insert mode. The characters `:wq` go into your file as text. Press **Esc** first, remove the stray characters (`x` deletes one character; `u` undoes the whole insert), then type `:wq`.

---

## 5. Searching and replacing

| Command            | Meaning                                                                                                          |
| ------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `/text` then Enter | Search forward. `n` next match, `N` previous                                                                     |
| `?text`            | Search backward                                                                                                  |
| `*`                | Search forward for the word under the cursor                                                                     |
| `:s/old/new/`      | Replace the first match on **this line**                                                                         |
| `:s/old/new/g`     | Replace **all** matches on this line                                                                             |
| `:%s/old/new/g`    | Replace **in the whole file** (`%` means "every line")                                                           |
| `:%s/old/new/gc`   | Same, but **confirm** each one (`y` yes, `n` no)                                                                 |
| `:set number`      | Show line numbers                                                                                                |
| `:set paste`       | Stop auto-indent from mangling pasted text (rarely needed in modern Vim, which detects pastes in most terminals) |

The search pattern is a regular expression, like `grep`'s (Lesson 4.1), so `.` matches any character. Read `:%s/old/new/g` left to right: on every line (`%`), substitute (`s`) `old` with `new`, globally within each line (`g`).

---

## 6. Useful extras

| Command       | Does                                       |
| ------------- | ------------------------------------------ |
| `:e file`     | Open another file                          |
| `:r file`     | Insert a file's contents below the cursor  |
| `:!command`   | Run a shell command, then return to Vim    |
| `:r !date`    | Insert a command's output                  |
| `:help topic` | Built-in help (`:q` closes it)             |
| `vimtutor`    | The interactive tutorial, about 30 minutes |

**Swap files:** while you edit, Vim keeps your unsaved changes in a swap file, `.file.swp`, next to the file. If Vim or the connection crashes, the next time you open the file Vim warns that a swap file exists. Recover with `:recover` (or start with `vim -r file`), check the result, save, and then delete the `.swp` file. If the swap file belongs to a Vim session that is still running elsewhere, close that session instead.

---

## 7. Tell it like this (about 30 seconds)

> "Vim is modal: in Normal mode keys are commands, in Insert mode they type text, and from Normal mode, `:` opens the command line. I press `i` to insert and Esc to go back. To save and quit I use `:wq`, and `:q!` to quit without saving. I move with `h j k l`, `w`, `0`, `$`, `gg` and `G`, delete a line with `dd`, copy with `yy`, paste with `p`, undo with `u`, search with `/`, and replace across the file with `:%s/old/new/g`. The `!` forces past Vim's own checks but doesn't override file permissions, since the kernel decides that, so for root-owned files I use `sudoedit`."

---

## 8. Self-test

<details>
<summary>1. How do you get out of Insert mode? Quit without saving? Save and quit?</summary>

Esc returns to Normal mode. `:q!` quits without saving. `:wq` (or `:x`, or `ZZ`) saves and quits.
</details>

<details>
<summary>2. What does <code>dd</code> then <code>p</code> do?</summary>

`dd` cuts the current line; `p` pastes it below the line the cursor is now on. Together they move a line down by one.
</details>

<details>
<summary>3. How do you replace every "foo" with "bar" in the file?</summary>

`:%s/foo/bar/g`. Add `c` (`:%s/foo/bar/gc`) to confirm each replacement.
</details>

<details>
<summary>4. Why does <code>:w!</code> fail on a root-owned file?</summary>

`!` overrides Vim's own checks but not the operating system's permissions, and the kernel refuses to let a normal user write a file only root may write. Use `sudoedit`, or `:w !sudo tee % > /dev/null`.
</details>

<details>
<summary>5. Undo and redo?</summary>

`u` and `Ctrl+r`.
</details>

<details>
<summary>6. What does <code>d3w</code> do, and why?</summary>

It deletes three words. `d` is the operator (delete), `3` the count and `w` the motion (word). The same pattern gives `y3w` (copy three words) and `c3w` (change three words).
</details>

<details>
<summary>7. You typed <code>:wq</code> and it appeared as text in your file. What happened, and how do you recover?</summary>

You were still in Insert mode, so the keys were typed as text. Press Esc, delete the stray characters (`x`, or `u` to undo that insert), then type `:wq` in Normal mode.
</details>

<details>
<summary>8. <code>:w!</code> works on a read-only file you own, but not on <code>/etc/hosts</code>. Why the difference?</summary>

On your own file, "read-only" is a caution Vim can override, because as the owner you are allowed to change the file's permissions. On `/etc/hosts`, the kernel denies the write to a normal user, and `!` cannot override the kernel.
</details>

## 9. Summary

Vim is modal: Normal (commands), Insert (typing), Command-line (`:` commands), Visual (selection), and Esc always returns to Normal. `:w`, `:q`, `:wq` and `:q!` save and quit. Move with `hjkl`, `w`, `0`, `$`, `gg` and `G`, and edit with `dd`, `yy`, `p`, `u` and `Ctrl+r`; commands combine as operator + count + motion (`d3w`). Search with `/`, replace with `:%s/a/b/g`. `!` overrides Vim's checks, never the kernel's file permissions, so use `sudoedit` for system files.
