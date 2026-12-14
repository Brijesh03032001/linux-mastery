import { Fragment } from 'react'
import { Link } from 'react-router'
import type { Inline } from '@/content/types'

export function Inlines({ c }: { c: Inline[] }) {
  return (
    <>
      {c.map((n, i) => (
        <InlineNode key={i} n={n} />
      ))}
    </>
  )
}

function InlineNode({ n }: { n: Inline }) {
  switch (n.t) {
    case 'text':
      return <Fragment>{n.v}</Fragment>
    case 'code':
      return <code>{n.v}</code>
    case 'br':
      return <br />
    case 'strong':
      return (
        <strong>
          <Inlines c={n.c} />
        </strong>
      )
    case 'em':
      return (
        <em>
          <Inlines c={n.c} />
        </em>
      )
    case 'del':
      return (
        <del>
          <Inlines c={n.c} />
        </del>
      )
    case 'link':
      if (n.external)
        return (
          <a href={n.href} target="_blank" rel="noopener noreferrer">
            <Inlines c={n.c} />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        )
      if (n.href.startsWith('#'))
        return (
          <a href={n.href}>
            <Inlines c={n.c} />
          </a>
        )
      return (
        <Link to={n.href}>
          <Inlines c={n.c} />
        </Link>
      )
  }
}
