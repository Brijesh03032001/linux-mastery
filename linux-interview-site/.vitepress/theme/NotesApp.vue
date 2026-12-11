<script setup>
// Highlights and notes for the whole site.
// - Select text on any page to highlight it (5 colours) and attach a note.
// - Everything is stored in this browser (localStorage). Nothing is uploaded.
// - Highlights are anchored by text position plus a quote with context, so they
//   survive page reloads and small edits to the lessons.
import { ref, reactive, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { useData, useRouter, withBase } from 'vitepress'

const { page } = useData()
const router = useRouter()

const STORE_KEY = 'lip-notes-v1'
const PREF_KEY = 'lip-prefs-v1'
const SKIP = '.header-anchor, button, .lang, .copy, script, style, svg, .hl-ui'
const COLORS = [
  { id: 'yellow', label: 'yellow' },
  { id: 'green', label: 'green' },
  { id: 'blue', label: 'blue' },
  { id: 'pink', label: 'pink' },
  { id: 'orange', label: 'orange' },
]
const COLOR_IDS = COLORS.map((c) => c.id)

const items = ref([])
const prefs = reactive({ color: 'yellow', quick: false, seenHint: false })
const ready = ref(false)
const drawerOpen = ref(false)
const tab = ref('page')
const query = ref('')
const editId = ref(null)
const toolbar = reactive({ show: false, x: 0, y: 0 })
const popover = reactive({ show: false, id: null, x: 0, y: 0 })
const toast = ref('')
const orphans = ref(new Set())
const noteBox = ref(null)
const pageNoteText = ref('')

let draft = null
let pendingScroll = null
let mouseDown = false
const timers = {}

// ---------- derived state ----------
const pageKey = computed(() => page.value.relativePath)
const pageUrl = () => '/' + page.value.relativePath.replace(/\.md$/, '.html')
const pageItems = computed(() => items.value.filter((i) => i.page === pageKey.value))
const pageHighlights = computed(() => pageItems.value.filter((i) => i.type === 'hl'))
const pageNote = computed(() => pageItems.value.find((i) => i.type === 'page'))
const allHighlightCount = computed(() => items.value.filter((i) => i.type === 'hl').length)
const popItem = computed(() => items.value.find((i) => i.id === popover.id))
const shown = computed(() => {
  const q = query.value.trim().toLowerCase()
  const base = tab.value === 'page' ? pageHighlights.value : items.value.filter((i) => i.note || i.type === 'hl')
  const list = base.filter(
    (i) =>
      !q ||
      (i.disp || i.quote || '').toLowerCase().includes(q) ||
      (i.note || '').toLowerCase().includes(q) ||
      (i.title || '').toLowerCase().includes(q),
  )
  return list.slice().sort((a, b) => {
    if (tab.value === 'all' && a.page !== b.page) return (a.title || '').localeCompare(b.title || '')
    return (a.start || 0) - (b.start || 0)
  })
})

// ---------- small helpers ----------
const uid = () =>
  (globalThis.crypto && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36))
const shown_text = (it) => it.disp || it.quote
const short = (s, n = 140) => {
  const t = (s || '').replace(/\s+/g, ' ').trim()
  return t.length > n ? t.slice(0, n - 1) + '\u2026' : t
}
function flash(msg) {
  toast.value = msg
  clearTimeout(timers.toast)
  timers.toast = setTimeout(() => (toast.value = ''), 3200)
}
const root = () => document.querySelector('.vp-doc')

function sanitize(list) {
  const out = []
  for (const r of Array.isArray(list) ? list : []) {
    if (!r || typeof r !== 'object') continue
    const type = r.type === 'page' ? 'page' : 'hl'
    const it = {
      id: String(r.id || ''),
      type,
      page: String(r.page || ''),
      title: String(r.title || '').slice(0, 300),
      url: typeof r.url === 'string' && r.url.startsWith('/') && !r.url.startsWith('//') ? r.url : '',
      start: Number.isFinite(r.start) ? r.start : 0,
      end: Number.isFinite(r.end) ? r.end : 0,
      quote: String(r.quote || '').slice(0, 5000),
      disp: String(r.disp || '').slice(0, 5000),
      prefix: String(r.prefix || '').slice(0, 64),
      suffix: String(r.suffix || '').slice(0, 64),
      heading: String(r.heading || '').slice(0, 300),
      color: COLOR_IDS.includes(r.color) ? r.color : 'yellow',
      note: String(r.note || '').slice(0, 5000),
      created: Number.isFinite(r.created) ? r.created : Date.now(),
      updated: Number.isFinite(r.updated) ? r.updated : Date.now(),
    }
    if (!it.id || !it.page || !it.url) continue
    if (type === 'hl' && !it.quote) continue
    out.push(it)
  }
  return out
}

function loadItems() {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    items.value = raw ? sanitize(JSON.parse(raw)) : []
  } catch {
    items.value = []
  }
}
function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(items.value))
  } catch {
    flash('Could not save: browser storage is full or blocked.')
  }
}
function scheduleSave() {
  clearTimeout(timers.save)
  timers.save = setTimeout(save, 300)
}
function loadPrefs() {
  try {
    Object.assign(prefs, JSON.parse(localStorage.getItem(PREF_KEY) || '{}'))
    if (!COLOR_IDS.includes(prefs.color)) prefs.color = 'yellow'
  } catch {
    /* ignore */
  }
}
function savePrefs() {
  try {
    localStorage.setItem(PREF_KEY, JSON.stringify({ color: prefs.color, quick: prefs.quick, seenHint: prefs.seenHint }))
  } catch {
    /* ignore */
  }
}
function setColor(c) {
  prefs.color = c
  savePrefs()
}
function dismissHint() {
  prefs.seenHint = true
  savePrefs()
}

// ---------- text model of the page ----------
function collect(rootEl) {
  const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) =>
      n.parentElement && !n.parentElement.closest(SKIP) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
  })
  const nodes = []
  let pos = 0
  let text = ''
  let n
  while ((n = walker.nextNode())) {
    const len = n.nodeValue.length
    nodes.push({ node: n, start: pos, end: pos + len })
    pos += len
    text += n.nodeValue
  }
  return { nodes, text }
}

function pointOffset(nodes, container, offset) {
  const pt = document.createRange()
  pt.setStart(container, offset)
  pt.collapse(true)
  let total = 0
  for (const n of nodes) {
    if (n.node === container) return n.start + offset
    if (pt.comparePoint(n.node, n.node.nodeValue.length) === -1) total = n.end
    else break
  }
  return total
}

function locate(text, it) {
  const q = it.quote
  if (!q) return null
  if (text.slice(it.start, it.end) === q) return [it.start, it.end]
  let best = null
  let bestScore = -Infinity
  let from = 0
  for (;;) {
    const i = text.indexOf(q, from)
    if (i === -1) break
    let score = 0
    if (it.prefix && text.slice(Math.max(0, i - it.prefix.length), i) === it.prefix) score += 2
    if (it.suffix && text.slice(i + q.length, i + q.length + it.suffix.length) === it.suffix) score += 2
    score -= Math.min(1, Math.abs(i - it.start) / Math.max(text.length, 1))
    if (score > bestScore) {
      bestScore = score
      best = i
    }
    from = i + 1
  }
  return best === null ? null : [best, best + q.length]
}

function clearMarks(rootEl) {
  rootEl.querySelectorAll('mark.hl').forEach((m) => {
    const p = m.parentNode
    if (!p) return
    while (m.firstChild) p.insertBefore(m.firstChild, m)
    p.removeChild(m)
    p.normalize()
  })
}

function wrap(nodes, s, e, it) {
  const marks = []
  for (const n of nodes) {
    if (n.end <= s) continue
    if (n.start >= e) break
    const a = Math.max(s, n.start) - n.start
    const b = Math.min(e, n.end) - n.start
    if (b <= a) continue
    if (!n.node.nodeValue.slice(a, b).trim()) continue
    const range = document.createRange()
    range.setStart(n.node, a)
    range.setEnd(n.node, b)
    const mk = document.createElement('mark')
    mk.className = `hl hl-${it.color}`
    mk.dataset.hid = it.id
    try {
      range.surroundContents(mk)
      marks.push(mk)
    } catch {
      /* skip a node that cannot be wrapped */
    }
  }
  if (marks.length) {
    marks[0].classList.add('hl-first')
    const last = marks[marks.length - 1]
    last.classList.add('hl-last')
    if (it.note) last.classList.add('hl-has-note')
  }
}

function applyAll() {
  const r = root()
  if (!r) return
  clearMarks(r)
  const missing = new Set()
  const list = pageHighlights.value.slice().sort((a, b) => a.start - b.start)
  for (const it of list) {
    const { nodes, text } = collect(r)
    const loc = locate(text, it)
    if (!loc) {
      missing.add(it.id)
      continue
    }
    wrap(nodes, loc[0], loc[1], it)
  }
  orphans.value = missing
}

function marksOf(id) {
  return [...document.querySelectorAll(`mark.hl[data-hid="${CSS.escape(id)}"]`)]
}
function refreshMarkClasses(it) {
  const ms = marksOf(it.id)
  ms.forEach((m) => {
    COLOR_IDS.forEach((c) => m.classList.remove(`hl-${c}`))
    m.classList.add(`hl-${it.color}`)
    m.classList.remove('hl-has-note')
  })
  if (ms.length && it.note) ms[ms.length - 1].classList.add('hl-has-note')
}

// ---------- reading the user's selection ----------
function headingAt(range) {
  const r = root()
  if (!r) return ''
  let found = ''
  for (const h of r.querySelectorAll('h1,h2,h3,h4')) {
    if (h.compareDocumentPosition(range.startContainer) & Node.DOCUMENT_POSITION_FOLLOWING) {
      found = h.textContent.replace(/[\u200b#]/g, '').trim()
    } else break
  }
  return found
}

function readSelection() {
  const sel = window.getSelection()
  const r = root()
  if (!sel || !r || sel.rangeCount === 0 || sel.isCollapsed) return null
  const range = sel.getRangeAt(0)
  if (!r.contains(range.startContainer) || !r.contains(range.endContainer)) return null
  const { nodes, text } = collect(r)
  let s = pointOffset(nodes, range.startContainer, range.startOffset)
  let e = pointOffset(nodes, range.endContainer, range.endOffset)
  if (e < s) [s, e] = [e, s]
  while (s < e && /\s/.test(text[s])) s++
  while (e > s && /\s/.test(text[e - 1])) e--
  if (e - s < 2) return null
  if (e - s > 5000) {
    flash('That selection is too long to highlight. Select a shorter passage.')
    return null
  }
  const quote = text.slice(s, e)
  // Flat text has no gap between blocks ("words.Next item"). For display, use the
  // browser's own selection text, which keeps block breaks, when it has the same characters.
  const nice = sel.toString().replace(/\s+/g, ' ').trim()
  const same = nice.replace(/\s/g, '') === quote.replace(/\s/g, '')
  return {
    start: s,
    end: e,
    quote,
    disp: same ? nice : quote,
    prefix: text.slice(Math.max(0, s - 32), s),
    suffix: text.slice(e, e + 32),
    heading: headingAt(range),
    rect: range.getBoundingClientRect(),
  }
}

function placeToolbar(rect) {
  const w = 300
  toolbar.x = Math.max(8, Math.min(rect.left + rect.width / 2 - w / 2, window.innerWidth - w - 8))
  toolbar.y = rect.top > 64 ? rect.top - 48 : rect.bottom + 10
  toolbar.show = true
}

function clearSelection() {
  const s = window.getSelection()
  if (s) s.removeAllRanges()
}

function evaluateSelection() {
  if (popover.show && document.activeElement && document.activeElement.closest && document.activeElement.closest('.hl-ui')) return
  const d = readSelection()
  if (!d) {
    toolbar.show = false
    draft = null
    return
  }
  draft = d
  if (prefs.quick) {
    createHighlight(d, prefs.color)
    clearSelection()
    toolbar.show = false
    return
  }
  placeToolbar(d.rect)
}

// ---------- creating, editing, deleting ----------
function createHighlight(d, color, note = '') {
  const it = {
    id: uid(),
    type: 'hl',
    page: pageKey.value,
    title: page.value.title,
    url: pageUrl(),
    start: d.start,
    end: d.end,
    quote: d.quote,
    disp: d.disp,
    prefix: d.prefix,
    suffix: d.suffix,
    heading: d.heading,
    color,
    note,
    created: Date.now(),
    updated: Date.now(),
  }
  items.value.push(it)
  save()
  applyAll()
  return it
}

function applyColor(c) {
  if (!draft) return
  prefs.color = c
  savePrefs()
  createHighlight(draft, c)
  clearSelection()
  toolbar.show = false
  draft = null
}
async function addNote() {
  if (!draft) return
  const it = createHighlight(draft, prefs.color)
  clearSelection()
  toolbar.show = false
  draft = null
  await nextTick()
  openPopover(it.id, true)
}
function copyQuote() {
  if (!draft) return
  navigator.clipboard && navigator.clipboard.writeText(draft.disp || draft.quote).then(() => flash('Copied to clipboard.'), () => {})
  toolbar.show = false
}

function openPopover(id, focus = false) {
  const m = marksOf(id)[0]
  if (!m) return
  const rect = m.getBoundingClientRect()
  const w = Math.min(340, window.innerWidth - 16)
  popover.id = id
  popover.show = true
  popover.x = Math.max(8, Math.min(rect.left, window.innerWidth - w - 8))
  popover.y = rect.bottom + 240 > window.innerHeight ? Math.max(8, rect.top - 236) : rect.bottom + 8
  toolbar.show = false
  if (focus) nextTick(() => noteBox.value && noteBox.value.focus())
}
function closePopover() {
  if (popover.show) save()
  popover.show = false
  popover.id = null
}
function onNoteInput(it) {
  it.updated = Date.now()
  scheduleSave()
  refreshMarkClasses(it)
}
function recolor(it, c) {
  it.color = c
  it.updated = Date.now()
  prefs.color = c
  savePrefs()
  save()
  refreshMarkClasses(it)
}
function removeItem(id) {
  const i = items.value.findIndex((x) => x.id === id)
  if (i === -1) return
  items.value.splice(i, 1)
  save()
  if (popover.id === id) closePopover()
  if (editId.value === id) editId.value = null
  applyAll()
}

function onPageNoteInput() {
  let it = pageNote.value
  const text = pageNoteText.value
  if (!it) {
    if (!text.trim()) return
    it = {
      id: uid(), type: 'page', page: pageKey.value, title: page.value.title, url: pageUrl(),
      start: 0, end: 0, quote: '', prefix: '', suffix: '', heading: '', color: 'yellow', note: '',
      created: Date.now(), updated: Date.now(),
    }
    items.value.push(it)
    it = items.value[items.value.length - 1]
  }
  it.note = text
  it.updated = Date.now()
  if (!text.trim()) {
    const i = items.value.findIndex((x) => x.id === it.id)
    if (i !== -1) items.value.splice(i, 1)
    save()
  } else scheduleSave()
}

// ---------- navigation ----------
function scrollToItem(id) {
  const ms = marksOf(id)
  if (!ms.length) {
    flash('Could not find this highlight on the page. The text may have changed.')
    return
  }
  let d = ms[0].closest('details')
  while (d) {
    d.open = true
    d = d.parentElement ? d.parentElement.closest('details') : null
  }
  ms[0].scrollIntoView({ behavior: 'smooth', block: 'center' })
  ms.forEach((m) => {
    m.classList.add('hl-pulse')
    setTimeout(() => m.classList.remove('hl-pulse'), 1900)
  })
}
function go(it) {
  if (window.innerWidth < 768) drawerOpen.value = false
  if (it.page === pageKey.value) {
    if (it.type === 'hl') scrollToItem(it.id)
    return
  }
  pendingScroll = it.type === 'hl' ? it.id : null
  router.go(withBase(it.url))
}

async function scheduleApply() {
  clearTimeout(timers.apply)
  await nextTick()
  let tries = 0
  const attempt = () => {
    const r = root()
    if (r && r.textContent.trim().length > 20) {
      applyAll()
      if (pendingScroll) {
        const id = pendingScroll
        pendingScroll = null
        setTimeout(() => scrollToItem(id), 120)
      }
    } else if (tries++ < 25) timers.apply = setTimeout(attempt, 100)
  }
  attempt()
}

// ---------- export and import ----------
function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
const stamp = () => new Date().toISOString().slice(0, 10)

function exportJson() {
  download(
    `linux-interview-notes-${stamp()}.json`,
    JSON.stringify({ app: 'linux-interview-prep', version: 1, exported: new Date().toISOString(), items: items.value }, null, 2),
    'application/json',
  )
}
function exportMarkdown() {
  const byPage = new Map()
  for (const it of items.value) {
    if (it.type === 'hl' || it.note.trim()) {
      if (!byPage.has(it.page)) byPage.set(it.page, [])
      byPage.get(it.page).push(it)
    }
  }
  let md = `# My highlights and notes\n\nExported from Linux Interview Prep on ${stamp()}.\n`
  for (const [, list] of [...byPage.entries()].sort((a, b) => a[1][0].title.localeCompare(b[1][0].title))) {
    md += `\n## ${list[0].title}\n\n${location.origin}${withBase(list[0].url)}\n`
    const pn = list.find((i) => i.type === 'page')
    if (pn) md += `\n**Page note:** ${pn.note.replace(/\n+/g, ' ')}\n`
    for (const it of list.filter((i) => i.type === 'hl').sort((a, b) => a.start - b.start)) {
      md += `\n- > ${shown_text(it).replace(/\s+/g, ' ')}\n`
      if (it.heading) md += `  - Section: ${it.heading}\n`
      md += `  - Colour: ${it.color}\n`
      if (it.note.trim()) md += `  - **Note:** ${it.note.replace(/\n+/g, ' ')}\n`
    }
  }
  download(`linux-interview-notes-${stamp()}.md`, md, 'text/markdown')
}
async function onImport(e) {
  const f = e.target.files && e.target.files[0]
  if (!f) return
  try {
    const data = JSON.parse(await f.text())
    const incoming = sanitize(Array.isArray(data) ? data : data.items)
    if (!incoming.length) throw new Error('empty')
    const have = new Set(items.value.map((i) => i.id))
    let added = 0
    for (const it of incoming) if (!have.has(it.id)) { items.value.push(it); added++ }
    save()
    applyAll()
    flash(`Imported ${added} item${added === 1 ? '' : 's'}.`)
  } catch {
    flash('That file is not a valid notes export.')
  }
  e.target.value = ''
}
function clearPage() {
  const n = pageItems.value.length
  if (!n || !confirm(`Delete all ${n} highlight${n === 1 ? '' : 's'} and notes on this page?`)) return
  items.value = items.value.filter((i) => i.page !== pageKey.value)
  save()
  applyAll()
}
function clearAll() {
  if (!items.value.length || !confirm(`Delete ALL ${items.value.length} saved highlights and notes on every page? Export first if you want a copy.`)) return
  items.value = []
  save()
  applyAll()
}

// ---------- global events ----------
function onMouseDown(e) {
  mouseDown = true
  const t = e.target
  if (popover.show && t.closest && !t.closest('.hl-popover') && !t.closest('mark.hl')) closePopover()
}
function onMouseUp() {
  mouseDown = false
  setTimeout(evaluateSelection, 10)
}
function onSelectionChange() {
  if (mouseDown) return
  clearTimeout(timers.sel)
  timers.sel = setTimeout(evaluateSelection, 220)
}
function onClick(e) {
  const t = e.target
  const m = t.closest && t.closest('mark.hl')
  if (m && !t.closest('a') && window.getSelection().isCollapsed) openPopover(m.dataset.hid)
}
function onKey(e) {
  if (e.key !== 'Escape') return
  if (popover.show) closePopover()
  else if (toolbar.show) toolbar.show = false
  else if (drawerOpen.value) drawerOpen.value = false
}
function onScroll() {
  if (!toolbar.show) return
  cancelAnimationFrame(timers.raf)
  timers.raf = requestAnimationFrame(() => {
    const sel = window.getSelection()
    if (sel && sel.rangeCount && !sel.isCollapsed) placeToolbar(sel.getRangeAt(0).getBoundingClientRect())
    else toolbar.show = false
  })
}
function onStorage(e) {
  if (e.key === STORE_KEY) {
    loadItems()
    applyAll()
  }
}

watch(pageKey, () => {
  toolbar.show = false
  closePopover()
  editId.value = null
  query.value = ''
  scheduleApply()
})
watch(
  pageNote,
  (n) => {
    pageNoteText.value = n ? n.note : ''
  },
  { immediate: true },
)

onMounted(() => {
  loadItems()
  loadPrefs()
  ready.value = true
  document.addEventListener('mousedown', onMouseDown)
  document.addEventListener('mouseup', onMouseUp)
  document.addEventListener('touchend', onMouseUp)
  document.addEventListener('selectionchange', onSelectionChange)
  document.addEventListener('click', onClick)
  document.addEventListener('keydown', onKey)
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('storage', onStorage)
  setTimeout(scheduleApply, 80)
})
onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onMouseDown)
  document.removeEventListener('mouseup', onMouseUp)
  document.removeEventListener('touchend', onMouseUp)
  document.removeEventListener('selectionchange', onSelectionChange)
  document.removeEventListener('click', onClick)
  document.removeEventListener('keydown', onKey)
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('storage', onStorage)
})
</script>

<template>
  <div class="hl-root">
    <!-- floating toolbar shown when text is selected -->
    <div
      v-if="toolbar.show"
      class="hl-ui hl-toolbar"
      role="toolbar"
      aria-label="Highlight selected text"
      :style="{ left: toolbar.x + 'px', top: toolbar.y + 'px' }"
      @mousedown.prevent
    >
      <button
        v-for="c in COLORS"
        :key="c.id"
        type="button"
        class="hl-swatch"
        :class="'sw-' + c.id"
        :title="'Highlight ' + c.label"
        :aria-label="'Highlight ' + c.label"
        @click="applyColor(c.id)"
      />
      <span class="hl-sep" />
      <button type="button" class="hl-tbtn" @click="addNote">Note</button>
      <button type="button" class="hl-tbtn" @click="copyQuote">Copy</button>
    </div>

    <!-- editor for an existing highlight -->
    <div
      v-if="popover.show && popItem"
      class="hl-ui hl-popover"
      role="dialog"
      aria-label="Edit highlight"
      :style="{ left: popover.x + 'px', top: popover.y + 'px' }"
    >
      <div class="hl-pop-quote">&ldquo;{{ short(shown_text(popItem), 120) }}&rdquo;</div>
      <textarea
        ref="noteBox"
        v-model="popItem.note"
        rows="3"
        placeholder="Write a note about this passage..."
        aria-label="Note"
        @input="onNoteInput(popItem)"
      />
      <div class="hl-pop-row">
        <button
          v-for="c in COLORS"
          :key="c.id"
          type="button"
          class="hl-swatch hl-mini"
          :class="['sw-' + c.id, { active: popItem.color === c.id }]"
          :aria-label="'Change colour to ' + c.label"
          @click="recolor(popItem, c.id)"
        />
        <span class="hl-grow" />
        <button type="button" class="hl-link hl-danger" @click="removeItem(popItem.id)">Delete</button>
        <button type="button" class="hl-btn" @click="closePopover">Done</button>
      </div>
    </div>

    <!-- open the notes panel -->
    <button v-if="!drawerOpen" type="button" class="hl-ui hl-fab" aria-label="Open my highlights and notes" @click="drawerOpen = true; dismissHint()">
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M3 17.25V21h3.75L17.8 9.94l-3.75-3.75L3 17.25zm17.7-10.2a1 1 0 0 0 0-1.4l-2.35-2.35a1 1 0 0 0-1.4 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>
      <span>Notes</span>
      <b v-if="ready && pageItems.length" class="hl-count">{{ pageItems.length }}</b>
    </button>
    <div v-if="ready && !prefs.seenHint && !drawerOpen" class="hl-ui hl-hint">
      <span>Select any text to <mark class="hl hl-yellow">highlight</mark> it and add notes.</span>
      <button type="button" class="hl-x" aria-label="Dismiss tip" @click="dismissHint">&times;</button>
    </div>

    <!-- notes panel -->
    <aside v-if="drawerOpen" class="hl-ui hl-drawer" role="dialog" aria-label="My highlights and notes">
      <header class="hl-d-head">
        <strong>My highlights and notes</strong>
        <span class="hl-d-count">{{ items.length }} saved</span>
        <button type="button" class="hl-x" aria-label="Close notes panel" @click="drawerOpen = false">&times;</button>
      </header>

      <div class="hl-d-body">
        <section class="hl-d-tools">
          <label class="hl-switch">
            <input v-model="prefs.quick" type="checkbox" @change="savePrefs" />
            <span>Highlighter mode: highlight as soon as I select text</span>
          </label>
          <div class="hl-d-colors">
            <span>Colour</span>
            <button
              v-for="c in COLORS"
              :key="c.id"
              type="button"
              class="hl-swatch hl-mini"
              :class="['sw-' + c.id, { active: prefs.color === c.id }]"
              :aria-label="'Use ' + c.label"
              @click="setColor(c.id)"
            />
          </div>
        </section>

        <div class="hl-tabs" role="tablist">
          <button type="button" role="tab" :class="{ on: tab === 'page' }" @click="tab = 'page'">This page ({{ pageHighlights.length }})</button>
          <button type="button" role="tab" :class="{ on: tab === 'all' }" @click="tab = 'all'">All pages ({{ allHighlightCount }})</button>
        </div>
        <input v-model="query" class="hl-search" type="search" placeholder="Search my highlights and notes" aria-label="Search my highlights and notes" />

        <section v-if="tab === 'page'" class="hl-pagenote">
          <label for="hl-page-note">Note for this whole page</label>
          <textarea id="hl-page-note" v-model="pageNoteText" rows="3" placeholder="Anything you want to remember about this lesson..." @input="onPageNoteInput" />
        </section>

        <p v-if="!shown.length" class="hl-empty">
          <template v-if="query">Nothing matches your search.</template>
          <template v-else-if="tab === 'page'">No highlights on this page yet. Select any text in the lesson and choose a colour.</template>
          <template v-else>You have not saved anything yet.</template>
        </p>

        <ul class="hl-list">
          <li v-for="it in shown" :key="it.id" class="hl-item" :class="'bd-' + it.color">
            <a v-if="tab === 'all'" class="hl-item-page" :href="withBase(it.url)" @click.prevent="go(it)">{{ it.title }}</a>
            <div class="hl-quote" role="button" tabindex="0" @click="go(it)" @keydown.enter="go(it)">&ldquo;{{ short(shown_text(it), 240) }}&rdquo;</div>
            <div v-if="it.heading" class="hl-heading">{{ it.heading }}</div>
            <div v-if="orphans.has(it.id) && it.page === pageKey" class="hl-warn">Not found on the page. The text may have changed.</div>
            <textarea
              v-if="editId === it.id"
              v-model="it.note"
              rows="3"
              placeholder="Write a note..."
              aria-label="Note"
              @input="onNoteInput(it)"
              @blur="save()"
            />
            <div v-else-if="it.note" class="hl-note">{{ it.note }}</div>
            <div class="hl-item-actions">
              <button type="button" class="hl-link" @click="go(it)">Go to</button>
              <button type="button" class="hl-link" @click="editId = editId === it.id ? null : it.id">{{ editId === it.id ? 'Done' : it.note ? 'Edit note' : 'Add note' }}</button>
              <button type="button" class="hl-link hl-danger" @click="removeItem(it.id)">Delete</button>
            </div>
          </li>
        </ul>
      </div>

      <footer class="hl-d-foot">
        <div class="hl-foot-row">
          <button type="button" class="hl-btn" @click="exportMarkdown">Export Markdown</button>
          <button type="button" class="hl-btn" @click="exportJson">Export JSON</button>
          <label class="hl-btn hl-file">Import<input type="file" accept="application/json,.json" @change="onImport" /></label>
        </div>
        <div class="hl-foot-row">
          <button type="button" class="hl-link hl-danger" @click="clearPage">Clear this page</button>
          <button type="button" class="hl-link hl-danger" @click="clearAll">Clear everything</button>
        </div>
        <p class="hl-priv">Saved only in this browser on this device. Nothing is uploaded. Export a copy to keep it or move it to another device.</p>
      </footer>
    </aside>

    <div v-if="toast" class="hl-ui hl-toast" role="status" aria-live="polite">{{ toast }}</div>
  </div>
</template>

<style>
/* ---- the highlights themselves (live inside the page content) ---- */
mark.hl {
  color: inherit;
  padding: 0;
  border-radius: 3px;
  cursor: pointer;
  box-decoration-break: clone;
  -webkit-box-decoration-break: clone;
  transition: background-color 0.2s, box-shadow 0.2s;
}
mark.hl-yellow { background: rgba(255, 213, 0, 0.42); }
mark.hl-green { background: rgba(64, 192, 87, 0.38); }
mark.hl-blue { background: rgba(77, 171, 247, 0.38); }
mark.hl-pink { background: rgba(247, 131, 172, 0.4); }
mark.hl-orange { background: rgba(255, 146, 43, 0.4); }
.dark mark.hl-yellow { background: rgba(255, 213, 0, 0.3); }
.dark mark.hl-green { background: rgba(64, 192, 87, 0.3); }
.dark mark.hl-blue { background: rgba(77, 171, 247, 0.32); }
.dark mark.hl-pink { background: rgba(247, 131, 172, 0.32); }
.dark mark.hl-orange { background: rgba(255, 146, 43, 0.32); }
mark.hl:hover { box-shadow: 0 0 0 2px rgba(100, 108, 255, 0.45); }
mark.hl-has-note.hl-last::after {
  content: '\270E';
  font-size: 0.72em;
  margin-left: 2px;
  vertical-align: super;
  opacity: 0.75;
}
mark.hl-pulse { animation: hl-pulse 1.8s ease-out; }
@keyframes hl-pulse {
  0%, 60% { box-shadow: 0 0 0 5px rgba(100, 108, 255, 0.55); }
  100% { box-shadow: 0 0 0 0 rgba(100, 108, 255, 0); }
}

/* ---- interface ---- */
.hl-ui, .hl-ui * { box-sizing: border-box; }
.hl-ui { font-family: var(--vp-font-family-base); font-size: 14px; color: var(--vp-c-text-1); }
.hl-ui button { font: inherit; cursor: pointer; }

.hl-toolbar {
  position: fixed; z-index: 1000; display: flex; align-items: center; gap: 6px;
  padding: 7px 10px; background: #1f2937; color: #fff; border-radius: 999px;
  box-shadow: 0 6px 22px rgba(0, 0, 0, 0.35);
}
.hl-swatch { width: 22px; height: 22px; border-radius: 50%; border: 2px solid rgba(255,255,255,0.85); padding: 0; flex: none; }
.hl-swatch.hl-mini { width: 18px; height: 18px; border: 2px solid var(--vp-c-divider); }
.hl-swatch.active { outline: 2px solid var(--vp-c-brand-1); outline-offset: 1px; }
.hl-swatch:hover { transform: scale(1.15); }
.sw-yellow { background: #ffd43b; } .sw-green { background: #51cf66; } .sw-blue { background: #4dabf7; }
.sw-pink { background: #f783ac; } .sw-orange { background: #ff922b; }
.hl-sep { width: 1px; height: 18px; background: rgba(255,255,255,0.3); margin: 0 2px; }
.hl-tbtn { background: transparent; color: #fff; border: 0; padding: 4px 8px; border-radius: 6px; }
.hl-tbtn:hover { background: rgba(255,255,255,0.15); }

.hl-popover {
  position: fixed; z-index: 1000; width: min(340px, calc(100vw - 16px)); padding: 12px;
  background: var(--vp-c-bg); border: 1px solid var(--vp-c-divider); border-radius: 10px;
  box-shadow: 0 10px 34px rgba(0, 0, 0, 0.25);
}
.hl-pop-quote { font-size: 13px; color: var(--vp-c-text-2); margin-bottom: 8px; line-height: 1.4; max-height: 4.2em; overflow: hidden; }
.hl-ui textarea, .hl-search {
  width: 100%; padding: 8px 10px; font: inherit; color: var(--vp-c-text-1); background: var(--vp-c-bg-soft);
  border: 1px solid var(--vp-c-divider); border-radius: 8px; resize: vertical;
}
.hl-ui textarea:focus, .hl-search:focus { outline: 2px solid var(--vp-c-brand-1); outline-offset: 0; }
.hl-pop-row { display: flex; align-items: center; gap: 8px; margin-top: 8px; }
.hl-grow { flex: 1; }
.hl-btn {
  background: var(--vp-c-brand-1); color: #fff; border: 0; border-radius: 8px; padding: 6px 12px; font-weight: 600;
}
.hl-btn:hover { background: var(--vp-c-brand-2); }
.hl-file { display: inline-block; cursor: pointer; }
.hl-file input { display: none; }
.hl-link { background: none; border: 0; color: var(--vp-c-brand-1); padding: 2px 4px; }
.hl-link:hover { text-decoration: underline; }
.hl-danger { color: var(--vp-c-danger-1, #e03131) !important; }

.hl-fab {
  position: fixed; right: 18px; bottom: 18px; z-index: 900; display: flex; align-items: center; gap: 6px;
  padding: 10px 14px; background: var(--vp-c-brand-1); color: #fff; border: 0; border-radius: 999px;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.3); font-weight: 600;
}
.hl-fab:hover { background: var(--vp-c-brand-2); }
.hl-count { background: #fff; color: var(--vp-c-brand-1); border-radius: 999px; padding: 0 7px; font-size: 12px; }
.hl-hint {
  position: fixed; right: 18px; bottom: 70px; z-index: 900; display: flex; align-items: center; gap: 8px;
  max-width: 260px; padding: 10px 12px; background: var(--vp-c-bg); border: 1px solid var(--vp-c-divider);
  border-radius: 10px; box-shadow: 0 6px 20px rgba(0, 0, 0, 0.18);
}
.hl-x { background: none; border: 0; font-size: 22px; line-height: 1; color: var(--vp-c-text-2); padding: 0 4px; }

.hl-drawer {
  position: fixed; top: 0; right: 0; bottom: 0; z-index: 1001; width: min(420px, 100vw);
  display: flex; flex-direction: column; background: var(--vp-c-bg);
  border-left: 1px solid var(--vp-c-divider); box-shadow: -10px 0 30px rgba(0, 0, 0, 0.18);
}
.hl-d-head { display: flex; align-items: center; gap: 10px; padding: 12px 14px; border-bottom: 1px solid var(--vp-c-divider); }
.hl-d-head strong { flex: 1; }
.hl-d-count { color: var(--vp-c-text-2); font-size: 12px; }
.hl-d-body { flex: 1; overflow: auto; padding: 12px 14px; }
.hl-d-tools { padding-bottom: 10px; }
.hl-switch { display: flex; gap: 8px; align-items: flex-start; font-size: 13px; cursor: pointer; }
.hl-switch input { margin-top: 3px; }
.hl-d-colors { display: flex; align-items: center; gap: 8px; margin-top: 8px; font-size: 13px; color: var(--vp-c-text-2); }
.hl-tabs { display: flex; gap: 4px; border-bottom: 1px solid var(--vp-c-divider); margin-bottom: 10px; }
.hl-tabs button { background: none; border: 0; padding: 8px 10px; color: var(--vp-c-text-2); border-bottom: 2px solid transparent; }
.hl-tabs button.on { color: var(--vp-c-brand-1); border-bottom-color: var(--vp-c-brand-1); font-weight: 600; }
.hl-search { margin-bottom: 10px; }
.hl-pagenote { margin-bottom: 12px; }
.hl-pagenote label { display: block; font-size: 12px; color: var(--vp-c-text-2); margin-bottom: 4px; }
.hl-empty { color: var(--vp-c-text-2); font-size: 13px; line-height: 1.5; }
.hl-list { list-style: none; margin: 0; padding: 0; }
.hl-item { padding: 10px 10px 8px 12px; margin-bottom: 10px; border: 1px solid var(--vp-c-divider); border-left-width: 5px; border-radius: 8px; background: var(--vp-c-bg-soft); }
.bd-yellow { border-left-color: #ffd43b; } .bd-green { border-left-color: #51cf66; } .bd-blue { border-left-color: #4dabf7; }
.bd-pink { border-left-color: #f783ac; } .bd-orange { border-left-color: #ff922b; }
.hl-item-page { display: block; font-size: 12px; font-weight: 600; margin-bottom: 4px; color: var(--vp-c-brand-1); }
.hl-quote { cursor: pointer; line-height: 1.45; }
.hl-quote:hover { color: var(--vp-c-brand-1); }
.hl-heading { font-size: 12px; color: var(--vp-c-text-3); margin-top: 3px; }
.hl-note { margin-top: 6px; padding: 6px 8px; background: var(--vp-c-bg); border-radius: 6px; white-space: pre-wrap; font-size: 13px; }
.hl-warn { margin-top: 4px; font-size: 12px; color: #e8590c; }
.hl-item-actions { display: flex; gap: 6px; margin-top: 6px; }
.hl-d-foot { padding: 10px 14px; border-top: 1px solid var(--vp-c-divider); }
.hl-foot-row { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; align-items: center; }
.hl-priv { margin: 4px 0 0; font-size: 12px; color: var(--vp-c-text-2); line-height: 1.45; }
.hl-toast {
  position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 1100;
  background: #1f2937; color: #fff; padding: 10px 16px; border-radius: 8px; box-shadow: 0 6px 20px rgba(0,0,0,0.3);
}

@media (max-width: 640px) {
  .hl-fab span { display: none; }
  .hl-fab { padding: 12px; }
}
@media print {
  .hl-ui { display: none !important; }
}
</style>
