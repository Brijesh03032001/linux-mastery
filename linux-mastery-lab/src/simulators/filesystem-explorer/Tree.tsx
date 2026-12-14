import { useMemo, useRef, type KeyboardEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronRight, File, Folder, FolderOpen, Link } from 'lucide-react'
import { useCalmMotion } from '../kit'
import { GroupGlyph } from './glyph'
import { groupIndex, TREE, treeParent, type FsNode } from './model'
import { cn } from '@/lib/utils'

interface Visible {
  node: FsNode
  level: number
}

function visibleNodes(expanded: Set<string>): Visible[] {
  const out: Visible[] = []
  const walk = (n: FsNode, level: number) => {
    out.push({ node: n, level })
    if (n.children && expanded.has(n.path)) n.children.forEach((c) => walk(c, level + 1))
  }
  walk(TREE, 1)
  return out
}

/**
 * WAI-ARIA tree view. Selection follows focus. Keys: Up/Down move, Right opens or enters,
 * Left closes or goes to the parent, Home/End jump, Enter/Space toggle a folder.
 */
export function Tree({
  selected,
  onSelect,
  expanded,
  onToggle,
}: {
  selected: string
  onSelect(path: string): void
  expanded: Set<string>
  onToggle(path: string, open?: boolean): void
}) {
  const visible = useMemo(() => visibleNodes(expanded), [expanded])
  const refs = useRef(new Map<string, HTMLLIElement>())

  const focus = (path: string) => {
    onSelect(path)
    // Focus after React has rendered any newly visible item.
    requestAnimationFrame(() => refs.current.get(path)?.focus())
  }

  const onKey = (e: KeyboardEvent, n: FsNode) => {
    const i = visible.findIndex((v) => v.node.path === n.path)
    const hasKids = !!n.children?.length
    const open = expanded.has(n.path)
    let handled = true
    switch (e.key) {
      case 'ArrowDown':
        if (visible[i + 1]) focus(visible[i + 1]!.node.path)
        break
      case 'ArrowUp':
        if (visible[i - 1]) focus(visible[i - 1]!.node.path)
        break
      case 'ArrowRight':
        if (hasKids && !open) onToggle(n.path, true)
        else if (hasKids && open) focus(n.children![0]!.path)
        break
      case 'ArrowLeft': {
        const parent = treeParent(n.path)
        if (hasKids && open) onToggle(n.path, false)
        else if (parent) focus(parent)
        break
      }
      case 'Home':
        focus(visible[0]!.node.path)
        break
      case 'End':
        focus(visible.at(-1)!.node.path)
        break
      case 'Enter':
      case ' ':
        if (hasKids) onToggle(n.path)
        break
      default:
        handled = false
    }
    if (handled) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  return (
    <ul role="tree" aria-label="Directory tree" className="text-sm">
      <Item
        node={TREE}
        level={1}
        pos={1}
        size={1}
        selected={selected}
        expanded={expanded}
        onSelect={focus}
        onToggle={onToggle}
        onKey={onKey}
        refs={refs.current}
      />
    </ul>
  )
}

function Item({
  node,
  level,
  pos,
  size,
  selected,
  expanded,
  onSelect,
  onToggle,
  onKey,
  refs,
}: {
  node: FsNode
  level: number
  pos: number
  size: number
  selected: string
  expanded: Set<string>
  onSelect(p: string): void
  onToggle(p: string, open?: boolean): void
  onKey(e: KeyboardEvent, n: FsNode): void
  refs: Map<string, HTMLLIElement>
}) {
  const calm = useCalmMotion()
  const kids = node.children ?? []
  const open = expanded.has(node.path)
  const isSel = node.path === selected
  const Icon = node.kind === 'symlink' ? Link : node.kind === 'file' ? File : open ? FolderOpen : Folder
  const gi = node.group ? groupIndex(node.group) : -1
  return (
    <li
      ref={(el) => {
        if (el) refs.set(node.path, el)
        else refs.delete(node.path)
      }}
      role="treeitem"
      aria-level={level}
      aria-posinset={pos}
      aria-setsize={size}
      aria-expanded={kids.length ? open : undefined}
      aria-selected={isSel}
      aria-label={`${node.path}${node.kind === 'symlink' ? `, symlink to ${node.target}` : ''}`}
      tabIndex={isSel ? 0 : -1}
      onKeyDown={(e) => onKey(e, node)}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(node.path)
      }}
      className="group outline-none"
    >
      <div
        className={cn(
          'flex min-h-8 cursor-pointer items-center gap-1.5 rounded-md pr-2 transition-colors group-focus-visible:ring-2 group-focus-visible:ring-accent',
          isSel ? 'bg-accent-soft text-ink' : 'text-ink-muted hover:bg-surface-2 hover:text-ink',
        )}
        style={{ paddingLeft: `${(level - 1) * 14 + 4}px` }}
      >
        {kids.length ? (
          <span
            onClick={(e) => {
              e.stopPropagation()
              onSelect(node.path)
              onToggle(node.path)
            }}
            className="grid size-5 place-items-center rounded text-ink-faint hover:text-ink"
            aria-hidden
          >
            <ChevronRight
              className={cn('size-3.5', !calm && 'transition-transform duration-200', open && 'rotate-90')}
            />
          </span>
        ) : (
          <span className="size-5" aria-hidden />
        )}
        <Icon
          className={cn(
            'size-4 shrink-0',
            node.kind === 'symlink' ? 'text-info' : isSel ? 'text-accent' : 'text-ink-faint',
          )}
          aria-hidden
        />
        <span className={cn('font-mono text-[0.8rem]', isSel && 'font-semibold')}>
          {node.path === '/' ? '/' : node.name}
        </span>
        {node.kind === 'symlink' && (
          <span className="truncate font-mono text-[0.72rem] text-ink-faint">→ {node.target}</span>
        )}
        {node.virtual && (
          <span className="rounded border border-info/30 px-1 text-[0.6rem] uppercase tracking-wider text-info">
            virtual
          </span>
        )}
        {gi >= 0 && level === 2 && <GroupGlyph index={gi} className="ml-auto shrink-0" />}
      </div>
      <AnimatePresence initial={false}>
        {kids.length > 0 && open && (
          <motion.ul
            role="group"
            key="kids"
            initial={calm ? false : { height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={calm ? { height: 0, opacity: 0, transition: { duration: 0 } } : { height: 0, opacity: 0 }}
            transition={{ duration: calm ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            {kids.map((c, i) => (
              <Item
                key={c.path}
                node={c}
                level={level + 1}
                pos={i + 1}
                size={kids.length}
                selected={selected}
                expanded={expanded}
                onSelect={onSelect}
                onToggle={onToggle}
                onKey={onKey}
                refs={refs}
              />
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </li>
  )
}
