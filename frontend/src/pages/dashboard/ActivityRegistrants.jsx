import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../../lib/api.js'
import EmptyState from '../../components/EmptyState.jsx'
import Loading from '../../components/Loading.jsx'
import { FIELD, SECONDARY_BUTTON } from '../../components/formClasses.js'

const STATUS_OPTIONS = [
  { value: 'PENDING', label: 'Menunggu' },
  { value: 'ACCEPTED', label: 'Diterima' },
  { value: 'REJECTED', label: 'Ditolak' },
]

function normalizeRegistration(item) {
  const user = item.user ?? {}
  return {
    id: item.id,
    name: item.name ?? user.name ?? '-',
    nrp: item.nrp ?? user.nrp ?? '-',
    department: item.department ?? user.department ?? user.departemen ?? '-',
    note: item.note ?? '',
    organizerNote: item.organizerNote ?? '',
    createdAt: item.createdAt ?? '',
    status: item.status ?? 'PENDING',
  }
}

function formatDateTime(value) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function ActivityRegistrants() {
  const { orgId, activityId } = useParams()

  const [registrations, setRegistrations] = useState([])
  const [drafts, setDrafts] = useState({})
  const [selectedIds, setSelectedIds] = useState([])
  const [bulkStatus, setBulkStatus] = useState('ACCEPTED')
  const [bulkNote, setBulkNote] = useState('')
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState(null)
  const [bulkSaving, setBulkSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  function applyRegistrationsList(rawList) {
    const normalized = rawList.map(normalizeRegistration)
    setRegistrations(normalized)
    const nextDrafts = {}
    for (const row of normalized) {
      nextDrafts[row.id] = {
        status: row.status,
        organizerNote: row.organizerNote,
      }
    }
    setDrafts(nextDrafts)
    setSelectedIds((prev) => prev.filter((id) => nextDrafts[id] !== undefined))
  }

  useEffect(() => {
    let active = true
    api(`/activities/${activityId}/registrations`)
      .then((data) => {
        if (!active) return
        applyRegistrationsList(data.registrations ?? [])
      })
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [activityId])

  const allSelected = useMemo(
    () => registrations.length > 0 && selectedIds.length === registrations.length,
    [registrations.length, selectedIds.length]
  )

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds([])
    } else {
      setSelectedIds(registrations.map((r) => r.id))
    }
  }

  function toggleSelectOne(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  function handleDraftChange(id, field, value) {
    setDrafts((prev) => ({
      ...prev,
      [id]: {
        status: prev[id]?.status ?? 'PENDING',
        organizerNote: prev[id]?.organizerNote ?? '',
        [field]: value,
      },
    }))
    setError('')
    setNotice('')
  }

  async function handleSaveSingle(regId) {
    const draft = drafts[regId]
    if (!draft) return

    setError('')
    setNotice('')
    setSavingId(regId)

    const payload = {
      status: draft.status,
      organizerNote: draft.organizerNote,
    }

    try {
      const data = await api(`/registrations/${regId}`, {
        method: 'PATCH',
        body: payload,
      })
      const updated = data.registration ? normalizeRegistration(data.registration) : null

      setRegistrations((prev) =>
        prev.map((row) =>
          row.id === regId
            ? updated ?? {
                ...row,
                status: payload.status,
                organizerNote: payload.organizerNote,
              }
            : row
        )
      )
      setNotice('Status dan catatan pendaftar berhasil disimpan.')
    } catch (err) {
      setError(err.message)
    } finally {
      setSavingId(null)
    }
  }

  async function handleBulkApply() {
    if (selectedIds.length === 0) return

    setError('')
    setNotice('')
    setBulkSaving(true)

    const payload = {
      status: bulkStatus,
      ...(bulkNote.trim() !== '' ? { organizerNote: bulkNote.trim() } : {}),
    }

    try {
      const results = await Promise.allSettled(
        selectedIds.map(async (id) => {
          const data = await api(`/registrations/${id}`, {
            method: 'PATCH',
            body: payload,
          })
          return {
            id,
            updated: data.registration ? normalizeRegistration(data.registration) : null,
          }
        })
      )

      const succeeded = results.filter((r) => r.status === 'fulfilled').map((r) => r.value)
      const failed = results.filter((r) => r.status === 'rejected')

      if (succeeded.length > 0) {
        const successMap = new Map(succeeded.map((item) => [item.id, item.updated]))
        setRegistrations((prev) =>
          prev.map((row) => {
            if (!successMap.has(row.id)) return row
            const fromApi = successMap.get(row.id)
            return (
              fromApi ?? {
                ...row,
                status: payload.status,
                organizerNote:
                  payload.organizerNote !== undefined ? payload.organizerNote : row.organizerNote,
              }
            )
          })
        )
        setDrafts((prev) => {
          const next = { ...prev }
          for (const id of successMap.keys()) {
            next[id] = {
              status: payload.status,
              organizerNote:
                payload.organizerNote !== undefined
                  ? payload.organizerNote
                  : next[id]?.organizerNote ?? '',
            }
          }
          return next
        })
      }

      if (failed.length > 0) {
        setError(failed[0].reason?.message || `Sebagian (${failed.length}) pembaruan gagal disimpan.`)
      } else {
        setNotice(`Berhasil memperbarui ${succeeded.length} pendaftar terpilih.`)
        setBulkNote('')
        setSelectedIds([])
      }
    } finally {
      setBulkSaving(false)
    }
  }

  if (loading) return <Loading />

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Link
            to={`/dashboard/penyelenggara/${orgId}`}
            className="text-sm text-fg-secondary no-underline hover:underline"
          >
            &larr; Kembali ke Penyelenggara
          </Link>
          <h2 className="m-0">Kelola Pendaftar Kegiatan</h2>
        </div>
        <span className="text-sm text-fg-secondary">Total: {registrations.length} pendaftar</span>
      </div>

      {error && (
        <p role="alert" className="m-0 rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}
      {notice && (
        <p className="m-0 rounded-control border border-hairline bg-surface px-3 py-2 text-sm">
          {notice}
        </p>
      )}

      {registrations.length === 0 ? (
        <EmptyState title="Belum ada pendaftar">
          Mahasiswa yang mendaftar ke kegiatan ini akan muncul di halaman ini.
        </EmptyState>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-hairline bg-surface p-4">
            <span className="text-sm">
              <strong>{selectedIds.length}</strong> pendaftar dipilih
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Status massal"
                value={bulkStatus}
                onChange={(e) => setBulkStatus(e.target.value)}
                className={FIELD}
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={bulkNote}
                onChange={(e) => setBulkNote(e.target.value)}
                placeholder="Catatan massal (opsional)"
                className={FIELD}
              />

              <button
                type="button"
                disabled={selectedIds.length === 0 || bulkSaving}
                onClick={handleBulkApply}
                className="button shrink-0"
              >
                {bulkSaving ? 'Menyimpan...' : 'Terapkan ke Terpilih'}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-card border border-hairline bg-surface">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-hairline">
                <tr>
                  <th className="p-3">
                    <input
                      type="checkbox"
                      aria-label="Pilih semua pendaftar"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                    />
                  </th>
                  <th className="p-3 font-medium">Nama</th>
                  <th className="p-3 font-medium">NRP</th>
                  <th className="p-3 font-medium">Departemen</th>
                  <th className="p-3 font-medium">Catatan Pendaftar</th>
                  <th className="p-3 font-medium">Catatan Penyelenggara</th>
                  <th className="p-3 font-medium">Waktu Daftar</th>
                  <th className="p-3 font-medium">Status</th>
                  <th className="p-3 font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {registrations.map((reg) => {
                  const draft = drafts[reg.id] ?? {
                    status: reg.status,
                    organizerNote: reg.organizerNote,
                  }
                  const isSavingRow = savingId === reg.id

                  return (
                    <tr key={reg.id} className="align-top">
                      <td className="p-3">
                        <input
                          type="checkbox"
                          aria-label={`Pilih ${reg.name}`}
                          checked={selectedIds.includes(reg.id)}
                          onChange={() => toggleSelectOne(reg.id)}
                        />
                      </td>
                      <td className="p-3 font-medium">{reg.name}</td>
                      <td className="p-3">{reg.nrp}</td>
                      <td className="p-3">{reg.department}</td>
                      <td className="p-3 min-w-[200px] whitespace-pre-line text-fg-secondary">
                        {reg.note || '-'}
                      </td>
                      <td className="p-3 min-w-[200px]">
                        <input
                          type="text"
                          aria-label={`Catatan untuk ${reg.name}`}
                          value={draft.organizerNote}
                          onChange={(e) =>
                            handleDraftChange(reg.id, 'organizerNote', e.target.value)
                          }
                          placeholder="Catatan penyelenggara"
                          className={FIELD}
                        />
                      </td>
                      <td className="p-3 whitespace-nowrap text-xs text-fg-secondary">
                        {formatDateTime(reg.createdAt)}
                      </td>
                      <td className="p-3">
                        <select
                          aria-label={`Status untuk ${reg.name}`}
                          value={draft.status}
                          onChange={(e) => handleDraftChange(reg.id, 'status', e.target.value)}
                          className={FIELD}
                        >
                          {STATUS_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-3 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={isSavingRow}
                          onClick={() => handleSaveSingle(reg.id)}
                          className={SECONDARY_BUTTON}
                        >
                          {isSavingRow ? 'Menyimpan...' : 'Simpan'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  )
}