import './Loading.css'

export default function Loading({ label = 'Memuat...' }) {
  return (
    <div className="loading" role="status">
      <span className="loading-spinner" aria-hidden="true" />
      {label}
    </div>
  )
}
