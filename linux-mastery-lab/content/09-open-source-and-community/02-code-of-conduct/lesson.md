# Lesson 9.2: Why Open-Source Projects Have a Code of Conduct

> **Interview question (Q13):** "Why do many open-source projects have a code of conduct?"
> **Priority:** High. At Canonical this is not a side topic, because Ubuntu's community and its Code of Conduct are central. **Reading time:** about 25 minutes.
> **This is a reasoning question.** There is no single right answer to memorise. The interviewer is judging your understanding of how open-source communities work, and your attitude.

## What you will be able to do after this lesson

- Say what a code of conduct is and what it contains.
- Give four or five real reasons projects adopt one, in a clear order.
- Describe the Ubuntu Code of Conduct accurately, and name well-known examples.
- Discuss honestly the criticisms and what makes a code of conduct work.
- Answer in a way that shows maturity, not a recited slogan.

---

## 1. Start with a village with no rules and no mayor

Imagine a village built by volunteers from every country. Nobody is employed, nobody is paid, nobody has a boss. People can arrive and leave any day. They talk mostly by writing, and they must constantly criticise each other's work ("this code is wrong"). There is no personnel department.

Some people will find it welcoming and stay. Others will be hurt by one sharp remark, or by being ignored, or by something worse, and quietly leave without saying why. Nobody knows what is acceptable, so disputes grow. When something truly bad happens, nobody knows who should deal with it or how.

That village is an open-source project. Where the picture breaks: many projects do have leaders, and many contributors are paid by their employers. But even then, the people in one project usually work for **different** employers, or none, so no single manager or HR department covers them all.

> **Key idea** A code of conduct is a community's written agreement on how people treat each other, and what happens when they do not.

---

## 2. What it is

A **code of conduct** (CoC) is a document that sets out the behaviour a community expects from participants, the behaviour it will not accept, where it applies, how to report problems, and how they will be handled.

A typical code of conduct contains:

| Part                       | What it says                                                                                                      |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **Purpose or pledge**      | The kind of community we want                                                                                     |
| **Expected behaviour**     | For example: be considerate, respectful, collaborative; give and accept constructive feedback; assume good intent |
| **Unacceptable behaviour** | Harassment, personal attacks, discrimination, doxxing, sustained disruption                                       |
| **Scope**                  | Where it applies: the repository, mailing lists, chat, conferences, and when representing the project             |
| **Reporting**              | A contact or team, and a confidential way to report                                                               |
| **Enforcement**            | Who decides, what the consequences are (warning, temporary ban, permanent ban)                                    |

Two terms from the table: **doxxing** is publishing someone's private information (such as a home address) without their consent, and a **maintainer** is a person with the authority to review and accept changes to a project.

The last two rows are what turn a statement of values into something that works. Here is the shape of a typical reporting process. Details vary by project; this is the common pattern, not any one project's rules:

```mermaid title="A typical path from incident to decision"
flowchart LR
  I["Something happens"] --> R["Confidential report to the response team"]
  R --> C{"Anyone on the team involved?"}
  C -->|yes| X["They step aside"]
  C -->|no| H["Gather facts, hear both sides"]
  X --> H
  H --> D["Proportionate decision"]
  D --> O["No action, warning, or temporary or permanent ban"]
```

---

## 3. Why projects have one: the reasons

![The situation of open source, and what a code of conduct provides](diagrams/why-coc.png)

Read the picture top to bottom: the conditions of open source (top) create the need, the code of conduct (middle) answers it, and the benefits follow (bottom). The reasons below walk through the same chain.

### Reason 1: it sets shared expectations

People come from many countries and cultures. What counts as blunt-but-fine in one place is rude in another. A written code makes the standard explicit, so newcomers do not have to guess, and nobody can claim not to have known.

### Reason 2: it makes the community open and inclusive

Open-source projects depend on contributors. If some groups feel unwelcome, or expect to be harassed, they do not join, and the project loses talent and viewpoints. A code signals "you are welcome here" and gives people grounds for confidence. A broader contributor base makes better software.

### Reason 3: it gives a fair, consistent process for when things go wrong

Without a process, each incident is handled ad hoc by whoever is nearest, often a maintainer with no training and personal involvement. That is inconsistent, can be unfair either way, and exhausts people. A code names who handles reports, how, and what the consequences are.

### Reason 4: it protects maintainers

Maintainers are often volunteers who absorb abuse. A code gives them backing for saying "that is not acceptable here" and a way to remove a problem participant, without it being a personal fight. It also reduces **burnout** (exhaustion that makes people stop contributing), a serious risk to project sustainability.

### Reason 5: it protects the project's health and reputation

Toxic behaviour drives away contributors, and a reputation for it deters new ones, users and sponsors. Companies and foundations that fund or adopt a project often expect a code of conduct as a basic governance standard.

### Reason 6: there is no employer or HR to fall back on

In a company, workplace policies and HR deal with misconduct. In an open-source community there is no such structure. The code of conduct and its response team are the equivalent.

### Reason 7: it is common practice and a signal of maturity

Foundations (Apache, CNCF, Linux Foundation) and large communities (Python, Rust, Debian, GNOME, Kubernetes) have them, so it has become a norm for a well-run project. Hosting platforms encourage adding one.

### The compact version

> **Key idea** Open-source communities are public, global, mostly voluntary and full of disagreement, with no employer to impose rules. A code of conduct sets expectations, makes the community welcoming to a wider range of contributors, provides a fair process for handling problems, and protects both contributors and maintainers.

> **Common mistake** Answering "so that people are nice". It is true but empty, and it misses the structural reason: there is **no employer and no HR** in a volunteer community, so the community must write down its own standard and its own process. Lead with that, then give the benefits.

---

## 4. Examples to know

| Example                                                           | Notes                                                                                                                                                |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Ubuntu Code of Conduct (v2.0)**                                 | Canonical's community standard. Section 5 below                                                                                                      |
| **Contributor Covenant**                                          | The most widely adopted template, used by thousands of projects                                                                                      |
| **Linux kernel**                                                  | Adopted the Contributor Covenant in **September 2018**, replacing an earlier short "code of conflict". It was a significant moment for the community |
| **Debian, Python, Rust, GNOME, Apache Software Foundation, CNCF** | Each has a code of conduct, and often a dedicated team                                                                                               |

A **template** here means a ready-written code that a project can adopt and adapt, rather than drafting its own from nothing.

---

## 5. The Ubuntu Code of Conduct

Because the interview is at Canonical, know this. The Ubuntu Code of Conduct (version 2.0) says that Ubuntu is "about showing humanity to one another" (the word _ubuntu_ captures "the spirit of being human"), and that the community "gains strength from diversity". It governs behaviour "in public or in private whenever the project will be judged by our actions", and applies to anyone who represents the project officially or informally, claims affiliation, or participates directly.

The principles ("We strive to"):

| Principle                                         | Idea                                                                                                                |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| **Be considerate**                                | Our decisions affect users and colleagues, so we think about them                                                   |
| **Be respectful**                                 | Disagreement is no excuse for poor manners. Assume good intentions. Do not let frustration become a personal attack |
| **Take responsibility for our words and actions** | When we make mistakes we own them and make it right                                                                 |
| **Be collaborative**                              | Work together, work with upstream, work transparently                                                               |
| **Value decisiveness, clarity and consensus**     | Resolve disagreements constructively. If not, escalate to those designated to decide                                |
| **Ask for help when unsure**                      | Nobody is expected to be perfect                                                                                    |
| **Step down considerately**                       | When leaving, do so in a way that minimises disruption                                                              |

**Upstream** means the original project that a distribution packages. Ubuntu ships thousands of programs written by other projects (the kernel, GNOME, Python and so on); working "with upstream" means sending fixes back to them rather than keeping them only in Ubuntu.

It also describes **leadership and delegation**: responsibility flows from the project's leader to councils such as the **Community Council**, which arbitrates disputes.

A useful line for an interview: _the Ubuntu code frames conduct not only as "don't do bad things" but also as positive expectations, like collaboration and working with upstream, which fits a distribution built on many projects._

### Worked example: the same review, two ways

Code review is where most friction happens, because review **is** criticism. Compare two comments on the same patch:

| Version         | Comment                                                                                                                                                                     |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Breaks the code | "This is garbage. Did you even test it?"                                                                                                                                    |
| Fits the code   | "This fails the existing `test_empty_input` test, because the function returns early without closing the file. Could you close it on that path too, and add a test for it?" |

Step by step, what changed:

1. **The target moved** from the person ("did you even…") to the code ("this fails…").
2. **The claim became specific**: which test fails, and why.
3. **A way forward was offered**, so the contributor can fix it and stay.

The technical judgement is identical: the patch is not accepted yet. That is the point of "be respectful" in the Ubuntu code: **disagreement is expected; poor manners are not**.

> **Check yourself** A maintainer replies to a bug report: "Works for me. Closing." Nothing in it is insulting. Does it still fall short of the Ubuntu principles? (Think about "be considerate" and "be collaborative": a short reason, or a question asking for more detail, would keep the reporter involved.)

---

## 6. Criticisms and what makes a code work

A mature answer acknowledges that codes of conduct have been debated.

| Criticism                                          | Fair response                                                                                                                |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| "It can be vague and used selectively."            | A code must be **clear**, with an **enforcement process** that is consistent and transparent                                 |
| "It could chill free technical debate."            | Good codes protect **technical disagreement**, banning personal attacks, not criticism of code                               |
| "It is just words."                                | Only enforced codes matter, so a code needs a team with the will and authority to act                                        |
| "It can be weaponised."                            | A fair process, right of reply, and separation between the reporter, the person reported and the decision-makers reduce this |
| "It is bureaucratic overhead for a small project." | A short code and a named contact are cheap, and the cost of having none shows up the first time there is an incident         |

**What makes a code of conduct effective:**

1. Clear, short, written in plain language.
2. A defined **scope**.
3. A **confidential reporting route** to people who are not the subject.
4. **Consistent enforcement** with proportionate consequences.
5. Leaders who **model** the behaviour.

---

## 7. Common misconceptions

| What people say                                | What is true                                                                                      |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| "A code of conduct is about censorship."       | It is about conduct, not opinions or technical views.                                             |
| "It only matters to large projects."           | Small projects benefit as much, since a single incident can end a community.                      |
| "It means people cannot disagree."             | Technical disagreement is expected, and the Ubuntu code explicitly says disagreements are normal. |
| "Only needed when something bad has happened." | It is far easier to adopt before an incident.                                                     |
| "A code solves everything."                    | It sets the standard. It must be enforced, and leaders must model it.                             |
| "It is only for harassment."                   | It also sets positive expectations such as collaboration and responsibility.                      |

---

## 8. Tell it like this

**Step 1. The core reason (20 seconds).**

> "Open-source communities are public, global and mostly volunteer-run, with people from very different backgrounds working together and disagreeing in writing, and with no employer or HR department to set rules. A code of conduct is how the community states what behaviour it expects and what it won't tolerate."

**Step 2. The benefits (30 seconds).**

> "It does a few things. It sets shared expectations, so newcomers know what's normal. It makes the project welcoming to a wider range of contributors, which makes the software better. It gives a fair, consistent process for reporting and handling problems, instead of ad hoc reactions. And it protects maintainers, who are often volunteers, from abuse and burnout. Companies and foundations that adopt or fund a project also generally expect one."

**Step 3. Connect it to Ubuntu (15 seconds).**

> "Ubuntu's code of conduct is a good example, because it's positive as well as protective: being considerate, respectful and collaborative, taking responsibility, and working with upstream. It reflects the idea in the name, ubuntu, about being human to one another."

**Step 4. A balanced close (15 seconds).**

> "Of course, a code only works if it's clear and actually enforced, and a good one protects technical disagreement while ruling out personal attacks."

Total: about 80 seconds.

---

## 9. Self-test

<details>
<summary>1. What is a code of conduct?</summary>

A document setting expected and unacceptable behaviour in a community, its scope, how to report problems, and how they are handled.
</details>

<details>
<summary>2. Give four reasons open-source projects have one.</summary>

Any four of: shared expectations across cultures; a welcoming and diverse contributor base; a fair, consistent process for incidents; protecting maintainers and preventing burnout; no HR to fall back on; reputation and trust with sponsors.
</details>

<details>
<summary>3. Name two widely used examples.</summary>

The Contributor Covenant (adopted by the Linux kernel in 2018) and the Ubuntu Code of Conduct. Also Debian, Python, Rust, Apache.
</details>

<details>
<summary>4. Name four principles of the Ubuntu Code of Conduct.</summary>

Any four of: be considerate, be respectful, take responsibility for our words and actions, be collaborative, value decisiveness, clarity and consensus, ask for help when unsure, step down considerately.
</details>

<details>
<summary>5. What makes a code of conduct effective?</summary>

Clarity, defined scope, a confidential reporting route, consistent enforcement, and leaders who model it.
</details>

<details>
<summary>6. How do you answer the concern that it limits free speech?</summary>

It governs conduct, not opinions. Good codes protect technical disagreement and rule out personal attacks and harassment.
</details>

<details>
<summary>7. A reviewer writes: "This is garbage. Did you even test it?" Rewrite it so it keeps the technical point but fits "be respectful".</summary>

Aim the comment at the code, be specific, and offer a way forward, for example: "This fails the existing `test_empty_input` test because the file is not closed on the early return; could you fix that and add a test for it?" The patch is still not accepted, but the contributor knows why and is invited to continue.
</details>

<details>
<summary>8. A three-person project says, "We don't need a code of conduct; we all get along." What risk are they ignoring?</summary>

The first incident, often involving a newcomer, would arrive with no agreed standard, no reporting route and no process, so it would be handled personally and inconsistently. It is much easier to agree the rules while everyone is calm than in the middle of a dispute.
</details>

<details>
<summary>9. Why should the person who handles a report not be the person reported, or close to either side?</summary>

Fairness and trust. A decision by someone involved looks biased, whatever it is, and reporters will not come forward if the report may reach the person they are reporting. Separating the roles also makes it harder to use the code as a weapon.
</details>

---

## 10. One-paragraph summary

Open-source communities are public, global, mostly voluntary and full of disagreement, with no employer to impose rules. A code of conduct states the expected and unacceptable behaviour, where it applies, how to report problems and how they are handled. It sets shared expectations, welcomes a more diverse set of contributors, provides a fair and consistent process, protects maintainers from abuse and burnout, and builds trust with users and sponsors. Ubuntu's code of conduct emphasises being considerate, respectful and collaborative, and taking responsibility. It works only if it is clear and enforced.

**Next:** `interview-prep.md` and `cheatsheet.md`, then Lesson 10.1 (FIPS).
