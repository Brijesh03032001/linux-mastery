import type { ReactNode } from 'react'

/** Section banner: a soft mint "wallpaper" band behind the title, as on a Linux Mint desktop. */
export function PageHeader({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string
  title: ReactNode
  children?: ReactNode
}) {
  return (
    <header className="relative overflow-hidden border-b border-line bg-surface">
      <Wallpaper />
      <div className="container-page relative py-12 md:py-16">
        {eyebrow && <p className="mb-3 text-sm font-semibold text-accent">{eyebrow}</p>}
        <h1 className="max-w-3xl text-4xl font-bold leading-[1.1] tracking-tight text-ink md:text-[2.9rem]">
          {title}
        </h1>
        {children && <div className="mt-4 max-w-2xl text-lg leading-relaxed text-ink-muted">{children}</div>}
      </div>
    </header>
  )
}

/** Soft overlapping shapes in mint and grey. Decorative; static under reduced motion. */
export function Wallpaper({ strong = false }: { strong?: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[linear-gradient(120deg,var(--wall-3),transparent_55%)]" />
      <svg
        className={`absolute -right-24 -top-24 h-[140%] w-[70%] ${strong ? 'opacity-100' : 'opacity-70'}`}
        viewBox="0 0 600 400"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <linearGradient id="wp-a" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--wall-2)" />
            <stop offset="1" stopColor="var(--wall-1)" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="wp-b" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--wall-4)" />
            <stop offset="1" stopColor="var(--wall-4)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M120 400C180 250 320 160 600 120V400Z" fill="url(#wp-a)" />
        <path d="M260 400C300 300 420 230 600 220V400Z" fill="url(#wp-b)" />
        <path d="M0 0C200 40 380 10 600 -40V0Z" fill="var(--wall-1)" opacity="0.6" />
      </svg>
      <div className="absolute inset-0 opacity-[0.5] [background-image:radial-gradient(var(--line)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_left,black,transparent_70%)]" />
    </div>
  )
}
