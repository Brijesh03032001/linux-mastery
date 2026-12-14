export function PageLoader() {
  return (
    <div className="container-page py-24" role="status" aria-live="polite">
      <div className="mx-auto h-1 w-40 overflow-hidden rounded-full bg-surface-3">
        <div className="h-full w-1/3 animate-[loader_1.1s_ease-in-out_infinite] rounded-full bg-accent" />
      </div>
      <span className="sr-only">Loading</span>
      <style>{`@keyframes loader{0%{transform:translateX(-100%)}100%{transform:translateX(300%)}}`}</style>
    </div>
  )
}
