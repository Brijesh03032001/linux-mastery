# Lesson 9.1: Open-Source Licenses: Apache vs GPL

> **Interview question (Q12):** "Open-source licenses such as Apache and GPL differ in an important way. What is that difference?"
> **Priority:** High (a culture-fit and understanding question at an open-source company). **Reading time:** about 35 minutes.
> **Builds on:** Lesson 5.1 (static vs dynamic linking matters for licensing).
> **Disclaimer:** this lesson explains concepts for an interview. It is not legal advice.

## What you will be able to do after this lesson

- State the important difference in one sentence: **permissive vs copyleft**.
- Explain what copyleft requires, and when it is triggered.
- Name the other differences (patent grant, compatibility) and the main license families.
- Work through simple scenarios ("can I put this in my product?").
- Explain why a project or a company would choose one over the other.

---

## 1. Start with two ways of sharing a recipe

A chef publishes a recipe.

- **Option A (permissive):** "Use it however you like. Put it in your restaurant, change it, keep your changes secret, sell it. Just credit me." Nobody is asked to share anything back.
- **Option B (copyleft):** "Use it however you like. Change it, sell it. But if you give your version to anyone, **you must give them the recipe for your version on the same terms**. You may not lock it away."

Both are generous. Both allow commercial use. The difference is what happens **downstream**, to the people who receive a copy from you: whether the freedom you were given must be passed on to the next person.

That is the difference between **Apache (permissive)** and **GPL (copyleft)**.

Where the analogy breaks: a recipe is short and you can rewrite it from memory. Software licences attach to the actual code someone wrote, and the question of what counts as "your version" of a program (section 4) is much harder than for a recipe.

> **Key idea** Apache is permissive: you may build closed-source products from the code. The GPL is copyleft: if you distribute a work based on GPL code, you must pass on the same licence and the source.

---

## 2. What open source means

Start with **copyright**: the legal right an author automatically has to control who may copy, change and distribute their work. By default, nobody else may do any of those things.

A **licence** is the author's written permission to do some of them, under stated conditions. Open-source software is released under a **license** that grants everyone rights that copyright would otherwise reserve: to **use, study, modify and redistribute** the code. The Open Source Initiative (OSI) approves licenses that meet its definition, the _Open Source Definition_. Without a license, code is "all rights reserved" even if it is visible on the internet.

Licenses differ in the **conditions** they attach to those rights. Three more words you need:

- **Source code** is the human-readable program text. A **binary** is the compiled form a computer runs. Having the binary does not let you study or change the program; having the source does.
- **Proprietary** (or _closed-source_) software is distributed without its source, and with terms that forbid copying or changing it.
- **Distribution** means giving or selling a copy to someone else, outside your own organisation. (The GPLv3 calls this _conveying_.) Running the software yourself, even in a large company, is not distribution.

> **Try it** In the [playground](/playground), run `ls /usr/share/doc` and then `cat /usr/share/doc/bash/copyright`. On Debian and Ubuntu, every package records its copyright holders and licence in a file like this. The playground's copy is shortened; on a real Ubuntu machine the file names the licence of each part of the package, and `ls /usr/share/common-licenses` lists the full texts of common licences such as GPL-2, GPL-3 and Apache-2.0.

---

## 3. Permissive licenses (Apache 2.0, MIT, BSD)

A **permissive** license lets you do almost anything with the code, including using it in **proprietary, closed-source** products, provided you keep the copyright and license notices.

**Apache 2.0** specifically:

| Feature                            | Detail                                                                                                                                                                                                   |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Use and modify freely**          | Commercial and private use allowed                                                                                                                                                                       |
| **No obligation to share changes** | You may keep your modifications private, even when you distribute                                                                                                                                        |
| **Keep notices**                   | Include the license text, preserve copyright notices and the `NOTICE` file (if the project has one), and mark files you changed                                                                          |
| **Explicit patent grant**          | Each contributor grants users a licence to the patents their contribution covers. If you sue claiming the software infringes your patent, **your patent licence ends** (the "patent retaliation" clause) |
| **No trademark grant**             | You cannot use the project's name and logos                                                                                                                                                              |
| **No warranty**                    | Provided "as is"                                                                                                                                                                                         |

A **patent** is a legal monopoly on an invention, which can include a technique a program uses. Copyright permission alone does not stop a contributor from later suing users over a patent. Apache 2.0's explicit grant closes that gap.

MIT and BSD are even shorter. They give the same freedom without Apache's explicit patent wording.

**Examples:** Kubernetes, Apache HTTP Server, Android (most user space), Swift, TensorFlow, OpenStack (Apache 2.0), Apache Kafka.

---

## 4. Copyleft licenses (GPL, LGPL, AGPL)

A **copyleft** license grants the same freedoms, but requires that if you **distribute** a work based on the code, you distribute it under the **same license**, with the **source code**. The freedom is preserved for every downstream user.

The name is a pun on "copyright". It uses copyright law to keep software free instead of restricting it.

### GPL (GNU General Public License)

| Point                         | Detail                                                                                                                                                                                                                                                                                |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Strong copyleft**           | A work that incorporates or is derived from GPL code, **when distributed**, must be licensed under the GPL as a whole, with source available to recipients                                                                                                                            |
| **Triggered by distribution** | Using or modifying GPL software **privately**, inside your own organisation, does not require publishing anything. The obligation arises when you give or sell a copy to someone else                                                                                                 |
| **Source obligation**         | You must provide, or offer, the corresponding source code                                                                                                                                                                                                                             |
| **No extra restrictions**     | You cannot add terms that reduce the freedoms the GPL grants                                                                                                                                                                                                                          |
| **Versions**                  | **GPLv2** (1991), used by the **Linux kernel**. **GPLv3** (2007) adds patent protection and addresses **"tivoization"**, where hardware blocks users from running modified versions                                                                                                   |
| **Derivative work**           | The boundary is debated, especially for **linking**. The FSF's position is that a program linked with a GPL library forms a combined work. This is why static versus dynamic linking matters ([Lesson 5.1](../../05-libraries-and-packaging/01-shared-vs-static-libraries/lesson.md)) |

A **derivative work** is a new work based on an existing one: a modified version, or a program that includes the original's code. The **FSF** (Free Software Foundation) wrote the GPL. _Tivoization_ is named after TiVo video recorders, which ran GPL software but refused to run modified versions of it.

**Examples:** the **Linux kernel** (GPLv2), GCC, Git, GNU coreutils, Bash, WordPress.

> **Common mistake** Saying "if you use GPL software, your code must be GPL". **Using** a GPL program (running Bash, compiling with GCC, editing in a GPL editor) puts no licence on your own work. The obligation applies to work **based on** the GPL code, and only when you **distribute** it.

### LGPL (Lesser GPL): weak copyleft

Designed for **libraries**. A proprietary program may **link** to an LGPL library without becoming LGPL itself, as long as users can **replace** the library with a modified version (which is easier with dynamic linking). **Modifications to the library itself** must be shared. **Examples:** glibc, GTK, Qt (under LGPL).

### AGPL (Affero GPL): network copyleft

Closes the "SaaS loophole". **SaaS** (software as a service) means running software on your own servers and letting customers use it over the internet, so they never receive a copy. Under the GPL, a company can run modified code on its servers and never "distribute" it, so never share. Under the **AGPL**, if you run a **modified** version that users interact with **over a network**, you must offer those users its source. **Examples:** MongoDB (formerly), Nextcloud, Grafana (more recent versions).

### MPL (Mozilla Public License): file-level copyleft

Changes to MPL-licensed **files** must be shared. Other files in the same product can be proprietary.

![The license spectrum from permissive to network copyleft](diagrams/spectrum.png)

Read the picture left to right: each step to the right asks more of you when you pass the software on.

---

## 5. When is an obligation triggered?

Almost every licence question comes down to two questions, asked in order: **do you distribute it (or, for the AGPL, serve a modified version over a network)?** and **which licence is it under?**

```mermaid title="When does a licence ask something of you? (a teaching simplification)"
flowchart TD
  Q1{"Do you give a copy to anyone outside your organisation?"} -->|no| Q2{"AGPL code, modified, and used by others over a network?"}
  Q2 -->|no| N["No duty to publish anything"]
  Q2 -->|yes| A["Offer those users the source of your version"]
  Q1 -->|yes| Q3{"Which licence?"}
  Q3 -->|"Apache, MIT, BSD"| P["Keep the notices; source optional"]
  Q3 -->|"LGPL"| L["Share library changes; let users replace the library"]
  Q3 -->|"GPL"| G["Whole derivative under the GPL, with source"]
```

The chart leaves out real-world details (what exactly counts as a derivative, licence versions, exceptions). It shows the shape of the reasoning, not a ruling on any particular product.

---

## 6. The important difference, side by side

|                                     | **Apache 2.0** (permissive)                                | **GPL** (strong copyleft)                                               |
| ----------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------- |
| Use commercially                    | Yes                                                        | Yes                                                                     |
| Modify                              | Yes                                                        | Yes                                                                     |
| Distribute                          | Yes                                                        | Yes, **under the GPL**                                                  |
| Keep your modifications closed      | **Yes**                                                    | **No** (if distributed, derivatives must be GPL with source)            |
| Use inside a proprietary product    | **Yes**                                                    | Only if the whole combined work is GPL (or via an LGPL-style exception) |
| Must provide source on distribution | No                                                         | **Yes**                                                                 |
| Patent grant                        | **Explicit**, with retaliation                             | GPLv3: explicit. GPLv2: no explicit grant                               |
| Must keep notices                   | Yes                                                        | Yes                                                                     |
| Philosophy                          | Maximise **adoption** and freedom for the user of the code | Protect the **freedom of every downstream user**, keep derivatives open |
| Risk to a company embedding it      | Low                                                        | Higher: needs careful legal review                                      |
| Risk to the original authors        | Others can build closed products on it                     | Closed forks are not possible if distributed                            |

**The one-sentence answer:** _Apache is permissive: you can take the code and make closed-source products from it. The GPL is copyleft: if you distribute a derivative, you must release it under the GPL too, with the source._

---

## 7. Compatibility

Two licences are **compatible** when code under both can be combined into one program and distributed without breaking either licence's conditions. Mixing code under different licenses needs care.

- **Apache 2.0 code can be used in GPLv3 projects.** The combined work is then effectively under GPLv3.
- **Apache 2.0 is generally considered incompatible with GPLv2-only**, because of its patent clauses. This is a reason some projects prefer GPLv3, or "GPLv2 or later".
- **GPL code cannot be put into an Apache-licensed project** without re-licensing, since that would drop GPL's obligations.
- **MIT and BSD** are compatible with nearly everything.

Why the one-way street? Apache 2.0 allows its code to be part of a larger work under other terms, as long as its own conditions are kept, and GPLv3 can accept those conditions. In the other direction, shipping GPL code inside an Apache-licensed project would let downstream users take it closed, which is exactly what the GPL forbids.

---

## 8. Why would a project choose one or the other?

| Reasons to choose **permissive**               | Reasons to choose **copyleft**                                                                |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Maximise adoption by companies                 | Guarantee improvements flow back to the community                                             |
| Simplicity for downstream users                | Prevent proprietary forks that take without giving                                            |
| A foundation-governed ecosystem (Apache, CNCF) | A mission to protect user freedom (the FSF view)                                              |
| Standards and reference implementations        | Protect a project from being absorbed by a larger competitor                                  |
| Companies' legal teams are comfortable         | Often paired with **dual licensing** (GPL plus a paid commercial licence) as a business model |

A **fork** is a separate copy of a project that someone develops independently.

**Dual licensing example:** MySQL was offered under the GPL **and** a commercial licence for companies that did not want the GPL's obligations.

**Open-core and licence changes** are an active topic: some companies have moved projects from permissive licences to restrictive "source-available" licences, which are not open source by the OSI definition. A balanced view is that licence choice is a business and community decision with real trade-offs.

---

## 9. Scenarios

For each one, ask the two questions from section 5: is there distribution (or AGPL network use)? Which licence?

**Scenario 1.** A company wants to embed an **Apache 2.0** library in its proprietary product and ship it.

1. Distribution? Yes, the product ships.
2. Licence? Permissive.
3. **Allowed.** Keep the notices and the NOTICE file. No need to publish product source.

**Scenario 2.** The same company wants to include **GPL** code in a product it **ships to customers**.

1. Distribution? Yes.
2. Licence? Strong copyleft.
3. The combined work would need to be GPL, with source for the recipients. Unless the company is willing to do that, it cannot use the code that way.

**Scenario 3.** The company uses **GPL** software only **internally**, even modified.

1. Distribution? No.
2. **No obligation** to publish, since nothing is distributed. (With **AGPL**, offering a modified version as a network service would trigger the obligation.)

**Scenario 4.** A proprietary program **dynamically links** an **LGPL** library.

1. Distribution? Yes, the program ships with the library.
2. Licence? Weak copyleft.
3. **Allowed**, provided users can replace the library, and any changes to the library are shared. Statically linking is harder to reconcile, because the library is then built into the program's own file.

**Scenario 5.** A developer contributes a patch to a GPL project. The patch is under the GPL too. The developer keeps copyright, unless a **contributor licence agreement (CLA)** says otherwise.

---

## 10. Context for Ubuntu and Canonical

- The **Linux kernel** is GPLv2. Ubuntu, like other distributions, ships a mix of GPL, LGPL, MIT, BSD and Apache-licensed software, and the source code for packages is available.
- Some Canonical-led projects require a **contributor licence agreement**. A CLA is not a licence of its own. It is a contributor's agreement about the rights they grant the project owner.
- An important idea to show: **open-source licensing is why a distribution like Ubuntu can legally exist**, and why contributors can trust that their work stays open.

---

## 11. Common misconceptions

| What people say                                 | What is true                                                                                          |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| "GPL software cannot be sold."                  | It can be sold. What you cannot do is stop recipients having the source and freedoms.                 |
| "GPL means you must publish all your code."     | Only when you **distribute** a derivative work. Private use needs no publication.                     |
| "Apache means no rules."                        | You must keep notices, state changes, and the patent clause applies.                                  |
| "Open source means public domain."              | Licensed under conditions, with copyright retained.                                                   |
| "Open source means no commercial use."          | Open-source licences permit commercial use.                                                           |
| "Using GPL software makes my own software GPL." | Using it as a tool does not. Incorporating or deriving from its code, and distributing, does.         |
| "Copyleft is 'viral'."                          | A common word, but contested. Copyleft is a condition applying to derivatives, not to unrelated code. |

---

## 12. Tell it like this

**Step 1. The difference in one sentence (15 seconds).**

> "The key difference is permissive versus copyleft. Apache is permissive: you can use, modify and redistribute the code, including inside proprietary products, as long as you keep the notices. The GPL is copyleft: if you distribute a work based on GPL code, you must release it under the GPL too, with the source."

**Step 2. Clarify the trigger (20 seconds).**

> "The copyleft obligation is triggered by distribution, so using or modifying GPL software privately in your own organisation doesn't require you to publish anything. The AGPL extends that to network use, which closes the SaaS loophole."

**Step 3. Other differences (20 seconds).**

> "Apache 2.0 also has an explicit patent grant with a retaliation clause, and there are compatibility issues: Apache code can go into GPLv3 projects, but GPL code can't go into an Apache project, and Apache 2.0 isn't considered compatible with GPLv2-only."

**Step 4. Why it matters (20 seconds).**

> "Permissive licences maximise adoption, which is why projects like Kubernetes use Apache. Copyleft ensures improvements come back and protects against closed forks, which is why the Linux kernel is GPLv2. In practice, companies choose based on whether they want to embed the code in proprietary products, so the choice is a trade-off between adoption and keeping derivatives open."

Total: about 75 seconds.

---

## 13. Self-test

<details>
<summary>1. The important difference between Apache and GPL?</summary>

Apache is permissive: derivatives may be proprietary. GPL is copyleft: distributed derivatives must also be GPL with source.
</details>

<details>
<summary>2. What triggers the GPL's obligations?</summary>

Distribution of a work based on GPL code. Private use does not trigger it. Under the AGPL, letting users interact with a modified version over a network also triggers it.
</details>

<details>
<summary>3. Can you sell GPL software?</summary>

Yes, but recipients must receive the source and the same freedoms.
</details>

<details>
<summary>4. What extra feature does Apache 2.0 have?</summary>

An explicit patent grant, with termination if you sue over patents covered by the software. It also requires keeping the NOTICE and stating changes.
</details>

<details>
<summary>5. What is the LGPL for?</summary>

Libraries. Proprietary programs may link to an LGPL library, but modifications to the library must be shared and users must be able to replace it.
</details>

<details>
<summary>6. What does the AGPL change?</summary>

If you run a modified version that users interact with over a network, you must offer those users the source, closing the SaaS loophole.
</details>

<details>
<summary>7. Can Apache 2.0 code be used in a GPLv3 project? The reverse?</summary>

Yes. The reverse, putting GPL code into an Apache project, is not allowed without re-licensing.
</details>

<details>
<summary>8. Which is the Linux kernel's licence?</summary>

GPLv2.
</details>

<details>
<summary>9. A start-up modifies a GPL program and runs it only on its own servers as a web service. Customers use it through a browser. Must the start-up publish its changes? What if the program were AGPL?</summary>

Under the GPL, no: nothing is distributed, because customers never receive a copy. Under the AGPL, yes: users interacting with the modified version over a network must be offered its source.
</details>

<details>
<summary>10. You ship a closed-source product to customers and need a parsing library. One option is MIT-licensed, the other GPL. Which fits your product, and why?</summary>

The MIT library: you only have to keep its notice. Shipping the GPL library inside your product would make the distributed combination a derivative work that must be GPL with source, which conflicts with keeping the product closed.
</details>

<details>
<summary>11. Why can Apache 2.0 code go into a GPLv3 project, but GPL code cannot go into an Apache 2.0 project?</summary>

Apache 2.0 permits its code to become part of a larger work under other terms, as long as its own conditions are kept, and GPLv3 can accept those conditions. Going the other way would let downstream users of the Apache project take the GPL code closed, removing the source and same-licence requirements the GPL insists on.
</details>

---

## 14. One-paragraph summary

The important difference is permissive versus copyleft. Apache 2.0 lets anyone use, modify and redistribute the code, including in closed-source products, as long as notices are kept, and it adds an explicit patent grant. The GPL requires that when you distribute a work based on GPL code you release it under the GPL with source, so the freedoms pass to every downstream user. The obligation is triggered by distribution (and by network use under the AGPL). LGPL and MPL are weaker forms of copyleft. Permissive licences favour adoption. Copyleft favours keeping derivatives open.

**Next:** `interview-prep.md` and `cheatsheet.md`, then Lesson 9.2 (code of conduct).
