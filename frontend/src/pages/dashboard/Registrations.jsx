import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import EmptyState from '../../components/EmptyState.jsx'
import { FIELD, LABEL, SECONDARY_BUTTON } from '../../components/formClasses.js'
import LinkedText from '../../components/LinkedText.jsx'
import Loading from '../../components/Loading.jsx'
import StatusBadge from '../../components/StatusBadge.jsx'
import { api } from '../../lib/api.js'
import { isActivityPast } from '../../lib/activityTime.js'
import { CATEGORIES } from '../../lib/categories.js'
import { formatDateRange } from '../../lib/format.js'

// RegistrationStatus in the order of the flow in Brief §4.5 (labels match StatusBadge)
const STATUS_OPTIONS = [
  ['PENDING', 'Menunggu'],
  ['ACCEPTED', 'Diterima'],
  ['REJECTED', 'Ditolak'],
  ['COMPLETED', 'Selesai'],
  ['CANCELLED', 'Dibatalkan'],
]
// these statuses are final, so the registration belongs to Riwayat even if the activity is still ahead
const FINAL_STATUSES = ['REJECTED', 'CANCELLED', 'COMPLETED']

const isHistory = (registration) => FINAL_STATUSES.includes(registration.status) || isActivityPast(registration.activity)
const startTime = (registration) => new Date(registration.activity.startDate).getTime()

function RegistrationItem({ registration }) {
  const { activity, status, note, organizerNote, createdAt } = registration
  const category = CATEGORIES.find((c) => c.value === activity.category)

  return (
    <li className="flex flex-col gap-3 rounded-card border border-hairline bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <Link to={`/kegiatan/${activity.id}`} className="font-medium">{activity.title}</Link>
          <p className="m-0 text-[13px] text-fg-muted">
            {category?.label}
            {activity.organization && (
              <>
                {category && ' · '}
                <Link to={`/penyelenggara/${activity.organization.slug}`}>{activity.organization.name}</Link>
              </>
            )}
          </p>
        </div>
        <StatusBadge status={status} />
      </div>

      <p className="m-0 text-[13px] text-fg-muted tabular-nums">
        {formatDateRange(activity.startDate, activity.endDate)}
        {activity.location && ` · ${activity.location}`}
        {` · Didaftarkan ${formatDateRange(createdAt)}`}
      </p>

      {note && (
        <p className="m-0 text-sm text-fg-secondary break-words whitespace-pre-line">
          <span className="font-medium text-fg">Catatanmu: </span>
          {note}
        </p>
      )}

      {organizerNote && (
        <div className="rounded-control bg-raised p-3 text-sm">
          <p className="m-0 mb-1 font-medium text-fg">Catatan Penyelenggara</p>
          <p className="m-0 text-fg-secondary break-words whitespace-pre-line">
            <LinkedText text={organizerNote} />
          </p>
        </div>
      )}
    </li>
  )
}

function Section({ title, registrations, emptyText }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="m-0 text-base">
        {title} <span className="font-normal text-fg-muted tabular-nums">{registrations.length}</span>
      </h3>
      {registrations.length === 0 ? (
        <p className="m-0 text-fg-muted">{emptyText}</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {registrations.map((registration) => (
            <RegistrationItem key={registration.id} registration={registration} />
          ))}
        </ul>
      )}
    </section>
  )
}

export default function Registrations() {
  const [attempt, setAttempt] = useState(0)
  // which attempt the data belongs to: a retry changes `attempt`, so the page shows "loading" again without a setState in the effect
  const [state, setState] = useState({ attempt: null, registrations: [], error: '' })
  const [status, setStatus] = useState('')

  useEffect(() => {
    let active = true
    api('/me/registrations')
      .then((data) => active && setState({ attempt, registrations: data.registrations, error: '' }))
      .catch((err) => active && setState({ attempt, registrations: [], error: err.message }))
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

  const { registrations } = state
  // everything is loaded once, so switching the filter is instant and the counts below are exact
  const visible = status ? registrations.filter((r) => r.status === status) : registrations
  const upcoming = visible.filter((r) => !isHistory(r)).sort((a, b) => startTime(a) - startTime(b))
  const history = visible.filter(isHistory)
  const countOf = (value) => registrations.filter((r) => r.status === value).length

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="m-0">Pendaftaran Saya</h2>
        {registrations.length > 0 && (
          <div className="w-full sm:w-56">
            <label htmlFor="registration-status" className={LABEL}>Status</label>
            <select id="registration-status" className={FIELD} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">Semua status ({registrations.length})</option>
              {STATUS_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>{label} ({countOf(value)})</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {registrations.length === 0 ? (
        <EmptyState title="Kamu belum mendaftar kegiatan apa pun">
          <Link to="/">Cari kegiatan di Beranda</Link>
        </EmptyState>
      ) : visible.length === 0 ? (
        <EmptyState title="Tidak ada pendaftaran dengan status ini">
          <button type="button" className={SECONDARY_BUTTON} onClick={() => setStatus('')}>Tampilkan semua</button>
        </EmptyState>
      ) : (
        <>
          <Section title="Akan datang" registrations={upcoming} emptyText="Tidak ada pendaftaran yang akan datang" />
          <Section title="Riwayat" registrations={history} emptyText="Belum ada riwayat pendaftaran" />
        </>
      )}
    </section>
  )
}
