---
name: file
category: Working with files
summary: Identify what kind of data a file holds by looking at its contents, not its name.
synopsis: file [-bcdEhiklLNnprsSvzZ0] [--apple] [--exclude-quiet] [--extension] [--mime-encoding] [--mime-type] [-e testname] [-F separator] [-f namefile] [-m magicfiles] [-P name=value] file ...
package: file
level: beginner
related: stat, ls, cat, less
lessons: files-permissions-storage/files-and-text-tools, libraries-and-packaging/shared-vs-static-libraries, files-permissions-storage/storage-and-filesystems
tags: file type, magic, mime, identify
---

## In one sentence

`file` reads the first bytes of a file and tells you **what it really is**: text, a script, a program,
an image, an archive, a disk with a filesystem, and so on.

## How to think about it

Linux does not care about file name extensions. `photo.jpg` can be a shell script and `run` can be a
picture. Most formats, though, begin with a recognisable signature, called a **magic number**: ELF
programs start with the bytes `7f 45 4c 46` (`\x7fELF`), PNG images with `\x89PNG`, scripts with `#!`.
`file` compares the beginning of the file with a large database of such signatures and prints the
best description.

```text
name ──► (ignored)
bytes ──► compare with the magic database ──► "Bourne-Again shell script, ASCII text executable"
```

> **Key idea** Before you run, open or `cat` an unknown file, ask `file` what it is. It only reads,
> it never executes.

## Options you will actually use

| Option        | What it does                                                                            |
| ------------- | --------------------------------------------------------------------------------------- |
| `-b`          | Brief: print the description without the file name in front                             |
| `-i`          | Print a MIME type and character set, such as `text/plain; charset=us-ascii`             |
| `--mime-type` | Print only the MIME type, such as `text/plain`                                          |
| `-L`          | Follow symbolic links and describe the target (by default the link itself is described) |
| `-s`          | Also read block and character devices, such as a disk, to see what is on them           |
| `-z`          | Look inside compressed files                                                            |

## Examples

### Identify a text file

```bash
$ file /etc/hosts
/etc/hosts: ASCII text
```

### Recognise a script, and spot Windows line endings

```bash
$ file deploy.sh fo.sh
deploy.sh: Bourne-Again shell script, ASCII text executable
fo.sh:     Bourne-Again shell script, ASCII text executable, with CRLF line terminators
```

`file` reads the `#!/bin/bash` line. "with CRLF line terminators" warns that the script was saved on
Windows and will fail with a `bad interpreter` error until you convert it. Notice that `file` pads the
names so the descriptions line up.

### Look at a symbolic link, then at what it points to

```bash
$ file /bin
/bin: symbolic link to usr/bin
$ file -L /bin
/bin: directory
```

Without `-L` you learn that `/bin` is a link; with `-L` you learn what is at the other end.

### Get a machine-readable answer

```bash
$ file -b --mime-type /etc/hosts
text/plain
```

Scripts can branch on the MIME type instead of guessing from the extension.

### Check how a program was built

```bash
$ file /usr/bin/ls
```

On a 64-bit PC the answer begins `ELF 64-bit LSB pie executable, x86-64` and says
`dynamically linked`, which means the program loads shared libraries when it starts.

### See whether a new disk already holds a filesystem

```bash
$ sudo file -s /dev/sdb
```

An answer of `data` means no known signature was found (typical of an empty disk); an existing
filesystem is named, for example as ext4 with its UUID. Check this before you format anything.

## Common mistakes

- **Trusting the extension.** `invoice.pdf` from an email can be a program. `file` tells the truth
  about the contents.
- **Forgetting `-L` on links.** `file /usr/bin/editor` only says "symbolic link to ...". Add `-L` to
  describe the real file.
- **Running `file` on a disk without `-s`.** `file /dev/sdb` only reports that it is a block special
  file. `-s` makes it read the contents.
- **Reading "executable" as "has the x bit".** In "ASCII text executable", the word comes from the
  `#!` line, not from the permissions. Check permissions with [`ls -l`](/commands/ls).

> **Try it** In the [playground](/playground), run `file /etc/hosts`, `file /bin`, `file -L /bin`
> and `file /usr/bin/ls`, then create a symbolic link with `ln -s /etc/hosts h` and run `file h`.

## Good to know

- An empty file is reported as `empty`, and a directory as `directory`.
- `file` can be wrong: the magic database gives its best guess, and some text formats look alike. For
  text files, open them with [`less`](/commands/less) to be sure.
- [`stat`](/commands/stat) answers a different question: not "what is inside?" but "what does the
  filesystem know about it?" (size, owner, times, permissions).
