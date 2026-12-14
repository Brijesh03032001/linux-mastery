import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme, type ThemePref } from '@/lib/theme'
import { Button } from '@/components/ui/button'

const LABEL: Record<ThemePref, string> = {
  dark: 'Dark (ink)',
  light: 'Light (paper)',
  system: 'Match system',
}

/** First click flips what you see; then dark → light → system. Kept tiny: it ships with every page. */
export function ThemeToggle() {
  const { pref, resolved, setPref } = useTheme()
  const next: ThemePref =
    pref === 'system' ? (resolved === 'dark' ? 'light' : 'dark') : pref === 'dark' ? 'light' : 'system'
  const Icon = pref === 'system' ? Monitor : pref === 'dark' ? Moon : Sun
  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={() => setPref(next)}
      aria-label={`Theme: ${LABEL[pref]}. Switch to ${LABEL[next]}`}
      title={`Theme: ${LABEL[pref]}`}
    >
      <Icon />
    </Button>
  )
}
