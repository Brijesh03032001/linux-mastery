---
name: lscpu
category: System information
summary: Describe the CPU: architecture, model, cores, threads, caches and virtualization.
synopsis: lscpu [options]
package: util-linux
level: intermediate
related: uname, free, lsblk, top, uptime
lessons: memory-and-cpu/monitoring-cpu-and-memory, virtualization-containers-cloud/cloud-instances
tags: cpu, cores, threads, hardware, virtualization
---

## In one sentence

`lscpu` gathers what the kernel knows about the processors into one readable report: architecture,
model name, how many sockets, cores and threads, cache sizes, and whether you are inside a virtual
machine.

## How to think about it

"How many CPUs does this machine have?" has three honest answers, and `lscpu` shows all of them:

| Term       | Meaning                                                                                                         |
| ---------- | --------------------------------------------------------------------------------------------------------------- |
| **Socket** | A physical processor chip on the motherboard                                                                    |
| **Core**   | An independent processing unit inside a chip                                                                    |
| **Thread** | A hardware thread. With simultaneous multithreading (Intel calls it Hyper-Threading), one core runs two threads |

The line `CPU(s):` counts **logical CPUs**, the units the scheduler sees:

```text
CPU(s) = Socket(s) × Core(s) per socket × Thread(s) per core
```

For example, 1 socket × 4 cores × 2 threads = 8 logical CPUs. This is the number to compare with the
load average.

Other lines worth knowing: `Architecture` (`x86_64`, `aarch64`), `Model name`, the `L1d`/`L2`/`L3`
cache sizes, `NUMA node(s)`, and `Hypervisor vendor`, which appears only when you are running inside
a virtual machine.

> **Key idea** `CPU(s)` counts hardware threads, not cores. Eight "CPUs" may be four cores doing two
> threads each.

## Options you will actually use

| Option | What it does                                                                |
| ------ | --------------------------------------------------------------------------- |
| (none) | The full human-readable report                                              |
| `-e`   | One line per logical CPU, with its core, socket, NUMA node and online state |
| `-p`   | Parsable output (comma separated), for scripts                              |
| `-J`   | JSON output                                                                 |
| `-C`   | A table of the CPU caches                                                   |

## Examples

### See the overview

```bash
$ lscpu
```

Read the `CPU(s)`, `Thread(s) per core`, `Core(s) per socket` and `Socket(s)` lines first; the exact
set of lines depends on the CPU and the util-linux version.

### Only the counts

```bash
$ lscpu | grep -E '^ *(CPU\(s\)|Thread\(s\)|Core\(s\)|Socket\(s\))'
```

Newer versions indent some lines under a heading, which is why the pattern allows leading spaces.

### Am I in a virtual machine?

```bash
$ lscpu | grep -i hypervisor
```

A `Hypervisor vendor:` line (for example `KVM` or `Microsoft`) means a VM, and no output usually means
bare metal. `systemd-detect-virt` gives a one-word answer too.

### One line per logical CPU

```bash
$ lscpu -e
```

Shows which logical CPUs share a core, which matters when you pin programs to CPUs.

### Compare with nproc

```bash
$ nproc
```

`nproc` prints how many processing units **this process** may use, which can be fewer than `CPU(s)`
when CPU affinity limits it.

## Common mistakes

- **Calling every logical CPU a core.** With two threads per core, the core count is half of
  `CPU(s)`. Licences and capacity planning often care about the difference.
- **Reading `Virtualization: VT-x` as "this is a VM".** That line means the CPU **supports** hardware
  virtualization. `Hypervisor vendor` is the line that says you are inside one.
- **Trusting it inside a container.** A container sees the host's CPUs; its real limit is set by
  cgroups (for example a CPU quota) and is not shown by `lscpu`.
- **Parsing the default output in scripts.** Its lines vary between versions; use `-p` or `-J`.

> **Try it** The [playground](/playground) does not simulate `lscpu`. On a real Linux machine, run
> `lscpu`, multiply the socket, core and thread counts, and check the result equals `CPU(s)`. Then
> run `nproc`.

## Good to know

- `lscpu` reads `/proc/cpuinfo` and `/sys/devices/system/cpu`; `/proc/cpuinfo` has the raw detail,
  one block per logical CPU.
- On cloud instances, the instance type's "vCPUs" are logical CPUs, usually hardware threads.
