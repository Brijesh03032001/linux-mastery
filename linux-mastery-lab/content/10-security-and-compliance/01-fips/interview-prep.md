# Interview Prep: FIPS (Q20)

## The question, word for word

> "Have you ever worked with FIPS-compliant software?"

**Type:** experience probe. Canonical sells FIPS through Ubuntu Pro, so the interviewer knows the subject. Answer **truthfully** and show you understand what "compliant" really means.

---

## Answer A: if you have used it (fill in only true details)

> "Yes. I [enabled FIPS mode on Ubuntu using Ubuntu Pro / worked on a system that had to meet FedRAMP requirements / used a FIPS-validated crypto library]. The practical effects I saw were [some tools failing because of MD5 or old TLS, or having to check which crypto library each application used]. [One real detail.]"

## Answer B: if you have not used it, but you understand it

> "Not hands-on, but I understand it. FIPS 140 is the US standard for cryptographic modules, and 'FIPS-compliant' really means using a module validated by NIST's CMVP, running in approved mode, which restricts the system to approved algorithms and runs self-tests. It's required for US government work and frameworks like FedRAMP. On Ubuntu it's delivered through Ubuntu Pro with certified modules, and the main practical issues are applications using non-approved algorithms or bundling their own crypto. I'd be keen to try enabling it on a test machine."

## Answer C: if you have worked on related topics

> "Not FIPS specifically, but I've worked with [TLS configuration, SSH hardening, CIS benchmarks, disk encryption]. So I understand approved algorithms, key sizes and hardening, and I know FIPS builds on those with validated modules."

Aim for **30 to 45 seconds**.

---

## The 30-second "know it" explanation

> "FIPS 140 is a NIST standard for cryptographic modules. Software is FIPS-compliant in practice when it uses a module validated through the CMVP, running in its approved mode: only approved algorithms and key sizes, with mandatory self-tests. It's required for US federal systems and suppliers, and by frameworks like FedRAMP. On Ubuntu, certified modules come through Ubuntu Pro."

---

## Follow-up questions and answers

**Q. What does FIPS stand for?**
Federal Information Processing Standards, published by the US National Institute of Standards and Technology (NIST).

**Q. What is the difference between FIPS 140-2 and 140-3?**
140-3 is the newer version, aligned with an international standard (ISO/IEC 19790). Canonical's page says 140-2 is being sunset in September 2026, and new systems must use valid 140-3 modules. Existing 140-2 deployments may continue under NIST's guidance.

**Q. What is the CMVP?**
The Cryptographic Module Validation Program, run by NIST and the Canadian Centre for Cyber Security. Accredited labs test modules, and the CMVP issues certificates.

**Q. What is the difference between "validated" and "compliant"?**
Validated means a specific module version has a CMVP certificate. "Compliant" is looser and usually means using a validated module in approved mode. The validation covers the module, not the whole application.

**Q. What happens in FIPS mode?**
Only approved algorithms and key sizes are allowed, modules run self-tests at start-up, an approved random generator is used, and non-approved algorithms such as MD5 for security, RC4 and DES are refused. Some software breaks.

**Q. How do you enable FIPS on Ubuntu?**
With Ubuntu Pro: attach the machine, then `pro enable fips` (or `fips-updates`), then reboot. That installs the certified kernel and crypto packages and sets `fips=1`. Confirm in current Canonical documentation, since details change by release.

**Q. How do you check that a system is in FIPS mode?**
`cat /proc/sys/crypto/fips_enabled` shows `1`. Tools like `openssl list -providers` and `pro status` give more information.

**Q. What is the difference between `fips` and `fips-updates` on Ubuntu Pro?**
`fips` is the strictly certified module set. `fips-updates` includes the certified modules plus security patches, which Canonical argues is more important than strict binary identity, because certified modules are frozen at submission and may carry known vulnerabilities.

**Q. What is the risk of statically linked software?**
It may carry its own unvalidated crypto and bypass the system's validated module. (Lesson 5.1.)

**Q. How do containers affect FIPS?**
The container uses the host's kernel, so the host must be in FIPS mode, but the user-space crypto libraries come from the image, so the image must also use validated libraries.

**Q. Why might an application fail in FIPS mode?**
It uses non-approved algorithms (MD5, old TLS, small keys), bundles its own crypto, or depends on a library that is not FIPS-aware.

**Q. Who needs FIPS?**
US federal agencies, their contractors and suppliers, FedRAMP cloud services, CMMC and DISA STIG environments, and many regulated industries as a baseline.

**Q. Does FIPS make a system secure?**
No. It ensures the cryptographic components are validated and used in approved ways. Overall security depends on configuration, patching, access control and more.

**Q. What is the difference between FIPS and Common Criteria?**
FIPS 140 validates cryptographic modules. Common Criteria evaluates the security of IT products against defined requirements. They are separate programmes.

**Q. What are the security levels in FIPS 140?**
Levels 1 to 4, from basic software requirements (Level 1) up to strong physical tamper protection (Level 4). Most software modules are Level 1.

---

## Traps to avoid

| Trap                                   | Say this instead                                               |
| -------------------------------------- | -------------------------------------------------------------- |
| "Yes, I've used it" when you have not  | Answer B or C. The interviewer is an expert                    |
| "FIPS means encrypted."                | "FIPS means validated cryptographic modules in approved mode." |
| "It makes the system secure."          | "It validates the crypto, and security is wider."              |
| "FIPS-compliant" with no module detail | "Compliant means a validated module in approved mode."         |
| Reciting certificate numbers           | Not needed. Explain the concept                                |

## If you blank out

> "FIPS is the US standard for validated cryptographic modules. FIPS mode restricts a system to approved algorithms, and on Ubuntu it comes through Ubuntu Pro."

## Delivery notes

- The distinction between _validated_ and _compliant_ is the sentence that shows depth.
- Keep claims about Ubuntu Pro commands careful: say "I'd confirm in the documentation" if unsure of exact syntax.
