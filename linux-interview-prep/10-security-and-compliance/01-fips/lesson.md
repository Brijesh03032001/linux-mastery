# Lesson 10.1: FIPS-Compliant Software

> **Interview question (Q20):** "Have you ever worked with FIPS-compliant software?"
> **Priority:** High (an "experience" question, and a Canonical product area through Ubuntu Pro). **Reading time:** about 25 minutes.
> **Builds on:** Lesson 5.1 (libraries, static linking), Lesson 8.1 (containers share the host kernel).
> **Important:** this asks about *your* experience. Section 9 gives honest answers for each level.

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

---

## 2. What FIPS is

> **FIPS** (Federal Information Processing Standards) are US government standards published by **NIST**. **FIPS 140** (versions **140-2** and **140-3**) specifies security requirements for **cryptographic modules**.

Key terms:

| Term | Meaning |
|---|---|
| **Cryptographic module** | The hardware, software or firmware that implements cryptographic functions: for example a crypto library, or the kernel's crypto API |
| **CMVP** | The **Cryptographic Module Validation Program**, run jointly by NIST and the Canadian Centre for Cyber Security. It validates modules and issues **certificate numbers** |
| **Validated** | A specific module, at a specific version on specific platforms, was tested by an accredited lab and accepted by the CMVP |
| **Approved algorithms** | A list of permitted algorithms and key sizes, such as AES, SHA-2 and SHA-3, RSA and ECDSA with adequate sizes, HMAC and approved random number generators |
| **FIPS (approved) mode** | The module operates only with approved algorithms and performs required self-tests |
| **Security levels 1 to 4** | Increasing strength of requirements, from software-only (Level 1) up to tamper-resistant hardware (Level 4) |

**FIPS 140-2 versus 140-3.** 140-3 is the newer version, aligned with an international standard (ISO/IEC 19790). Per Canonical's page, **FIPS 140-2 certificates are being sunset in September 2026**. New systems must use valid 140-3 modules, while existing installations that used 140-2 can continue under NIST guidance.

---

## 3. What "FIPS-compliant" really means

The phrase is loosely used, so be precise. It is a favourite point for interviewers.

| Phrase | Meaning |
|---|---|
| **FIPS-validated** (or "certified") | The **cryptographic module** has a CMVP certificate. This is the real thing |
| **Using FIPS-validated crypto** | An application or system relies on a validated module, **in approved mode** |
| **FIPS-compliant** | Usually means the above. Strictly, **only the module is validated**, not the whole application or OS |
| **"FIPS-capable" or "FIPS-inspired"** | Uses approved algorithms but has **no validation**. Not accepted where validation is required |

**Important consequences:**
- **The certificate belongs to a module version and a platform.** Update the library and the certificate may no longer cover the new binary. (See Canonical's approach, section 6.)
- **An application is not "FIPS certified" just by calling AES.** It must use a validated module in approved mode.
- FIPS is about **cryptography**. It does not make the whole system secure, and it is separate from other standards like **Common Criteria**.

---

## 4. Who needs it, and why

| Who | Why |
|---|---|
| **US federal agencies** | Required for protecting sensitive but unclassified data |
| **Contractors and suppliers to the US government** | Contracts demand it |
| **FedRAMP** (cloud services sold to the US government), **CMMC** (defence contractors), **DISA STIG** | Compliance frameworks that depend on FIPS-validated cryptography |
| **Regulated industries** (finance, healthcare, critical infrastructure) and **other countries** | Often adopt it as a procurement baseline |

Canonical's own description lists it as a prerequisite for wider compliance such as CMMC 2.0, FedRAMP and DISA STIG.

---

## 5. What changes when a system runs in FIPS mode

![From the standard to a running system](diagrams/fips-flow.png)

When an operating system is put in FIPS mode:

1. **Only approved algorithms and key sizes** are available to cryptographic libraries. Weak or non-approved ones are **refused or hidden**: for example MD5 for security purposes, RC4, DES, small RSA keys, old TLS versions or SSH algorithms outside the approved set.
2. The module runs **self-tests** at start-up (known-answer tests). If a test fails, the module refuses to operate.
3. The **kernel crypto API** and user-space libraries (OpenSSL's FIPS provider, GnuTLS, libgcrypt, OpenSSH's crypto, and so on) use their **validated** builds.
4. The **random number generator** is an approved deterministic generator.
5. On Linux it is switched on with a kernel boot parameter, `fips=1`, and the validated modules must be installed. A **reboot** is required.

**Consequences for users and administrators:**
- **Some software breaks.** Anything depending on non-approved algorithms, such as old scripts using MD5 checksums for security, legacy VPNs, old SSH clients, or old TLS, may fail.
- **Passwords and keys:** key sizes and hash choices are constrained. Existing weak keys may be rejected.
- **Slight performance and compatibility costs**, and extra testing.
- **Mixed estates need care:** every system in the path (client, server, proxy) must agree on approved algorithms.

---

## 6. FIPS on Ubuntu

Based on Canonical's own description of its FIPS offering:

- FIPS is delivered through **Ubuntu Pro**, Canonical's subscription. It provides **certified cryptographic modules** that enable FIPS mode for the **whole system**, with a **one-command** enablement (the Pro client: `pro enable fips`, for the certified stream, or `fips-updates`).
- Canonical states that **from Ubuntu 22.04 LTS onwards, it has enabled compliance with FIPS 140-3**, and will maintain active 140-3 certificates for the lifetime of each release as long as the standard doesn't change.
- **Security versus strict certification.** NIST-validated modules are **frozen at the moment they were submitted**, and may therefore contain unpatched vulnerabilities. Canonical says it **continuously patches the FIPS modules** along with the rest of the distribution, because "security is more important than strict compliance", while ensuring the **FIPS functionality is unchanged**. It states this approach is supported by FedRAMP v5. (This is why there is a strictly-certified stream and an "updates" stream.)
- **Where:** on-premises (including air-gapped), in public clouds with **pre-enabled FIPS Ubuntu Pro images**, and at the edge with Ubuntu Core.
- Related tools in the Pro subscription include automated patching with Landscape, and hardening and audit tools (for example for DISA STIG and CIS profiles).

Details change between releases, so confirm current instructions in Canonical's documentation before relying on any specific command or version.

---

## 7. Pitfalls and good-to-know topics

| Pitfall | Why |
|---|---|
| **Statically linked or bundled crypto** | A binary with its own embedded OpenSSL or other crypto library **bypasses the system's validated module**, so it is not using validated crypto. This links to Lesson 5.1 |
| **Containers** | A container shares the **host kernel**, so kernel FIPS mode comes from the host, but the **user-space crypto libraries come from the image**. A container image must also use validated libraries, and the host must be in FIPS mode |
| **Snaps and Flatpaks** | They bundle their own libraries, so they need to use the validated ones. Check how each publishes FIPS support |
| **Legacy algorithms** | MD5, SHA-1 for signatures, 3DES and old TLS versions break |
| **Language runtimes** | Python, Java, Go and others may have their own crypto implementations. Some need a FIPS-aware build or configuration |
| **Hash for non-security use** | MD5 used purely as a checksum in an application can still fail in FIPS mode, depending on the library |
| **"Compliant" claims** | Ask which module, which certificate number, which version and platform, and whether it runs in approved mode |

---

## 8. Ideas to relate FIPS to the rest of the course

- **Q6 (static vs shared libraries):** static linking can mean unvalidated crypto.
- **Q14 (containers vs VMs):** the shared host kernel and image libraries both matter.
- **Q10 (SSH):** in FIPS mode, SSH is limited to approved ciphers, key exchange and key types.
- **Q16 (packaging):** bundled dependencies make it harder to prove which crypto is in use.
- **Q18 (real-time):** FIPS and real-time kernels are separate features that some Ubuntu Pro users combine, which may need separate kernel variants. Check current documentation before claiming anything about combinations.

---

## 9. How to answer "Have you ever worked with FIPS-compliant software?"

Do not bluff. Pick the honest tier (see `00-roadmap/02-how-to-answer.md`, section 4).

**If you have used it:**
> "Yes. I [enabled FIPS mode on Ubuntu with Ubuntu Pro / worked on a system that had to be FedRAMP compliant / used a FIPS-validated library]. The practical effects were [for example, some tools failing because of MD5 or old TLS, or having to confirm which crypto library each application used]. [One real detail.]"

**If you have not used it but understand it:**
> "Not hands-on. I understand it conceptually: FIPS 140 is the US standard for cryptographic modules, and 'FIPS-compliant' really means using a module validated by NIST's CMVP, running in approved mode, which restricts a system to approved algorithms and runs self-tests. It's required for US government work and frameworks like FedRAMP. On Ubuntu it's delivered through Ubuntu Pro with certified modules, and the main practical issues are applications that use non-approved algorithms or bundle their own crypto. I'd be keen to try enabling it on a test machine."

**If you have worked with related security or compliance topics:**
> "Not FIPS specifically, but I've worked with [TLS configuration, SSH hardening, CIS benchmarks, disk encryption], so I'm familiar with the ideas of approved algorithms and hardening, and I understand how FIPS builds on them."

Only claim what is true for you.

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

---

## 12. One-paragraph summary

FIPS 140 is a NIST standard for cryptographic modules. "FIPS-compliant" in practice means software that uses a module validated through the CMVP and runs it in approved mode, which restricts it to approved algorithms and enforces self-tests. US federal agencies, their suppliers, and frameworks like FedRAMP require it. On Ubuntu, Canonical provides certified modules and FIPS mode through Ubuntu Pro, with FIPS 140-3 from 22.04 onwards, and keeps the modules patched. Practical difficulties are legacy algorithms, statically linked or bundled crypto, and containers. Answer the experience question honestly.

**Next:** `interview-prep.md` and `cheatsheet.md`.
