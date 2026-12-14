# Case Study 6: The Regulated Customer

**Covers:** Q20 (FIPS), Q14/Q15 (containers vs VMs, cloud instances), Q12 (licenses), Q6 (static linking), Q16 (packaging). This case pulls several lessons together.
**Format:** a customer brief with requirements that touch five of your interview topics.

---

## The scenario

A software company wants to sell a data-analysis service to a **US federal agency**. The agency requires **FIPS-validated cryptography**. The company has a few decisions to make.

- The service is currently **a Go binary, statically linked, packaged as a Docker image** built `FROM scratch`.
- The company proposes to run it on **containers in a shared cluster**, alongside other customers' workloads, to save cost.
- The binary uses an **open-source library licensed under the GPL** for one feature, and an **Apache 2.0** library for another.
- The operations team wants to deploy on **Ubuntu in the cloud**.

You are asked what could go wrong, and how to proceed.

---

## Question 1. What does the customer actually mean by "FIPS-compliant", and what do you need to show?

<details>
<summary>Answer</summary>

FIPS 140 (NIST) validates **cryptographic modules**. "Compliant" in practice means the system uses a module **validated through the CMVP** (it has a certificate), **running in approved mode**: only approved algorithms and key sizes, with self-tests. The validation covers the **module**, not the whole application. So the company must show:

- **Which** cryptographic module is used, its **certificate number** and **version**, and that it covers the **platform** in use.
- That **all cryptography** in the service goes through validated modules, in **approved mode**.
- That the operating system is configured appropriately (kernel and libraries). On Ubuntu this is delivered through **Ubuntu Pro**, which provides certified modules and enables FIPS mode (FIPS 140-3 from 22.04 LTS onwards, per Canonical).

**Narration:** "FIPS compliance means using a validated cryptographic module in approved mode. We'd need to identify the exact module and certificate, and show that everything cryptographic goes through it."
</details>

---

## Question 2. Why is a statically linked `FROM scratch` Go binary a problem for FIPS?

<details>
<summary>Answer</summary>

A static binary **embeds its own cryptography** (here the Go standard library's crypto), which is **not** a validated module, and it **bypasses** the operating system's FIPS-validated libraries entirely. The host being in FIPS mode does not change what the binary's own code does. A `scratch` image also has no system crypto libraries to use. (Lesson 5.1: static linking means the library you ship is the library that runs, so you cannot rely on the platform's.)

Options:

- Use a **FIPS-validated crypto module** the language runtime can call (for example, a FIPS-capable build or toolchain that links to a validated module), and confirm it is validated for your platform.
- Dynamically link against the **system's validated OpenSSL** on a FIPS-enabled Ubuntu, and base the image on a FIPS-capable Ubuntu image rather than `scratch`.
- Whichever route, **verify and document** that the service enters FIPS mode and fails if it cannot.

**Narration:** "A static binary carries its own unvalidated crypto and ignores the system's validated module, so we'd either rebuild it against a validated module or link to the system's FIPS libraries, and prove which one is in use."
</details>

---

## Question 3. What about running in containers in a shared cluster?

<details>
<summary>Answer</summary>

Two separate issues.

**FIPS and containers.** A container shares the **host kernel**, so the **host must be in FIPS mode** (kernel parameter and validated kernel crypto), and the **image's user-space libraries** must also be validated. Both halves have to be right, and the evidence has to cover the combination.

**Isolation (Q14, Q15).** Containers share a kernel, so isolation between **different customers** is weaker than with VMs. For a regulated customer with sensitive data, a reasonable design is **dedicated VMs, or containers inside dedicated VMs**, perhaps on **dedicated tenancy**. Clouds give you **VMs**, and a federal customer will usually expect strong isolation and evidence for it. Multi-tenant clusters need extra hardening (user namespaces, seccomp, network policies) and may still be rejected by a strict customer.

Hosting in a FedRAMP-authorised cloud environment may also be a requirement.

**Narration:** "For FIPS, both the host kernel and the image's libraries need to be validated. And for isolation, I'd put this customer's workloads in dedicated VMs, with containers inside them, rather than sharing a kernel with other tenants."
</details>

---

## Question 4. What are the licensing issues with the GPL and Apache libraries?

<details>
<summary>Answer</summary>

- **Apache 2.0:** permissive. The company can include it in a **proprietary** product, keeping the license text, notices and NOTICE file. It has an explicit patent grant. No obligation to publish the company's source.
- **GPL:** copyleft. If the company **distributes** a work that incorporates or is derived from the GPL library (and a **statically linked Go binary shipped as an image** is a combined work that is being distributed), the **whole combined work** must be licensed under the GPL, with the **source offered** to recipients. **Running it as a hosted service** that is not distributed to the customer does not by itself trigger GPL distribution obligations (the AGPL would). If the agency receives the binary or image, that **is** distribution.
- Also check **compatibility**: GPLv2-only code and Apache 2.0 code in one combined work is generally problematic.

Options: replace the GPL library with a permissive alternative, isolate it as a **separate process** communicating over a defined interface (needs legal review), obtain a **commercial license** if one is offered (dual licensing), or accept the GPL for that component. **Take legal advice.**

**Narration:** "Apache is fine to embed. GPL is the concern, because shipping a binary that includes GPL code is distribution, which triggers the obligation to license the whole combined work under the GPL with source. I'd look at replacing it, isolating it, or a commercial license, with legal review."
</details>

---

## Question 5. What operating-system packaging would you recommend, and why?

<details>
<summary>Answer</summary>

- Use **Ubuntu LTS with Ubuntu Pro** for FIPS-validated modules, long security maintenance and compliance tooling (and pre-enabled FIPS images in the cloud).
- Package the service as a **`.deb`** or build it into a **FIPS-capable base image**, so that dependencies and crypto libraries are the distribution's validated ones, patched centrally. (Q16: with deb packages the **distribution** owns library security fixes, whereas bundled formats put that on the publisher.)
- If using **Snap or containers**, be sure the bundled libraries are validated and patched, and that the evidence still holds.
- Keep a **software bill of materials** (SBOM) so you can list every library, licence and crypto module, which helps both the FIPS and the licensing questions.

**Narration:** "I'd base it on Ubuntu LTS with Ubuntu Pro for the validated modules, package it so the system's libraries are used and patched centrally, and keep an SBOM to answer both the crypto and the license questions."
</details>

---

## Question 6. In 90 seconds, what do you tell the company?

<details>
<summary>Answer</summary>

> "Three issues. First, FIPS: it applies to the cryptographic module, so the statically linked Go binary with its own crypto doesn't qualify. We should rebuild against a validated module or use the system's FIPS libraries on Ubuntu with Ubuntu Pro, and document exactly which module and certificate we use. Second, isolation: containers share a kernel, so for a federal customer I'd run dedicated VMs with containers inside rather than a shared multi-tenant cluster, and make sure the host and image are both in FIPS mode. Third, licensing: Apache is fine, but the GPL library, in a binary we distribute, would require the whole work under the GPL with source, so replace it, isolate it, or get a commercial licence, with legal review. And I'd keep an SBOM throughout."

</details>

---

## What this case teaches about answering

- **Connect topics.** Real problems rarely belong to one lesson. Cryptography, linking, isolation and licensing meet here.
- **Be precise with compliance words.** "Validated module in approved mode", not "FIPS encrypted".
- **Propose options with trade-offs**, then recommend one.
