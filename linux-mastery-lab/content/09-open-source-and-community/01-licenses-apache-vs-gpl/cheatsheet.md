# Cheat Sheet: Apache vs GPL (Q12)

_Concepts for an interview, not legal advice._

## The answer in one line

**Apache is permissive (closed-source derivatives allowed). GPL is copyleft (distributed derivatives must be GPL with source).**

![License spectrum](diagrams/spectrum.png)

## Side by side

|                            | Apache 2.0                                                   | GPL                                  |
| -------------------------- | ------------------------------------------------------------ | ------------------------------------ |
| Type                       | Permissive                                                   | Strong copyleft                      |
| Commercial use             | Yes                                                          | Yes                                  |
| Keep modifications closed  | **Yes**                                                      | **No** (if distributed)              |
| Use in proprietary product | **Yes**                                                      | Only if the whole is GPL             |
| Source on distribution     | No                                                           | **Yes**                              |
| Patent grant               | **Explicit** + retaliation                                   | GPLv3: explicit. GPLv2: none stated  |
| Notices                    | Keep copyright, license, NOTICE (if any); mark changed files | Keep                                 |
| Trademark                  | Not granted                                                  | n/a                                  |
| Examples                   | Kubernetes, Kafka, Android user space, OpenStack             | Linux kernel (GPLv2), GCC, Git, Bash |

## Families

| Family           | Licenses             | Rule                                                             |
| ---------------- | -------------------- | ---------------------------------------------------------------- |
| Permissive       | MIT, BSD, Apache 2.0 | Do almost anything, keep notice                                  |
| Weak copyleft    | LGPL, MPL            | Changes to the library / files shared. Proprietary code may link |
| Strong copyleft  | GPLv2, GPLv3         | Distributed derivatives must be GPL                              |
| Network copyleft | AGPL                 | Users of a modified version over a network get its source too    |

## Triggers

| Situation                              | GPL              | AGPL              | Apache / MIT |
| -------------------------------------- | ---------------- | ----------------- | ------------ |
| Private or internal use, even modified | Nothing          | Nothing           | Nothing      |
| Modified version served over a network | Nothing          | **Offer source**  | Nothing      |
| Distribute a derivative                | **GPL + source** | **AGPL + source** | Keep notices |

## GPLv2 vs v3

v3: patent protections, anti-"tivoization", Apache 2.0 compatibility. Linux kernel stays **GPLv2**.

## Compatibility

| Combination                          | Result                                    |
| ------------------------------------ | ----------------------------------------- |
| Apache 2.0 code into a GPLv3 project | **Yes** (whole is GPLv3)                  |
| Apache 2.0 with GPLv2-only           | **Generally incompatible** (patent terms) |
| GPL code into an Apache project      | **No** (without relicensing)              |
| MIT / BSD                            | Compatible with nearly all                |

## Scenarios

- Apache lib in proprietary product: **OK**, keep notices.
- GPL code in shipped product: **whole must be GPL**.
- GPL used internally only: **no obligation**.
- LGPL dynamically linked: **OK**; share library changes, users can replace it.

## Vocabulary

| Term             | Meaning                                               |
| ---------------- | ----------------------------------------------------- |
| Copyright        | Author's default right to control copying             |
| Licence          | Permission from the copyright holder, with conditions |
| Distribution     | Giving a copy outside your organisation ("conveying") |
| Derivative work  | Work based on, or including, the original             |
| Copyleft         | Using copyright to keep freedoms in derivatives       |
| Dual licensing   | GPL + commercial (e.g. MySQL)                         |
| CLA              | Contributor's grant of rights to the project owner    |
| Source-available | Code visible but use restricted; not open source      |

## See it on Ubuntu

`ls /usr/share/doc/<package>/` → `copyright` file with its licence · `ls /usr/share/common-licenses` → full texts (GPL-2, GPL-3, Apache-2.0 ...).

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
