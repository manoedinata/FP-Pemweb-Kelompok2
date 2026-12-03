import './EmptyState.css'

// <EmptyState title="Belum ada pendaftaran">optional text or an action link</EmptyState>
export default function EmptyState({ title, children }) {
  return (
    <div className="empty-state">
      <p className="empty-state-title">{title}</p>
      {children && <div className="empty-state-body">{children}</div>}
    </div>
  )
}
