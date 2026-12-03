export default function Loading({ label = 'Memuat...' }) {
  return (
    <div className="flex items-center justify-center gap-2 px-4 py-8 text-fg-muted" role="status">
      <span className="size-5 animate-spin rounded-full border-2 border-accent-soft border-t-accent motion-reduce:[animation-duration:2.4s]" aria-hidden="true" />
      {label}
    </div>
  )
}
