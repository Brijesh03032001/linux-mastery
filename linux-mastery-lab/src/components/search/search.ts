// Search: a prebuilt MiniSearch index over every lesson, interview page, cheat sheet and guide
// section (built by scripts/build-content.mjs), plus a small in-memory index of catalogue items.
import MiniSearch from 'minisearch'
import { guidesUrl, loadCommandIndex, loadFullManifest, lessonUrl } from '@/content'
import type { SearchHit } from '@/content/types'
import { simulators } from '@/simulators/registry'
import { labs } from '@/labs/registry'

let fullIndex: Promise<MiniSearch<SearchHit>> | null = null

export function loadFullIndex() {
  fullIndex ??= Promise.all([
    import('@/generated/search-index.json'),
    import('@/generated/search-options.json'),
  ]).then(([idx, opts]) => MiniSearch.loadJS<SearchHit>(idx.default as never, opts.default as never))
  return fullIndex
}

export interface CatalogItem {
  id: string
  title: string
  subtitle: string
  url: string
  kind: 'lesson' | 'simulator' | 'lab' | 'guide' | 'page' | 'command'
  keywords: string
}

export const PAGES: CatalogItem[] = [
  { id: 'p:home', title: 'Home', subtitle: 'Start page', url: '/', kind: 'page', keywords: 'start' },
  {
    id: 'p:learn',
    title: 'Library',
    subtitle: 'All modules and lessons',
    url: '/learn',
    kind: 'page',
    keywords: 'lessons modules path',
  },
  {
    id: 'p:sims',
    title: 'Simulators',
    subtitle: 'Animated models of the kernel and tools',
    url: '/simulators',
    kind: 'page',
    keywords: 'interactive',
  },
  {
    id: 'p:labs',
    title: 'Labs',
    subtitle: 'Hands-on tasks in a simulated shell',
    url: '/labs',
    kind: 'page',
    keywords: 'terminal shell incident',
  },
  {
    id: 'p:commands',
    title: 'Command library',
    subtitle: 'Every command explained, with examples',
    url: '/commands',
    kind: 'page',
    keywords: 'commands reference man',
  },
  {
    id: 'p:cheatsheets',
    title: 'Cheat sheets',
    subtitle: 'Printable sheets for commands and lessons',
    url: '/cheatsheets',
    kind: 'page',
    keywords: 'cheatsheet reference print summary',
  },
  {
    id: 'p:playground',
    title: 'Playground',
    subtitle: 'A free simulated terminal',
    url: '/playground',
    kind: 'page',
    keywords: 'terminal shell practice sandbox',
  },
  {
    id: 'p:practice',
    title: 'Practice',
    subtitle: 'Mock interviews, flashcards, quizzes',
    url: '/practice',
    kind: 'page',
    keywords: 'interview',
  },
  {
    id: 'p:cards',
    title: 'Flashcards',
    subtitle: 'Spaced repetition review',
    url: '/practice/flashcards',
    kind: 'page',
    keywords: 'review recall',
  },
  {
    id: 'p:quiz',
    title: 'Quizzes',
    subtitle: 'Check what you know',
    url: '/practice/quiz',
    kind: 'page',
    keywords: 'test',
  },
  {
    id: 'p:dash',
    title: 'Progress',
    subtitle: 'Streaks and achievements',
    url: '/dashboard',
    kind: 'page',
    keywords: 'dashboard streak',
  },
  {
    id: 'p:notes',
    title: 'Notes and bookmarks',
    subtitle: 'Your highlights',
    url: '/notes',
    kind: 'page',
    keywords: 'highlights',
  },
  {
    id: 'p:guides',
    title: 'Guides',
    subtitle: 'Roadmap, case studies, cheat sheets',
    url: '/guides',
    kind: 'page',
    keywords: 'roadmap',
  },
  {
    id: 'p:about',
    title: 'About',
    subtitle: 'Accuracy, simulation and privacy',
    url: '/about',
    kind: 'page',
    keywords: 'privacy',
  },
]

/** Command pages as catalogue items: the name is the title, the summary the subtitle. */
export async function commandItems(): Promise<CatalogItem[]> {
  try {
    const index = await loadCommandIndex()
    return index.map((c) => ({
      id: `c:${c.name}`,
      title: c.name,
      subtitle: c.summary,
      url: `/commands/${c.name}`,
      kind: 'command' as const,
      keywords: `${c.aliases.join(' ')} ${c.tags.join(' ')} ${c.category}`,
    }))
  } catch {
    return []
  }
}

export async function catalog(): Promise<CatalogItem[]> {
  const [manifest, commands] = await Promise.all([loadFullManifest(), commandItems()])
  return [
    ...commands,
    ...manifest.lessons.map((l) => ({
      id: `l:${l.id}`,
      title: `${l.number} ${l.title}`,
      subtitle: l.question ? `Lesson · Interview Q${l.question}` : 'Lesson',
      url: lessonUrl(l),
      kind: 'lesson' as const,
      keywords: l.toc.map((t) => t.text).join(' '),
    })),
    ...simulators.map((s) => ({
      id: `s:${s.id}`,
      title: s.title,
      subtitle: 'Simulator',
      url: `/simulators/${s.id}`,
      kind: 'simulator' as const,
      keywords: `${s.summary} ${s.tags.join(' ')}`,
    })),
    ...labs.map((l) => ({
      id: `b:${l.id}`,
      title: l.title,
      subtitle: l.kind === 'incident' ? 'Incident lab' : 'Lab',
      url: `/labs/${l.id}`,
      kind: 'lab' as const,
      keywords: l.objective,
    })),
    ...manifest.guides.map((g) => ({
      id: `g:${g.id}`,
      title: g.title,
      subtitle: `Guide · ${g.group.replace('-', ' ')}`,
      url: guidesUrl(g),
      kind: 'guide' as const,
      keywords: g.blurb,
    })),
    ...PAGES,
  ]
}

let catalogIndex: MiniSearch<CatalogItem> | null = null
export function searchCatalog(items: CatalogItem[], q: string, limit = 12): CatalogItem[] {
  if (!catalogIndex) {
    catalogIndex = new MiniSearch<CatalogItem>({
      fields: ['title', 'subtitle', 'keywords'],
      storeFields: ['title', 'subtitle', 'url', 'kind'],
      searchOptions: { boost: { title: 3 }, prefix: true, fuzzy: 0.2 },
    })
    catalogIndex.addAll(items)
  }
  return catalogIndex.search(q).slice(0, limit) as unknown as CatalogItem[]
}
