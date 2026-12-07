import { useEffect, useState } from 'react'
import EmptyState from '../../components/EmptyState.jsx'
import { FIELD, LABEL, SECONDARY_BUTTON } from '../../components/formClasses.js'
import Loading from '../../components/Loading.jsx'
import StatusBadge from '../../components/StatusBadge.jsx'
import { api } from '../../lib/api.js'
import { formatDateRange } from '../../lib/format.js'

const STATUS_FILTERS = [
  ['', 'Semua status'],
  ['active', 'Aktif'],
  ['inactive', 'Nonaktif'],
]
const SEARCH_DELAY_MS = 300

function UserItem({ user, confirming, busy, onAsk, onCancelAsk, onChange }) {
  const details = [
    `NRP ${user.nrp}`,
    user.department,
    user.batchYear && `Angkatan ${user.batchYear}`,
    `Bergabung ${formatDateRange(user.createdAt)}`,
  ].filter(Boolean)

  return (
    <li className="flex flex-col gap-3 rounded-card border border-hairline bg-surface p-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-fg">{user.name}</span>
          {user.role === 'ADMIN' && <StatusBadge status="ADMIN" />}
          <StatusBadge status={user.isActive ? 'ACTIVE' : 'INACTIVE'} />
        </div>
        <p className="m-0 text-sm break-all text-fg-secondary">{user.email}</p>
        <p className="m-0 text-[13px] text-fg-muted tabular-nums">{details.join(' · ')}</p>
      </div>

      {/* Admin accounts are seeded and cannot be changed here (the API refuses it too) */}
      {user.role !== 'ADMIN' && (
        <div className="flex flex-wrap items-center gap-2">
          {!user.isActive && (
            <button type="button" className={SECONDARY_BUTTON} disabled={busy} onClick={() => onChange(user, true)}>
              {busy ? 'Memproses...' : 'Aktifkan'}
            </button>
          )}
          {user.isActive && !confirming && (
            <button type="button" className={SECONDARY_BUTTON} onClick={() => onAsk(user.id)}>Nonaktifkan</button>
          )}
          {user.isActive && confirming && (
            <>
              <span className="text-sm text-fg-secondary">Nonaktifkan akun ini?</span>
              <button type="button" className={SECONDARY_BUTTON} disabled={busy} onClick={onCancelAsk}>Batal</button>
              <button type="button" className={SECONDARY_BUTTON} disabled={busy} onClick={() => onChange(user, false)}>
                {busy ? 'Memproses...' : 'Ya, nonaktifkan'}
              </button>
            </>
          )}
        </div>
      )}
    </li>
  )
}

export default function Users() {
  const [searchText, setSearchText] = useState('')
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [reload, setReload] = useState(0)
  // what was loaded, and for which search: when the search, filter, page or reload counter changes the key no longer matches,
  // so the list shows "loading" without any setState inside the effect
  const key = `${q}|${status}|${page}|${reload}`
  const [data, setData] = useState({ key: null, items: [], pagination: null, error: '' })

  const [confirmingId, setConfirmingId] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')

  // wait for a pause in typing before asking the server; a new search starts at page 1
  useEffect(() => {
    const timer = setTimeout(() => {
      setQ(searchText.trim())
      setPage(1)
    }, SEARCH_DELAY_MS)
    return () => clearTimeout(timer)
  }, [searchText])

  useEffect(() => {
    let active = true // a slow answer to an older search must not replace the newer one
    const params = new URLSearchParams()
    if (q) params.set('q', q)
    if (status) params.set('status', status)
    if (page > 1) params.set('page', String(page))
    const query = params.toString()
    api(`/admin/users${query ? `?${query}` : ''}`)
      .then((result) => active && setData({ key, items: result.items, pagination: result.pagination, error: '' }))
      .catch((err) => active && setData({ key, items: [], pagination: null, error: err.message }))
    return () => {
      active = false
    }
  }, [key, q, status, page])

  async function changeActive(user, isActive) {
    setActionError('')
    setNotice('')
    setBusyId(user.id)
    try {
      const result = await api(`/admin/users/${user.id}`, { method: 'PATCH', body: { isActive } })
      // update the row in place: it stays visible even if it no longer matches the status filter, so the change can be undone
      setData((d) => ({ ...d, items: d.items.map((u) => (u.id === user.id ? result.user : u)) }))
      setConfirmingId(null)
      setNotice(`Akun ${user.name} ${isActive ? 'diaktifkan' : 'dinonaktifkan'}`)
    } catch (err) {
      setActionError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  const loading = data.key !== key
  const { items, pagination } = data
  const filtered = Boolean(q || status)

  return (
    <section className="flex flex-col gap-6">
      <div>
        <h2 className="m-0">Pengguna</h2>
        <p className="m-0 mt-1 text-fg-secondary">
          Nonaktifkan akun yang bermasalah. Akun yang dinonaktifkan langsung keluar dan tidak bisa login sampai diaktifkan kembali.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label htmlFor="user-search" className={LABEL}>Cari nama, email, atau NRP</label>
          <input id="user-search" type="search" className={FIELD} value={searchText} onChange={(e) => setSearchText(e.target.value)} />
        </div>
        <div>
          <label htmlFor="user-status" className={LABEL}>Status</label>
          <select
            id="user-status"
            className={FIELD}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value)
              setPage(1)
            }}
          >
            {STATUS_FILTERS.map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>
      </div>

      {notice && <p role="status" className="m-0 rounded-control bg-success-soft px-3 py-2 text-sm text-success">{notice}</p>}
      {actionError && <p role="alert" className="m-0 rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">{actionError}</p>}

      {data.key === null || (loading && data.error) ? (
        <Loading />
      ) : data.error && !loading ? (
        <div className="flex flex-col items-start gap-3">
          <p role="alert" className="m-0 rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">{data.error}</p>
          <button type="button" className={SECONDARY_BUTTON} onClick={() => setReload((n) => n + 1)}>Coba lagi</button>
        </div>
      ) : (
        // while a new search is loading the old rows stay, dimmed, instead of flashing away
        <div aria-busy={loading} className={loading ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
          {items.length === 0 ? (
            <EmptyState title="Tidak ada pengguna ditemukan">
              {filtered ? 'Coba kata kunci lain atau ubah filter status.' : 'Belum ada pengguna terdaftar.'}
            </EmptyState>
          ) : (
            <div className="flex flex-col gap-4">
              <p className="m-0 text-sm text-fg-secondary tabular-nums">Menampilkan {pagination.total} pengguna</p>
              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {items.map((user) => (
                  <UserItem
                    key={user.id}
                    user={user}
                    confirming={confirmingId === user.id}
                    busy={busyId === user.id}
                    onAsk={setConfirmingId}
                    onCancelAsk={() => setConfirmingId(null)}
                    onChange={changeActive}
                  />
                ))}
              </ul>
              {pagination.totalPages > 1 && (
                <nav aria-label="Navigasi halaman" className="flex items-center justify-center gap-3 pt-2">
                  <button type="button" className={SECONDARY_BUTTON} disabled={pagination.page <= 1} onClick={() => setPage(pagination.page - 1)}>
                    Sebelumnya
                  </button>
                  <span className="text-sm text-fg-secondary tabular-nums">
                    Halaman {pagination.page} dari {pagination.totalPages}
                  </span>
                  <button type="button" className={SECONDARY_BUTTON} disabled={pagination.page >= pagination.totalPages} onClick={() => setPage(pagination.page + 1)}>
                    Berikutnya
                  </button>
                </nav>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
