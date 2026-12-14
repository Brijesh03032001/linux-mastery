// Which obligations an open-source licence triggers for a given use. Educational, not legal
// advice: the rules restate Lesson 9.1 (Apache vs GPL) and nothing more precise than it says.
//  - Permissive (MIT/BSD, Apache 2.0): keep the notices; Apache also keeps the NOTICE file and
//    says which files you changed. Your changes and your own code may stay closed.
//  - Copyleft obligations are triggered by distribution, not by private use.
//  - GPL: a distributed work that incorporates or derives from GPL code must be GPL as a whole,
//    with source. For linking, this follows the FSF's position, which the lesson notes is debated.
//  - LGPL: proprietary code may link to the library if users can replace it; changes to the
//    library itself must be shared. Dynamic linking makes that easy; static linking is harder.
//  - AGPL: also triggered when users interact with your modified version over a network.

export type LicenceId = 'mit' | 'apache' | 'lgpl' | 'gpl2' | 'gpl3' | 'agpl'
export type Family = 'permissive' | 'weak' | 'strong' | 'network'
export type Use = 'separate' | 'dynamic' | 'static'

export interface Licence {
  id: LicenceId
  name: string
  family: Family
  examples: string
  patent: 'explicit' | 'yes' | 'implicit' | 'none' | 'not-covered'
  patentNote: string
}

export const FAMILIES: { id: Family; title: string; rule: string }[] = [
  {
    id: 'permissive',
    title: 'Permissive',
    rule: 'Do almost anything. Keep the notice. You may keep your changes closed.',
  },
  {
    id: 'weak',
    title: 'Weak copyleft',
    rule: 'Changes to the library itself must be shared. Your own code that links to it can stay closed.',
  },
  {
    id: 'strong',
    title: 'Strong copyleft',
    rule: 'If you distribute a derivative work, it must be under the same GPL, with source.',
  },
  {
    id: 'network',
    title: 'Network copyleft',
    rule: 'Also triggered when users merely use it over a network (SaaS).',
  },
]

export const LICENCES: Licence[] = [
  {
    id: 'mit',
    name: 'MIT / BSD',
    family: 'permissive',
    examples: '',
    patent: 'none',
    patentNote: 'The same freedom as Apache 2.0, without its explicit patent wording.',
  },
  {
    id: 'apache',
    name: 'Apache 2.0',
    family: 'permissive',
    examples: 'Kubernetes, Apache HTTP Server, Apache Kafka, OpenStack',
    patent: 'explicit',
    patentNote:
      'Explicit patent grant: each contributor licenses the patents their contribution covers. If you sue claiming the software infringes your patent, your patent licence ends (the retaliation clause).',
  },
  {
    id: 'lgpl',
    name: 'LGPL',
    family: 'weak',
    examples: 'glibc, GTK',
    patent: 'not-covered',
    patentNote: 'Lesson 9.1 does not compare its patent terms. Read the licence text.',
  },
  {
    id: 'gpl2',
    name: 'GPLv2',
    family: 'strong',
    examples: 'Linux kernel, Git',
    patent: 'implicit',
    patentNote: 'No explicit patent grant. Lesson 9.1 describes GPLv2’s patent position as implicit.',
  },
  {
    id: 'gpl3',
    name: 'GPLv3',
    family: 'strong',
    examples: 'GCC, Bash, GNU coreutils',
    patent: 'yes',
    patentNote:
      'GPLv3 adds explicit patent protection. It also addresses tivoization and is compatible with Apache 2.0.',
  },
  {
    id: 'agpl',
    name: 'AGPL',
    family: 'network',
    examples: 'Nextcloud, Grafana (recent versions)',
    patent: 'not-covered',
    patentNote: 'Lesson 9.1 does not compare its patent terms. Read the licence text.',
  },
]
export const licenceById = new Map(LICENCES.map((l) => [l.id, l]))

export interface Scenario {
  /** You give or sell copies to someone else (including inside a product you ship) */
  distribute: boolean
  /** You change the licensed code itself */
  modify: boolean
  /** How your own code uses it */
  use: Use
  /** You run it as a service that other people use over a network */
  network: boolean
  /** You need an explicit patent grant */
  wantPatent: boolean
  /** You want derivatives to stay open (choosing a licence for your own project) */
  wantOpen: boolean
}

export const USE_LABEL: Record<Use, string> = {
  separate: 'Runs it as a separate program',
  dynamic: 'Dynamically links to it',
  static: 'Statically links it or copies its code in',
}

export type ObligationId =
  | 'notices'
  | 'notice-file'
  | 'state-changes'
  | 'source'
  | 'whole-work'
  | 'modified-version'
  | 'no-extra-terms'
  | 'library-source'
  | 'library-changes'
  | 'replaceable'
  | 'network-source'

export interface Obligation {
  id: ObligationId
  text: string
}

/** Can your own code, or your product, stay closed-source? */
export type Closed = 'yes' | 'yes-if' | 'hard' | 'no'
export type Fit = 'meets' | 'partly' | 'no' | 'unknown'

export interface Verdict {
  licence: LicenceId
  triggered: boolean
  trigger: 'none' | 'distribution' | 'network' | 'both'
  headline: string
  obligations: Obligation[]
  ownCode: Closed
  ownCodeNote: string
  notes: string[]
  /** Only when the scenario asks for an explicit patent grant */
  patentFit: Fit | null
  /** Only when the scenario wants derivatives to stay open */
  openFit: Fit | null
}

const PATENT_FIT: Record<Licence['patent'], Fit> = {
  explicit: 'meets',
  yes: 'meets',
  implicit: 'partly',
  none: 'no',
  'not-covered': 'unknown',
}
const OPEN_FIT: Record<Family, Fit> = { permissive: 'no', weak: 'partly', strong: 'meets', network: 'meets' }

export function evaluate(id: LicenceId, s: Scenario): Verdict {
  const L = licenceById.get(id)!
  const copyleft = L.family !== 'permissive'
  const linked = s.use !== 'separate'
  const netTrigger = id === 'agpl' && s.network && s.modify
  const triggered = s.distribute || netTrigger
  const trigger: Verdict['trigger'] =
    s.distribute && netTrigger ? 'both' : s.distribute ? 'distribution' : netTrigger ? 'network' : 'none'
  const obligations: Obligation[] = []
  const notes: string[] = []
  const add = (oid: ObligationId, text: string) => obligations.push({ id: oid, text })
  let ownCode: Closed = 'yes'
  let ownCodeNote: string
  let headline = 'Nothing is triggered'

  if (!triggered) {
    ownCodeNote = 'Nothing is distributed, so nothing has to be published.'
    if (copyleft)
      notes.push(
        'Using or modifying it privately, inside your own organisation, does not require publishing anything.',
      )
    if (copyleft && s.network && id !== 'agpl')
      notes.push(
        'Running it as a network service is not distribution, so this licence is not triggered. That is the "SaaS loophole" the AGPL closes.',
      )
    if (id === 'agpl' && s.network && !s.modify) {
      notes.push('The AGPL’s network clause is about your modified version.')
      if (linked)
        notes.push(
          'Whether linking it into your own service counts as modifying it is not covered by Lesson 9.1: get a legal review.',
        )
    }
  } else if (id === 'mit') {
    add('notices', 'Keep the copyright and licence notice.')
    headline = 'Keep the notice'
    ownCodeNote = 'Yes. Your changes and your own code may stay closed.'
  } else if (id === 'apache') {
    add('notices', 'Keep the copyright notices and the licence text.')
    add('notice-file', 'Include the NOTICE file.')
    if (s.modify) add('state-changes', 'State that you changed files.')
    headline = 'Keep the notices and the NOTICE file'
    ownCodeNote = 'Yes. You may keep your modifications private, even when you distribute.'
    notes.push('No trademark grant: you cannot use the project’s name and logos.')
  } else if (id === 'lgpl') {
    add('notices', 'Keep the copyright and licence notices.')
    add('library-source', 'Make the library’s source available to the people you give it to.')
    if (s.modify) add('library-changes', 'Share your changes to the library itself, under the LGPL.')
    if (s.use === 'dynamic') {
      add(
        'replaceable',
        'Users must be able to replace the library with a modified version. Dynamic linking makes this easy.',
      )
      ownCode = 'yes-if'
      ownCodeNote = 'Yes, provided users can replace the library.'
      headline = 'Your program can stay closed'
    } else if (s.use === 'static') {
      add(
        'replaceable',
        'Users must still be able to replace the library, which is harder when it is statically linked.',
      )
      ownCode = 'hard'
      ownCodeNote =
        'Possible in principle, but statically linking is harder to reconcile with the LGPL. Get a legal review.'
      headline = 'Static linking is the hard case'
    } else {
      ownCodeNote = 'Yes. Your separate program is not affected.'
      headline = 'Pass on the library’s source'
    }
  } else {
    // GPLv2, GPLv3, AGPL
    const name = id === 'agpl' ? 'AGPL' : 'GPL'
    if (s.distribute) {
      add('notices', 'Keep the copyright and licence notices.')
      add('source', 'Provide, or offer, the corresponding source code to everyone you give a copy to.')
      add('no-extra-terms', 'Add no terms that take away the freedoms the licence grants.')
    }
    if (netTrigger)
      add(
        'network-source',
        'Offer the source of your modified version to the users who interact with it over the network.',
      )
    if (linked) {
      add('whole-work', `License the whole combined work under the ${name}, your own code included.`)
      ownCode = 'no'
      ownCodeNote = s.distribute
        ? `No. The combined work must be ${name} as a whole, with source for the recipients.`
        : `No. The source of your combined service must be offered to its network users.`
      headline = `The whole work must be ${name}, with source`
      if (s.use === 'dynamic')
        notes.push(
          'The boundary is debated, especially for linking. This follows the FSF’s position that a program linked with a GPL library forms a combined work.',
        )
    } else if (s.modify) {
      add('modified-version', `Your modified version must be under the ${name} too.`)
      ownCodeNote = 'Your separate programs are not affected, but your modified version of this code is.'
      headline =
        netTrigger && !s.distribute
          ? 'Offer your modified source to network users'
          : `Your modified version must be ${name}, with source`
    } else {
      ownCodeNote = 'Yes. Using it as a separate tool does not make your own software GPL.'
      headline = 'Pass on the source of what you ship'
    }
  }

  return {
    licence: id,
    triggered,
    trigger,
    headline,
    obligations,
    ownCode,
    ownCodeNote,
    notes,
    patentFit: s.wantPatent ? PATENT_FIT[L.patent] : null,
    openFit: s.wantOpen ? OPEN_FIT[L.family] : null,
  }
}

export const evaluateAll = (s: Scenario) => LICENCES.map((l) => evaluate(l.id, s))

export const DEFAULT_SCENARIO: Scenario = {
  distribute: true,
  modify: false,
  use: 'static',
  network: false,
  wantPatent: false,
  wantOpen: false,
}

/** Lesson 9.1, section 8. */
export const LESSON_SCENARIOS: {
  id: string
  label: string
  focus: LicenceId[]
  scenario: Scenario
  lesson: string
}[] = [
  {
    id: 's1',
    label: '1 · Apache library in a shipped product',
    focus: ['apache'],
    scenario: { ...DEFAULT_SCENARIO, distribute: true, modify: false, use: 'static', network: false },
    lesson:
      'A company embeds an Apache 2.0 library in its proprietary product and ships it. Allowed: keep the notices and the NOTICE file. No need to publish the product’s source.',
  },
  {
    id: 's2',
    label: '2 · GPL code in a shipped product',
    focus: ['gpl2', 'gpl3'],
    scenario: { ...DEFAULT_SCENARIO, distribute: true, modify: false, use: 'static', network: false },
    lesson:
      'The same company includes GPL code in a product it ships to customers. The combined work would need to be GPL, with source for the recipients.',
  },
  {
    id: 's3',
    label: '3 · GPL used internally, modified',
    focus: ['gpl2', 'gpl3'],
    scenario: { ...DEFAULT_SCENARIO, distribute: false, modify: true, use: 'separate', network: false },
    lesson:
      'The company uses GPL software only internally, even modified. No obligation to publish, since nothing is distributed.',
  },
  {
    id: 's3-agpl',
    label: '3 · …offered as a network service',
    focus: ['agpl'],
    scenario: { ...DEFAULT_SCENARIO, distribute: false, modify: true, use: 'separate', network: true },
    lesson:
      'With the AGPL, offering the modified software as a network service triggers the obligation. The GPL is still not triggered.',
  },
  {
    id: 's4',
    label: '4 · Program links an LGPL library',
    focus: ['lgpl'],
    scenario: { ...DEFAULT_SCENARIO, distribute: true, modify: false, use: 'dynamic', network: false },
    lesson:
      'A proprietary program dynamically links an LGPL library. Allowed, provided users can replace the library, and any changes to the library are shared. Statically linking is harder to reconcile.',
  },
]

/** Lesson 9.1, section 6. */
export const COMPATIBILITY: { from: string; into: string; ok: boolean; text: string }[] = [
  {
    from: 'Apache 2.0 code',
    into: 'a GPLv3 project',
    ok: true,
    text: 'Allowed. The combined work is then effectively under GPLv3.',
  },
  {
    from: 'Apache 2.0 code',
    into: 'a GPLv2-only project',
    ok: false,
    text: 'Generally considered incompatible, because of Apache’s patent clauses.',
  },
  {
    from: 'GPL code',
    into: 'an Apache-licensed project',
    ok: false,
    text: 'Not without re-licensing, since that would drop the GPL’s obligations.',
  },
  {
    from: 'MIT or BSD code',
    into: 'almost any project',
    ok: true,
    text: 'Compatible with nearly everything.',
  },
]

export const ONE_SENTENCE =
  'Apache is permissive: you can take the code and make closed-source products from it. The GPL is copyleft: if you distribute a derivative, you must release it under the GPL too, with the source.'

export const DISCLAIMER =
  'Educational, not legal advice. This explorer restates Lesson 9.1 for interview preparation. For a real product, get a legal review.'
