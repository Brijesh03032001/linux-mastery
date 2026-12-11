# Cheat Sheet: Vi/Vim

![Modes](diagrams/vim-modes.png)

**Lost? Press Esc.**

| Mode | Enter | Use |
|---|---|---|
| Normal | Esc (default) | Commands |
| Insert | `i a o I A O` | Type |
| Command-line | `:` | Save, quit, replace |
| Visual | `v V Ctrl+v` | Select |

## Save and quit
`:w` save · `:q` quit · `:wq` / `:x` / `ZZ` save+quit · **`:q!` discard** · `:w file` · `:w !sudo tee %` (root-owned file).

## Move
`h j k l` · `w b` · `0 ^ $` · `gg G 5G` · `Ctrl+f/b` · `%`.

## Edit
`x` · `dd` · `dw d$` · `yy yw` · `p P` · `u` undo · `Ctrl+r` redo · `.` repeat · `cw cc` · counts (`3dd`, `5yy`) · `>> <<`.

## Search and replace
`/text` `n` `N` · `?text` · `*` · `:s/a/b/g` (line) · **`:%s/a/b/g`** (file) · `gc` confirm.

## Facts
`!` forces past **Vim's** checks, **not OS permissions**. Use `sudoedit`. `dd` + `p` moves a line. Swap file `.file.swp` = crash recovery. `vimtutor`.
