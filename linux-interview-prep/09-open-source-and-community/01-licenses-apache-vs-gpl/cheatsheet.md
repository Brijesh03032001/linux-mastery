# Cheat Sheet: Apache vs GPL (Q12)

## The answer in one line
**Apache is permissive (closed-source derivatives allowed). GPL is copyleft (distributed derivatives must be GPL with source).**

![License spectrum](diagrams/spectrum.png)

## Side by side

| | Apache 2.0 | GPL |
|---|---|---|
| Type | Permissive | Strong copyleft |
| Commercial use | Yes | Yes |
| Keep modifications closed | **Yes** | **No** (if distributed) |
| Use in proprietary product | **Yes** | Only if the whole is GPL |
| Source on distribution | No | **Yes** |
| Patent grant | **Explicit** + retaliation | GPLv3 yes |
| Notices | Keep copyright, license, NOTICE; state changes | Keep |
| Trademark | Not granted | n/a |
| Examples | Kubernetes, Kafka, Android user space, OpenStack | Linux kernel (GPLv2), GCC, Git, Bash |

## Families

| Family | Licenses | Rule |
|---|---|---|
| Permissive | MIT, BSD, Apache 2.0 | Do almost anything, keep notice |
| Weak copyleft | LGPL, MPL | Changes to the library / files shared. Proprietary code may link |
| Strong copyleft | GPLv2, GPLv3 | Distributed derivatives must be GPL |
| Network copyleft | AGPL | Network users get the source too |

## Triggers
GPL obligations arise on **distribution**, not private use. AGPL also on **network use**.

## GPLv2 vs v3
v3: patent protections, anti-"tivoization", Apache 2.0 compatibility. Linux kernel stays **GPLv2**.

## Compatibility
Apache 2.0 into GPLv3: **yes**. Apache 2.0 with GPLv2-only: **generally incompatible**. GPL into Apache project: **no** (without relicensing). MIT/BSD: compatible with nearly all.

## Scenarios
- Apache lib in proprietary product: **OK**, keep notices.
- GPL code in shipped product: **whole must be GPL**.
- GPL used internally only: **no obligation**.
- LGPL dynamically linked: **OK**; share library changes.

## Other terms
**Dual licensing** (GPL + commercial, e.g. MySQL). **CLA** (contributor agreement). **Source-available** is not open source. **Copyleft** = using copyright to keep freedoms.

## Why choose
Permissive: adoption, simplicity. Copyleft: keep improvements open, prevent closed forks.

## Three-beat narration
1. Permissive vs copyleft
2. Trigger: distribution (AGPL: network)
3. Patents, compatibility, why each is chosen

## Do not say
- "GPL cannot be used commercially."
- "GPL forces you to publish everything."
- Legal advice.
