// <EmptyState title="Belum ada pendaftaran">optional text or an action link</EmptyState>
export default function EmptyState({ title, children }) {
  return (
    <div className="rounded-card border border-dashed border-border px-4 py-10 text-center text-fg-secondary">
      <p className="m-0 font-medium text-fg">{title}</p>
      {children && <div className="mt-2">{children}</div>}
    </div>
  )
}
