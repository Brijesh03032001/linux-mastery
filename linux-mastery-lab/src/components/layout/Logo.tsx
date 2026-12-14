import { Link } from 'react-router'

export function LogoMark({ className = 'size-8' }: { className?: string }) {
  return (
    <span
      className={`relative grid shrink-0 place-items-center rounded-[9px] bg-[var(--brand)] shadow-[inset_0_-2px_0_rgb(0_0_0/0.12)] ${className}`}
    >
      <svg viewBox="0 0 24 24" className="size-[58%]" aria-hidden>
        <path
          d="M5 7l5 5-5 5"
          fill="none"
          stroke="#fff"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="M12.5 17.5h6.5" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    </span>
  )
}

export function Logo() {
  return (
    <Link to="/" className="group flex items-center gap-2.5 rounded-md" aria-label="Linux Mastery Lab, home">
      <LogoMark />
      <span className="whitespace-nowrap text-[1rem] font-bold tracking-tight text-ink">
        Linux <span className="text-accent">Mastery</span> Lab
      </span>
    </Link>
  )
}
