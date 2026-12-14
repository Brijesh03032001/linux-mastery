# Cheat Sheet: Vi/Vim

![Modes](diagrams/vim-modes.png)

**Lost? Press Esc.** You are then in Normal mode.

| Mode         | Enter                     | Use                                                                 |
| ------------ | ------------------------- | ------------------------------------------------------------------- |
| Normal       | Esc (default)             | Commands, movement                                                  |
| Insert       | `i` `a` `o` · `I` `A` `O` | Type (before/after cursor, line below · line start/end, line above) |
| Command-line | `:`                       | Save, quit, replace, run commands                                   |
| Visual       | `v` `V` `Ctrl+v`          | Select characters / lines / block, then `d` or `y`                  |

## Save and quit

| Command                      | Meaning                                       |
| ---------------------------- | --------------------------------------------- |
| `:w` · `:w file`             | Save · save a copy as `file`                  |
| `:q`                         | Quit (refuses if unsaved changes)             |
| `:wq` · `:x` · `ZZ`          | Save and quit                                 |
| **`:q!`**                    | **Quit, discard changes**                     |
| `:w !sudo tee % > /dev/null` | Save a root-owned file you opened as yourself |

## Move

| Keys                      | Movement                                |
| ------------------------- | --------------------------------------- |
| `h j k l`                 | Left, down, up, right                   |
| `w` · `b`                 | Next word · previous word               |
| `0` · `^` · `$`           | Line start · first non-blank · line end |
| `gg` · `G` · `5G` or `:5` | Top · bottom · line 5                   |
| `Ctrl+f` · `Ctrl+b`       | Page down · page up                     |
| `%`                       | Matching bracket                        |

## Edit

| Keys                      | Action                              |
| ------------------------- | ----------------------------------- |
| `x`                       | Delete character                    |
| `dd` · `dw` · `d$` · `d0` | Cut line · word · to end · to start |
| `yy` · `yw`               | Copy line · word                    |
| `p` · `P`                 | Paste after/below · before/above    |
| `u` · `Ctrl+r` · `.`      | Undo · redo · repeat last change    |
| `cw` · `cc`               | Change word · line (then type)      |
| `3dd` · `5yy`             | Counts repeat                       |
| `>>` · `<<`               | Indent · unindent                   |

**Grammar:** operator (`d` `c` `y`) + count + motion (`w` `$` `0` `G` `gg`): `d3w`, `c$`, `yG`, `dgg`. `dd` + `p` moves a line.

## Search and replace

| Command                      | Meaning                                  |
| ---------------------------- | ---------------------------------------- |
| `/text` · `?text`            | Search forward · backward                |
| `n` · `N` · `*`              | Next · previous · word under cursor      |
| `:s/a/b/` · `:s/a/b/g`       | First / all matches on this line         |
| **`:%s/a/b/g`**              | All matches in the file                  |
| `:%s/a/b/gc`                 | Same, confirm each                       |
| `:set number` · `:set paste` | Line numbers · paste without auto-indent |

## Facts

| Fact             | Remember                                                                        |
| ---------------- | ------------------------------------------------------------------------------- |
| `!`              | Forces past **Vim's** checks, **not OS permissions** (E212 on root-owned files) |
| Root-owned files | `sudoedit file` (editor runs as you, file written back as root)                 |
| Swap file        | `.file.swp` = unsaved edits; recover with `:recover` or `vim -r file`           |
| Extras           | `:e file` · `:r file` · `:!cmd` · `:r !date` · `:help topic`                    |
| Learn            | `vimtutor` (about 30 minutes)                                                   |
