# Interview Prep: Apache vs GPL (Q12)

## The question, word for word

> "Open-source licenses such as Apache and GPL differ in an important way. What is that difference?"

**Type:** "A vs B", with "an important way" meaning **one** key point. Give it in the first sentence. Add depth only after.

**What the interviewer is listening for:** "permissive vs copyleft", that GPL requires derivatives to stay GPL when distributed, and that you do not confuse "open source" with "free of conditions".

---

## The 30-second answer

> "Apache is permissive and the GPL is copyleft. With Apache, you can use, modify and redistribute the code, even inside proprietary closed-source products, as long as you keep the notices. With the GPL, if you distribute a work based on GPL code, you must release it under the GPL too, with the source. So permissive licences maximise adoption, while copyleft makes sure the freedoms pass on to everyone downstream."

---

## The narrated answer (about 75 seconds)

| Beat                  | Say                                                                                                                                                                                                                                                                                                                       | Delivery                                                 |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| **1. The difference** | "The key difference is permissive versus copyleft. Apache is permissive: you can use, modify and redistribute the code, including inside proprietary products, as long as you keep the notices. The GPL is copyleft: if you distribute a work based on GPL code, you must release it under the GPL too, with the source." | The first sentence is the answer. Say it plainly.        |
| **2. The trigger**    | "The copyleft obligation is triggered by distribution, so using or modifying GPL software privately in your own organisation doesn't require you to publish anything. The AGPL extends that to network use, which closes the SaaS loophole."                                                                              | Shows you know it is not "all your code becomes public". |
| **3. Other points**   | "Apache 2.0 also has an explicit patent grant with a retaliation clause, and there are compatibility issues: Apache code can go into GPLv3 projects, but GPL code can't go into an Apache project, and Apache 2.0 isn't considered compatible with GPLv2-only."                                                           | Optional depth. Skip if the interviewer is nodding.      |
| **4. Why it matters** | "Permissive licences maximise adoption, which is why projects like Kubernetes use Apache. Copyleft ensures improvements come back and protects against closed forks, which is why the Linux kernel is GPLv2. In practice companies choose based on whether they want to embed the code in proprietary products."          | Examples make it concrete.                               |

---

## Follow-up questions and answers

**Q. Can you sell GPL software?**
Yes. The GPL does not forbid charging. It requires that recipients get the source and the same freedoms, and they may redistribute it.

**Q. Do I have to publish my changes to GPL software?**
Only if you distribute the modified version to others. Using it privately inside your organisation does not require it. Under the AGPL, offering the modified software as a network service also triggers the obligation.

**Q. What is "copyleft"?**
A licensing approach that uses copyright to require that derivative works carry the same freedoms. The opposite of strictly "all rights reserved". Strong copyleft: GPL. Weak: LGPL, MPL.

**Q. What is the difference between GPLv2 and GPLv3?**
v3 adds explicit patent protections, addresses "tivoization" (hardware that blocks running modified software), improves international wording, and is compatible with Apache 2.0 (GPLv2-only is generally considered not to be). The Linux kernel remains GPLv2.

**Q. What is the LGPL?**
A weaker copyleft for libraries. Proprietary software can link to an LGPL library, but changes to the library must be shared and users must be able to replace the library, which is easier with dynamic linking.

**Q. What is the AGPL?**
The GPL with an added clause covering network use. If users interact with your modified version over a network, you must offer them the source.

**Q. What is a patent grant and why does Apache 2.0 include one?**
A contributor licenses the patents their contribution covers to every user. If a user sues claiming the software infringes their patent, they lose their licence. It protects users and the project from patent litigation.

**Q. Are Apache and GPL compatible?**
Apache 2.0 code may be included in a GPLv3 project. It is generally treated as incompatible with GPLv2-only because of the patent terms. GPL code cannot go into an Apache-licensed project without re-licensing.

**Q. Why does static versus dynamic linking matter?**
For copyleft, linking may create a combined work. LGPL is easier to satisfy with dynamic linking, since users can swap the library. (Lesson 5.1.)

**Q. What is dual licensing?**
Offering the same software under two licences, typically the GPL for the community and a paid commercial licence for companies that do not want copyleft obligations.

**Q. What is a CLA?**
A contributor licence agreement. A contributor grants the project owner rights to use the contribution, often allowing future relicensing. It is separate from the project's licence.

**Q. Is "source available" the same as open source?**
No. Source-available licences let you read the code but restrict use, for example commercial or competitive use. They do not meet the Open Source Definition.

**Q. What licence is Linux, and what about Ubuntu?**
The Linux kernel is GPLv2. Ubuntu is a collection of software under many licences (GPL, LGPL, MIT, BSD, Apache and others), and the source is available.

**Q. Which would you choose for a new project?**
It depends on the goal: wide adoption and corporate use favours Apache or MIT. Guaranteeing that improvements stay open favours GPL. Be ready to explain your reasoning, not to claim one is "better".

---

## Traps to avoid

| Trap                                        | Say this instead                                              |
| ------------------------------------------- | ------------------------------------------------------------- |
| "GPL means you cannot use it commercially." | "You can. Derivatives must stay GPL on distribution."         |
| "GPL forces you to publish everything."     | "Only distributed derivatives. Private use is free of that."  |
| "Apache means no conditions."               | "Keep notices, state changes, and the patent clause applies." |
| Calling one "better"                        | Explain the trade-off and the use case                        |
| Giving legal advice                         | "I'd want legal review for a real product."                   |

## If you blank out

> "Apache is permissive: you can use it in closed-source products. The GPL is copyleft: if you distribute a derivative, it must be GPL with source."

## Delivery notes

- Say "permissive" and "copyleft" in the first sentence. They are the vocabulary the interviewer is listening for.
- At an open-source company, show enthusiasm for the philosophy without sounding dogmatic.
