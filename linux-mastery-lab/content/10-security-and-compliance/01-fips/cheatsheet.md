# Cheat Sheet: FIPS (Q20)

## The answer in one line

**FIPS 140 (NIST) validates cryptographic modules. "FIPS-compliant" in practice = a CMVP-validated module, run in approved mode (approved algorithms, self-tests).**

![FIPS flow](diagrams/fips-flow.png)

## Terms

| Term               | Meaning                                                                                                     |
| ------------------ | ----------------------------------------------------------------------------------------------------------- |
| FIPS               | Federal Information Processing Standards (NIST, US)                                                         |
| FIPS 140-2 / 140-3 | Standards for crypto modules. 140-3 newer (ISO/IEC 19790). 140-2 sunsets **September 2026** (per Canonical) |
| CMVP               | Cryptographic Module Validation Program (NIST + Canadian CCCS) issues certificates                          |
| Module             | Crypto hardware, software or firmware (library, kernel crypto API)                                          |
| Validated          | A specific module version + platform has a certificate                                                      |
| Approved mode      | Only approved algorithms and key sizes, self-tests on                                                       |
| Self-test          | Known-answer test: fixed input must give the expected output                                                |
| Levels 1 to 4      | Increasing strength. Most software = Level 1                                                                |

## Validated vs compliant

- Certificate belongs to a **module version**, not the whole app.
- "Uses AES" is not enough. Needs a **validated module in approved mode**.
- FIPS is about crypto only. Not the same as Common Criteria. Does not make the whole system secure.

**Ask any "compliant" claim:** which module? which certificate? which version and platform? approved mode on?

## Who needs it

US federal agencies · contractors · **FedRAMP** · **CMMC** · **DISA STIG** · regulated industries.

## FIPS mode effects

| Effect                   | Detail                                                 |
| ------------------------ | ------------------------------------------------------ |
| Approved algorithms only | AES, SHA-2/3, RSA/ECDSA adequate sizes, HMAC           |
| Refused                  | MD5 (for security), RC4, DES, small keys, old TLS      |
| Self-tests at start      | Failure = module refuses to operate                    |
| Random numbers           | Approved deterministic generator                       |
| Switched on by           | Kernel parameter `fips=1` + validated modules + reboot |
| Side effect              | Some software breaks                                   |

## Check it

| Command                             | FIPS mode on              |
| ----------------------------------- | ------------------------- |
| `cat /proc/sys/crypto/fips_enabled` | `1` (`0` = off)           |
| `sysctl crypto.fips_enabled`        | `crypto.fips_enabled = 1` |
| `cat /proc/cmdline`                 | Contains `fips=1`         |
| `pro status` (Ubuntu)               | FIPS service enabled      |

## Ubuntu (per Canonical)

- Via **Ubuntu Pro**: certified modules, one command to enable FIPS for the whole system (`pro enable fips` / `fips-updates`), reboot.
- **FIPS 140-3 from 22.04 LTS onwards.** Existing 140-2 installs supported for their release lifetime.
- Certified modules are **frozen** at submission, so Canonical **patches them continuously**, keeping FIPS functionality unchanged (supported by FedRAMP v5).
- Available on-prem (incl. air-gapped), **pre-enabled cloud images**, Ubuntu Core.
- Confirm exact syntax in current docs.

| Stream         | Trade-off                                      |
| -------------- | ---------------------------------------------- |
| `fips`         | Exactly the certified binaries, no later fixes |
| `fips-updates` | Certified modules + security patches           |

## Pitfalls

Static or bundled crypto bypasses validated module (Q6) · containers: host kernel in FIPS mode **and** image libraries validated (Q14) · snaps/Flatpaks bundle libs · legacy algorithms (MD5, SHA-1 signatures, 3DES, old TLS) · language runtimes with own crypto · SSH limited to approved ciphers (Q10).

**Broken tool after enabling FIPS?** Find the algorithm → replace with an approved one (e.g. MD5 → SHA-256) → test the whole path. Do not turn FIPS off.

## Honest-answer tiers

Used it: what and one detail. Know it: validated module + approved mode + Ubuntu Pro. Related work: TLS, SSH hardening, CIS.

## Do not say

- "FIPS means encrypted."
- "FIPS makes it secure."
- Anything you have not done.
