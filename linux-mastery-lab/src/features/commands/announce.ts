// A single polite live region for short confirmations ("Copied ls -l"). Created on first use so pages
// with hundreds of copy buttons share one region instead of rendering one each.
let region: HTMLElement | null = null
let timer: ReturnType<typeof setTimeout> | undefined

export function announce(message: string) {
  if (typeof document === 'undefined') return
  if (!region || !region.isConnected) {
    region = document.createElement('div')
    region.setAttribute('role', 'status')
    region.setAttribute('aria-live', 'polite')
    region.setAttribute('aria-atomic', 'true')
    region.className = 'sr-only'
    region.dataset.announcer = 'commands'
    document.body.appendChild(region)
  }
  const el = region
  // clear first so the same message twice is announced twice
  el.textContent = ''
  clearTimeout(timer)
  timer = setTimeout(() => {
    el.textContent = message
  }, 30)
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
