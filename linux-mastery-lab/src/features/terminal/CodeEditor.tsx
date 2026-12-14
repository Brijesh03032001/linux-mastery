// CodeMirror 6, assembled by hand (no basic-setup package): enough to edit unit files, scripts
// and configs inside a lab. Themed with the site tokens so it follows light and dark mode.
import { useEffect, useRef } from 'react'
import { EditorState } from '@codemirror/state'
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  keymap,
  lineNumbers,
} from '@codemirror/view'
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
  temporarilySetTabFocusMode,
} from '@codemirror/commands'

const siteTheme = EditorView.theme({
  '&': {
    height: '100%',
    fontSize: '13px',
    color: 'var(--ink)',
    backgroundColor: 'var(--surface)',
  },
  '.cm-scroller': {
    fontFamily: 'var(--font-mono)',
    lineHeight: '1.6',
  },
  '.cm-content': { caretColor: 'var(--accent)', padding: '10px 0' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--accent)', borderLeftWidth: '2px' },
  '&.cm-focused': { outline: 'none' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': {
    backgroundColor: 'color-mix(in oklab, var(--accent) 28%, transparent) !important',
  },
  '.cm-activeLine': { backgroundColor: 'color-mix(in oklab, var(--accent) 6%, transparent)' },
  '.cm-gutters': {
    backgroundColor: 'var(--surface-2)',
    color: 'var(--ink-faint)',
    borderRight: '1px solid var(--line)',
  },
  '.cm-activeLineGutter': { backgroundColor: 'var(--surface-3)', color: 'var(--ink-muted)' },
  '.cm-specialChar': { color: 'var(--danger)' },
})

export interface CodeEditorProps {
  /** Initial text. The editor is recreated whenever `docKey` changes. */
  value: string
  docKey: string
  onChange?: (value: string) => void
  /** Ctrl+S / Cmd+S */
  onSave?: () => void
  /** Accessible name of the editing area */
  label: string
  className?: string
}

export function CodeEditor({ value, docKey, onChange, onSave, label, className }: CodeEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const onChangeRef = useRef(onChange)
  const onSaveRef = useRef(onSave)
  const initialRef = useRef(value)

  useEffect(() => {
    onChangeRef.current = onChange
    onSaveRef.current = onSave
    initialRef.current = value
  })

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: initialRef.current,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightSpecialChars(),
          history(),
          drawSelection(),
          highlightActiveLine(),
          keymap.of([
            {
              key: 'Mod-s',
              preventDefault: true,
              run: () => {
                onSaveRef.current?.()
                return true
              },
            },
            // Escape, then Tab, moves focus out of the editor (Tab otherwise indents).
            { key: 'Escape', run: temporarilySetTabFocusMode },
            ...defaultKeymap,
            ...historyKeymap,
            indentWithTab,
          ]),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) onChangeRef.current?.(u.state.doc.toString())
          }),
          EditorView.contentAttributes.of({ 'aria-label': label }),
          siteTheme,
        ],
      }),
    })
    return () => view.destroy()
  }, [docKey, label])

  return <div ref={hostRef} className={className} />
}
