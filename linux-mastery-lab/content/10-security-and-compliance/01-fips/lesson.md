# Lesson 10.1: FIPS-Compliant Software

> **Interview question (Q20):** "Have you ever worked with FIPS-compliant software?"
> **Priority:** High (an "experience" question, and a Canonical product area through Ubuntu Pro). **Reading time:** about 35 minutes.
> **Builds on:** Lesson 5.1 (libraries, static linking), Lesson 8.1 (containers share the host kernel).
> **Important:** this asks about _your_ experience. Section 9 gives honest answers for each level.

## What you will be able to do after this lesson

- Explain what FIPS is, and what "FIPS-compliant" really means (a validated cryptographic **module**, in **approved mode**).
- Explain who needs it and why.
- Describe what changes on a system in FIPS mode.
- Describe how Ubuntu provides it (Ubuntu Pro), based on Canonical's own description.
- Explain the common pitfalls (static linking, containers, legacy algorithms).
- Answer the "have you used it?" question honestly.

---

## 1. Start with a certified lock

A government office needs door locks. It does not accept "this lock is strong, trust us". It requires a lock that has been **tested by an approved laboratory against a published standard**, and **registered with a certificate number**. And it also requires that the lock be **installed and used in the approved way**, because a certified lock fitted wrongly is no longer protecting anything.

FIPS is that idea for **cryptography**. Software that encrypts, signs or hashes data contains a cryptographic **module**. FIPS says: governments and regulated industries should only use modules that were **tested against a standard, validated, and run in their approved configuration**.

Where the analogy breaks: a lock, once made, stays the same. Software is updated all the time, and each update is a new version that the original certificate may not cover. That tension, between keeping the certified version and patching it, comes back in sections 3 and 6.

First, the three things cryptography does, since FIPS is about all of them:

| Operation   | What it does                                              | Example use                       |
| ----------- | --------------------------------------------------------- | --------------------------------- |
| **Encrypt** | Scramble data so only someone with the key can read it    | HTTPS, encrypted disks            |
| **Sign**    | Prove who produced some data, and that it has not changed | Package signatures, SSH host keys |
| **Hash**    | Produce a short fixed-size fingerprint of any data        | Checksums, password storage       |

Each is done by an **algorithm** (a precise recipe such as AES for encryption or SHA-256 for hashing), often with a **key** whose **size** (in bits) affects how hard it is to break.

> **Key idea** FIPS does not certify "a secure system". It certifies a specific **cryptographic module**, and it only counts when that module runs in its **approved mode**.

---

## 2. What FIPS is

**FIPS** (Federal Information Processing Standards) are US government standards published by **NIST** (the National Institute of Standards and Technology). **FIPS 140** (versions **140-2** and **140-3**) specifies security requirements for **cryptographic modules**.

Key terms:

| Term                       | Meaning                                                                                                                                                                  |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Cryptographic module**   | The hardware, software or firmware that implements cryptographic functions: for example a crypto library, or the kernel's crypto API                                     |
| **CMVP**                   | The **Cryptographic Module Validation Program**, run jointly by NIST and the Canadian Centre for Cyber Security. It validates modules and issues **certificate numbers** |
| **Validated**              | A specific module, at a specific version on specific platforms, was tested by an accredited lab and accepted by the CMVP                                                 |
| **Approved algorithms**    | A list of permitted algorithms and key sizes, such as AES, SHA-2 and SHA-3, RSA and ECDSA with adequate sizes, HMAC and approved random number generators                |
| **FIPS (approved) mode**   | The module operates only with approved algorithms and performs required self-tests                                                                                       |
| **Security levels 1 to 4** | Increasing strength of requirements, from software-only (Level 1) up to tamper-resistant hardware (Level 4)                                                              |

A **self-test** here is a check the module runs on itself. The classic kind is a _known-answer test_: encrypt or hash a fixed input and compare the result with the answer the standard says it must give. If the arithmetic is wrong, the module knows before it protects any real data.

**FIPS 140-2 versus 140-3.** 140-3 is the newer version, aligned with an international standard (ISO/IEC 19790). Per Canonical's page, **FIPS 140-2 certificates are being sunset in September 2026**. New systems must use valid 140-3 modules, while existing installations that used 140-2 can continue under NIST guidance.

![From the standard to a running system](diagrams/fips-flow.png)

Read the picture top to bottom: a standard, a module built to it, a lab test, a certificate, and only then a system that uses the module in approved mode.

---

## 3. What "FIPS-compliant" really means

The phrase is loosely used, so be precise. It is a favourite point for interviewers.

| Phrase                                | Meaning                                                                                              |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| **FIPS-validated** (or "certified")   | The **cryptographic module** has a CMVP certificate. This is the real thing                          |
| **Using FIPS-validated crypto**       | An application or system relies on a validated module, **in approved mode**                          |
| **FIPS-compliant**                    | Usually means the above. Strictly, **only the module is validated**, not the whole application or OS |
| **"FIPS-capable" or "FIPS-inspired"** | Uses approved algorithms but has **no validation**. Not accepted where validation is required        |

**Important consequences:**

- **The certificate belongs to a module version and a platform.** Update the library and the certificate may no longer cover the new binary. (See Canonical's approach, section 6.)
- **An application is not "FIPS certified" just by calling AES.** It must use a validated module in approved mode.
- FIPS is about **cryptography**. It does not make the whole system secure, and it is separate from other standards like **Common Criteria**.

> **Common mistake** Hearing "we use AES-256, so we are FIPS-compliant" and accepting it. AES is an approved **algorithm**, but FIPS validates an **implementation**. The useful questions are: which module, which certificate, for which version and platform, and is it running in approved mode?

---

## 4. Who needs it, and why

| Who                                                                                                   | Why                                                              |
| ----------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| **US federal agencies**                                                                               | Required for protecting sensitive but unclassified data          |
| **Contractors and suppliers to the US government**                                                    | Contracts demand it                                              |
| **FedRAMP** (cloud services sold to the US government), **CMMC** (defence contractors), **DISA STIG** | Compliance frameworks that depend on FIPS-validated cryptography |
| **Regulated industries** (finance, healthcare, critical infrastructure) and **other countries**       | Often adopt it as a procurement baseline                         |

A **compliance framework** is a set of rules an organisation must show it follows, usually to win or keep a contract. **DISA STIG** refers to the configuration guides (Security Technical Implementation Guides) of the US Defense Information Systems Agency.

Canonical's own description lists it as a prerequisite for wider compliance such as CMMC 2.0, FedRAMP and DISA STIG.

---

## 5. What changes when a system runs in FIPS mode

When an operating system is put in FIPS mode:

1. **Only approved algorithms and key sizes** are available to cryptographic libraries. Weak or non-approved ones are **refused or hidden**: for example MD5 for security purposes, RC4, DES, small RSA keys, old TLS versions or SSH algorithms outside the approved set.
2. The module runs **self-tests** at start-up (known-answer tests). If a test fails, the module refuses to operate.
3. The **kernel crypto API** and user-space libraries (OpenSSL's FIPS provider, GnuTLS, libgcrypt, OpenSSH's crypto, and so on) use their **validated** builds.
4. The **random number generator** is an approved deterministic generator.
5. On Linux it is switched on with a kernel boot parameter, `fips=1`, and the validated modules must be installed. A **reboot** is required.

(**TLS** is the protocol behind HTTPS; a **kernel boot parameter** is a setting passed to the kernel when it starts, visible in `/proc/cmdline`.)

```mermaid title="Inside a module in FIPS mode"
flowchart TD
  B["System boots with fips=1"] --> ST["Module runs its self-tests"]
  ST -->|fail| E["Module refuses to operate"]
  ST -->|pass| R["An application asks for an algorithm"]
  R --> Q{"Approved algorithm and key size?"}
  Q -->|yes| OK["Operation runs"]
  Q -->|no| NO["Refused or unavailable"]
```

> **Try it** In the [playground](/playground), run `cat /proc/sys/crypto/fips_enabled` and `sysctl crypto.fips_enabled`. Both report `0`: the kernel is not in FIPS mode. Then run `cat /proc/cmdline` and notice there is no `fips=1` among the boot parameters. On a system booted in FIPS mode, the first command prints `1`, and on Ubuntu `pro status` shows the FIPS service as enabled.

**Consequences for users and administrators:**

- **Some software breaks.** Anything depending on non-approved algorithms, such as old scripts using MD5 checksums for security, legacy VPNs, old SSH clients, or old TLS, may fail.
- **Passwords and keys:** key sizes and hash choices are constrained. Existing weak keys may be rejected.
- **Slight performance and compatibility costs**, and extra testing.
- **Mixed estates need care:** every system in the path (client, server, proxy) must agree on approved algorithms.

### Worked example: a script breaks after FIPS is enabled

A team enables FIPS mode on a build server. The next morning, a deployment script that verifies downloads fails with an error from its crypto library about an algorithm being unsupported or disabled (the exact wording depends on the tool). Work through it:

1. **Find the algorithm.** Reading the script shows it computes an **MD5** checksum of each download and compares it with a published value.
2. **Ask whether the use is security-relevant.** Here it is: the checksum is meant to prove the file was not tampered with. MD5 is not approved for that, so FIPS mode is doing its job.
3. **Replace it with an approved algorithm.** Switch to **SHA-256** (for example the `sha256sum` tool) and publish SHA-256 checksums.
4. **Do not "fix" it by turning FIPS off**, or by using a tool that bundles its own crypto. Both remove the guarantee the system was required to give.
5. **Test the whole path.** Any other machine that produces or checks those checksums must use the new algorithm too.

---

## 6. FIPS on Ubuntu

Based on Canonical's own description of its FIPS offering:

- FIPS is delivered through **Ubuntu Pro**, Canonical's subscription. It provides **certified cryptographic modules** that enable FIPS mode for the **whole system**, with a **one-command** enablement (the Pro client: `pro enable fips`, for the certified stream, or `fips-updates`).
- Canonical states that **from Ubuntu 22.04 LTS onwards, it has enabled compliance with FIPS 140-3**, and will maintain active 140-3 certificates for the lifetime of each release as long as the standard doesn't change.
- **Security versus strict certification.** NIST-validated modules are **frozen at the moment they were submitted**, and may therefore contain unpatched vulnerabilities. Canonical says it **continuously patches the FIPS modules** along with the rest of the distribution, because "security is more important than strict compliance", while ensuring the **FIPS functionality is unchanged**. It states this approach is supported by FedRAMP v5. (This is why there is a strictly-certified stream and an "updates" stream.)
- **Where:** on-premises (including air-gapped), in public clouds with **pre-enabled FIPS Ubuntu Pro images**, and at the edge with Ubuntu Core.
- Related tools in the Pro subscription include automated patching with Landscape, and hardening and audit tools (for example for DISA STIG and CIS profiles).

The two streams are a trade-off you should be able to explain in your own words:

| Stream         | You get                                                                   | You give up                                 |
| -------------- | ------------------------------------------------------------------------- | ------------------------------------------- |
| `fips`         | Exactly the binaries that were certified                                  | Security fixes made after certification     |
| `fips-updates` | The certified modules plus security patches, FIPS functionality unchanged | Strict identity with the certified binaries |

Details change between releases, so confirm current instructions in Canonical's documentation before relying on any specific command or version.

---

## 7. Pitfalls and good-to-know topics

| Pitfall                                 | Why                                                                                                                                                                                                                                                  |
| --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Statically linked or bundled crypto** | A binary with its own embedded OpenSSL or other crypto library **bypasses the system's validated module**, so it is not using validated crypto. This links to [Lesson 5.1](../../05-libraries-and-packaging/01-shared-vs-static-libraries/lesson.md) |
| **Containers**                          | A container shares the **host kernel**, so kernel FIPS mode comes from the host, but the **user-space crypto libraries come from the image**. A container image must also use validated libraries, and the host must be in FIPS mode                 |
| **Snaps and Flatpaks**                  | They bundle their own libraries, so they need to use the validated ones. Check how each publishes FIPS support                                                                                                                                       |
| **Legacy algorithms**                   | MD5, SHA-1 for signatures, 3DES and old TLS versions break                                                                                                                                                                                           |
| **Language runtimes**                   | Python, Java, Go and others may have their own crypto implementations. Some need a FIPS-aware build or configuration                                                                                                                                 |
| **Hash for non-security use**           | MD5 used purely as a checksum in an application can still fail in FIPS mode, depending on the library                                                                                                                                                |
| **"Compliant" claims**                  | Ask which module, which certificate number, which version and platform, and whether it runs in approved mode                                                                                                                                         |

Most of these pitfalls are one question in disguise: **which crypto code does this program actually run?**

```mermaid title="Which crypto does this program actually use?"
flowchart LR
  P1["App using the system's crypto library"] --> V["Validated module, approved mode"]
  P2["App with its own built-in crypto"] --> U["Unvalidated code"]
  P3["App in a container"] --> I["Crypto library from the image"]
  I --> Q{"Image uses validated libraries?"}
  Q -->|yes| V
  Q -->|no| U
```

The container path also needs the **host** booted in FIPS mode, because the kernel's crypto is the host's ([Lesson 8.1](../../08-virtualization-containers-cloud/01-containers-vs-vms/lesson.md)).

---

## 8. Ideas to relate FIPS to the rest of the course

- **Q6 (static vs shared libraries):** static linking can mean unvalidated crypto.
- **Q14 (containers vs VMs):** the shared host kernel and image libraries both matter.
- **Q10 (SSH):** in FIPS mode, SSH is limited to approved ciphers, key exchange and key types.
- **Q16 (packaging):** bundled dependencies make it harder to prove which crypto is in use.
- **Q18 (real-time):** FIPS and real-time kernels are separate features that some Ubuntu Pro users combine, which may need separate kernel variants. Check current documentation before claiming anything about combinations.

---

## 9. How to answer "Have you ever worked with FIPS-compliant software?"

Do not bluff. Pick the honest tier (see [how to answer experience questions](../../00-roadmap/02-how-to-answer.md), section 4). The interviewer knows this subject well, and a claim you cannot back up will show in the first follow-up.

**If you have used it:**

> "Yes. I [enabled FIPS mode on Ubuntu with Ubuntu Pro / worked on a system that had to be FedRAMP compliant / used a FIPS-validated library]. The practical effects were [for example, some tools failing because of MD5 or old TLS, or having to confirm which crypto library each application used]. [One real detail.]"

**If you have not used it but understand it:**

> "Not hands-on. I understand it conceptually: FIPS 140 is the US standard for cryptographic modules, and 'FIPS-compliant' really means using a module validated by NIST's CMVP, running in approved mode, which restricts a system to approved algorithms and runs self-tests. It's required for US government work and frameworks like FedRAMP. On Ubuntu it's delivered through Ubuntu Pro with certified modules, and the main practical issues are applications that use non-approved algorithms or bundle their own crypto. I'd be keen to try enabling it on a test machine."

**If you have worked with related security or compliance topics:**

> "Not FIPS specifically, but I've worked with [TLS configuration, SSH hardening, CIS benchmarks, disk encryption], so I'm familiar with the ideas of approved algorithms and hardening, and I understand how FIPS builds on them."

Only claim what is true for you. Fill each bracket with your own real detail, or drop that part of the sentence.

---

## 10. Tell it like this (the "know it" version)

**Step 1. What it is (20 seconds).**

> "FIPS 140 is a US government standard, from NIST, for cryptographic modules. Software is 'FIPS-compliant' in practice when it uses a cryptographic module validated through the CMVP, running in its approved mode, which means only approved algorithms and key sizes and mandatory self-tests."

**Step 2. Why it matters (15 seconds).**

> "It's required for US federal systems and for suppliers and cloud services under frameworks like FedRAMP, and it's often a baseline in regulated industries."

**Step 3. On Linux and Ubuntu (25 seconds).**

> "On Linux, FIPS mode is enabled with the `fips=1` kernel parameter and validated crypto libraries. On Ubuntu, Canonical provides the certified modules through Ubuntu Pro, enabled with `pro enable fips`, and has FIPS 140-3 compliance from 22.04 onwards. The practical issues are applications using non-approved algorithms like MD5 or old TLS, and software that bundles its own crypto, which bypasses the validated module."

**Step 4. Your experience, honestly (15 seconds).**

> Use one of the statements in section 9.

---

## 11. Self-test

<details>
<summary>1. What is FIPS 140?</summary>

A US NIST standard defining security requirements for cryptographic modules, now in versions 140-2 and 140-3.
</details>

<details>
<summary>2. What does "FIPS-compliant" really mean?</summary>

Using a cryptographic module that has been validated by the CMVP (with a certificate), running in approved mode. The validation applies to the module, not the whole application.
</details>

<details>
<summary>3. What is the CMVP?</summary>

The Cryptographic Module Validation Program, run by NIST and the Canadian Centre for Cyber Security, which validates modules and issues certificates.
</details>

<details>
<summary>4. What changes when a system is in FIPS mode?</summary>

Only approved algorithms and key sizes are allowed, modules run self-tests, an approved random generator is used, and non-approved algorithms such as MD5 for security or RC4 are refused. Some software may break.
</details>

<details>
<summary>5. How is FIPS provided on Ubuntu?</summary>

Through Ubuntu Pro, which offers certified cryptographic modules and enables FIPS mode with one command. Canonical describes FIPS 140-3 compliance from 22.04 LTS onwards.
</details>

<details>
<summary>6. Why can statically linked software be a FIPS problem?</summary>

It may embed its own unvalidated crypto code and bypass the system's validated module.
</details>

<details>
<summary>7. Why does the container case need care?</summary>

The kernel comes from the host, while user-space crypto libraries come from the image, so both must be validated and in approved mode.
</details>

<details>
<summary>8. Why is validated different from "uses AES"?</summary>

Using an approved algorithm is not enough. The implementation must be a validated module, run in approved mode.
</details>

<details>
<summary>9. A vendor says their product is "FIPS-compliant because it uses AES-256". What do you ask them?</summary>

Which cryptographic module performs the AES; whether that module has a CMVP certificate, and for which version and platform; and whether the product runs it in approved mode. Without those answers, "uses AES-256" says only that an approved algorithm appears somewhere.
</details>

<details>
<summary>10. After FIPS mode is enabled, a script that verifies downloads with MD5 checksums fails. What is happening, and what is the right fix?</summary>

MD5 is not an approved algorithm for integrity protection, so the crypto library refuses it in FIPS mode. The fix is to move the checks to an approved hash such as SHA-256 (and publish SHA-256 checksums), not to disable FIPS mode or bring in a tool with its own unvalidated crypto.
</details>

<details>
<summary>11. Why does Ubuntu Pro offer both <code>fips</code> and <code>fips-updates</code>?</summary>

Because certification freezes a module at the version that was tested. `fips` keeps exactly those certified binaries; `fips-updates` adds security patches made since, keeping the FIPS functionality unchanged. It is a trade-off between strict identity with the certificate and being patched against known vulnerabilities.
</details>

---

## 12. One-paragraph summary

FIPS 140 is a NIST standard for cryptographic modules. "FIPS-compliant" in practice means software that uses a module validated through the CMVP and runs it in approved mode, which restricts it to approved algorithms and enforces self-tests. US federal agencies, their suppliers, and frameworks like FedRAMP require it. On Ubuntu, Canonical provides certified modules and FIPS mode through Ubuntu Pro, with FIPS 140-3 from 22.04 onwards, and keeps the modules patched. Practical difficulties are legacy algorithms, statically linked or bundled crypto, and containers. Answer the experience question honestly.

**Next:** `interview-prep.md` and `cheatsheet.md`.
