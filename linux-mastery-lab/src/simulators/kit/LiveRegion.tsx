/** Polite live region: screen readers announce `message` when it changes. */
export function LiveRegion({ message, assertive = false }: { message: string; assertive?: boolean }) {
  return (
    <div className="sr-only" role="status" aria-live={assertive ? 'assertive' : 'polite'} aria-atomic="true">
      {message}
    </div>
  )
}
