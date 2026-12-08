import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import ActivityCard from '../../components/ActivityCard.jsx'
import EmptyState from '../../components/EmptyState.jsx'
import { SECONDARY_BUTTON } from '../../components/formClasses.js'
import Loading from '../../components/Loading.jsx'
import { api } from '../../lib/api.js'

// Same rule as GET /api/activities?upcoming=true: an activity is over once its endDate has passed,
// or its startDate when it has no endDate.
function isPast(activity, now) {
  const end = new Date(activity.endDate ?? activity.startDate).getTime()
  return !Number.isNaN(end) && end < now
}

// Activities still ahead come first, finished ones follow. Inside each group the newest saved stays first (API order).
function arrange(bookmarks) {
  const now = Date.now()
  const entries = bookmarks.map(({ activity }) => ({ activity, past: isPast(activity, now) }))
  return [...entries.filter((e) => !e.past), ...entries.filter((e) => e.past)]
}

export default function Bookmarks() {
  const [attempt, setAttempt] = useState(0)
  // which attempt the data belongs to: a retry changes `attempt`, so the page shows "loading" again without a setState in the effect
  const [state, setState] = useState({ attempt: null, bookmarks: [], error: '' })

  useEffect(() => {
    let active = true
    api('/me/bookmarks')
      .then((data) => active && setState({ attempt, bookmarks: data.bookmarks, error: '' }))
      .catch((err) => active && setState({ attempt, bookmarks: [], error: err.message }))
    return () => {
      active = false
    }
  }, [attempt])

  if (state.attempt !== attempt) return <Loading />

  if (state.error) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="alert" className="m-0 rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">{state.error}</p>
        <button type="button" className={SECONDARY_BUTTON} onClick={() => setAttempt((n) => n + 1)}>Coba lagi</button>
      </div>
    )
  }

  const ordered = arrange(state.bookmarks)

  return (
    <section className="flex flex-col gap-6">
      <h2 className="m-0">Tersimpan</h2>

      {ordered.length === 0 ? (
        <EmptyState title="Belum ada kegiatan tersimpan">
          <Link to="/">Cari kegiatan di Beranda</Link>
        </EmptyState>
      ) : (
        <ul className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {ordered.map(({ activity, past }) => (
            // A card stays here after its bookmark is removed (the icon turns empty), so it can be saved again; it is gone on the next visit.
            <li key={activity.id} className="relative">
              {past && (
                <span className="absolute top-3 left-3 z-10 rounded-tag border border-hairline bg-surface px-2 py-0.5 text-xs font-medium text-fg-secondary">
                  Sudah lewat
                </span>
              )}
              <ActivityCard activity={activity} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
