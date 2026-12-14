---
name: dmesg
category: System information
summary: Print the kernel's message buffer: hardware detection, driver errors and out-of-memory kills.
synopsis: dmesg [options]
package: util-linux
level: intermediate
related: journalctl, lsblk, lscpu, free, uname
lessons: memory-and-cpu/monitoring-cpu-and-memory, linux-foundations/boot-process-and-init
tags: kernel, logs, hardware, drivers, oom
---

## In one sentence

`dmesg` ("display messages") prints the **kernel ring buffer**: the messages the kernel itself writes
about hardware, drivers, filesystems and memory trouble.

## How to think about it

Programs write their logs through the journal or files in `/var/log`. The **kernel** writes into its
own buffer in memory, the **ring buffer**. "Ring" means fixed size: when it is full, the oldest
messages are overwritten.

That buffer is the first place to look when the problem is below your programs:

| Symptom                                   | What `dmesg` may show                                      |
| ----------------------------------------- | ---------------------------------------------------------- |
| A USB disk or network card "does nothing" | Whether the kernel saw the device and which driver took it |
| A process vanished without an error       | An out-of-memory (OOM) kill naming the process             |
| A filesystem turned read-only             | I/O errors from the disk and the filesystem's reaction     |
| Boot is slow or a device fails            | Driver errors and timeouts, with times since boot          |

Each line starts with the time **since boot**, in seconds, in square brackets.

On Ubuntu, reading the buffer is restricted to root, so ordinary users need `sudo`.

> **Key idea** `dmesg` shows the kernel's view of the machine since boot. The same messages are also
> stored in the journal, where `journalctl -k` can read them for this or earlier boots.

## Options you will actually use

| Option      | What it does                                               |
| ----------- | ---------------------------------------------------------- |
| `-T`        | Print human-readable dates instead of seconds since boot   |
| `-H`        | Human-friendly output: relative times, colour, and a pager |
| `-w`        | Wait and follow: print new messages as they arrive         |
| `-l LEVELS` | Only these levels, for example `-l err,warn`               |
| `-k`        | Only messages from the kernel itself                       |
| `-x`        | Show the facility and level of each line                   |

## Examples

### Read the latest kernel messages

```bash
$ sudo dmesg | tail -20
```

The last 20 lines, usually the ones that matter for a problem that occurred moments ago.

### Show real dates and times

```bash
$ sudo dmesg -T | tail
```

Easier to match with other logs. The manual warns that these times can be inaccurate after the
machine has been suspended.

### Show only errors and warnings

```bash
$ sudo dmesg -l err,warn
```

### Watch while you plug in a device

```bash
$ sudo dmesg -w
```

Plug in a USB stick and watch the kernel detect it and name the new disk (for example `sdb`). Press
Ctrl+C to stop.

### Look for out-of-memory kills

```bash
$ sudo dmesg -T | grep -i 'out of memory'
```

Each match names the process the kernel ended to free memory.

## Common mistakes

- **Running it without `sudo` on Ubuntu.** You get
  `dmesg: read kernel buffer failed: Operation not permitted`, because reading kernel messages is
  restricted to root.
- **Expecting messages from before the last reboot.** The ring buffer lives in memory. For the
  previous boot, use `journalctl -k -b -1` (if the journal is kept on disk).
- **Expecting old messages on a busy system.** A chatty driver can fill the buffer and push early boot
  messages out. The journal keeps a longer history.
- **Clearing the buffer while investigating.** `dmesg -c` prints and then **empties** the buffer; the
  evidence is gone for the next person.

> **Try it** In the [playground](/playground), run `dmesg` and read the error, then run `sudo dmesg` and
> find the line where the kernel reports its version. Compare it with `uname -r`.

## Good to know

- The restriction comes from the kernel setting `kernel.dmesg_restrict`; `sysctl kernel.dmesg_restrict`
  shows `1` when only privileged users may read the buffer.
- `journalctl -k` reads the same kernel messages from the journal and accepts all of journalctl's
  filters, such as `--since`.
