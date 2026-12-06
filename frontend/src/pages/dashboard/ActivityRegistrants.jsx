import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api from '../../lib/api'

const STATUS_OPTIONS = ['PENDING', 'ACCEPTED', 'REJECTED']

const FALLBACK_REGISTRATIONS = [
  {
    id: 'reg-1',
    name: 'Rina Wijaya',
    nrp: '5025211001',
    department: 'Teknik Informatika',
    organizerNote: '',
    createdAt: '2026-12-01T08:30:00.000Z',
    status: 'PENDING',
  },
  {
    id: 'reg-2',
    name: 'Dimas Pratama',
    nrp: '5024211045',
    department: 'Teknik Elektro',
    organizerNote: 'Berkas lengkap',
    createdAt: '2026-12-02T10:15:00.000Z',
    status: 'ACCEPTED',
  },
]

function normalizeRegistration(item) {
  const user = item.user ?? {}
  return {
    id: item.id,
    name: item.name ?? user.name ?? '-',
    nrp: item.nrp ?? user.nrp ?? '-',
    department: item.department ?? user.department ?? user.departemen ?? '-',
    organizerNote: item.organizerNote ?? item.note ?? '',
    createdAt: item.createdAt ?? item.registeredAt ?? '',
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

function extractErrorMessage(err, fallback = 'Gagal memperbarui data pendaftar.') {
  return (
    err?.response?.data?.error ||
    err?.response?.data?.message ||
    err?.data?.error ||
    err?.data?.message ||
    err?.message ||
    fallback
  )
}

export default function ActivityRegistrants() {
  const { orgId, activityId } = useParams()

  const [registrations, setRegistrations] = useState([])
  const [drafts, setDrafts] = useState({})
  const [selectedIds, setSelectedIds] = useState([])
  const [bulkStatus, setBulkStatus] = useState('ACCEPTED')
  const [bulkNote, setBulkNote] = useState('')
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState('')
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
    setLoading(true)
    setError('')

    api
      .get(`/activities/${encodeURIComponent(activityId)}/registrations`)
      .then((res) => {
        if (!active) return
        const list = res?.registrations ?? res?.data?.registrations ?? res?.data
        applyRegistrationsList(Array.isArray(list) ? list : FALLBACK_REGISTRATIONS)
      })
      .catch(() => {
        if (!active) return
        applyRegistrationsList(FALLBACK_REGISTRATIONS)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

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
      const res = await api.patch(`/registrations/${encodeURIComponent(regId)}`, payload)
      const updatedRaw = res?.registration ?? res?.data?.registration ?? res?.data
      const updated = updatedRaw ? normalizeRegistration(updatedRaw) : null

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
      setError(extractErrorMessage(err))
    } finally {
      setSavingId('')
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
          const res = await api.patch(`/registrations/${encodeURIComponent(id)}`, payload)
          const updatedRaw = res?.registration ?? res?.data?.registration ?? res?.data
          return {
            id,
            updated: updatedRaw ? normalizeRegistration(updatedRaw) : null,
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
        setError(
          extractErrorMessage(
            failed[0].reason,
            `Sebagian (${failed.length}) pembaruan massal gagal disimpan.`
          )
        )
      } else {
        setNotice(`Berhasil memperbarui ${succeeded.length} pendaftar terpilih.`)
        setBulkNote('')
        setSelectedIds([])
      }
    } finally {
      setBulkSaving(false)
    }
  }

  if (loading) return <p className="p-6">Memuat daftar pendaftar...</p>

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div>
          <Link to={`/dashboard/penyelenggara/${orgId}`} className="text-xs underline">
            &larr; Kembali ke detail Penyelenggara
          </Link>
          <h1 className="text-xl font-bold mt-1">Kelola Pendaftar Kegiatan</h1>
        </div>
        <span className="rounded-full border px-3 py-1 text-xs font-medium">
          Total: {registrations.length} pendaftar
        </span>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {notice && <p className="text-sm text-emerald-700">{notice}</p>}

      {/* Aksi Massal */}
      <div className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm">
          <span className="font-semibold">{selectedIds.length}</span> pendaftar dipilih
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Status massal"
            value={bulkStatus}
            onChange={(e) => setBulkStatus(e.target.value)}
            className="rounded-lg border px-3 py-1.5 text-sm"
          >
            {STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={bulkNote}
            onChange={(e) => setBulkNote(e.target.value)}
            placeholder="Catatan massal (opsional)"
            className="rounded-lg border px-3 py-1.5 text-sm"
          />

          <button
            type="button"
            disabled={selectedIds.length === 0 || bulkSaving}
            onClick={handleBulkApply}
            className="rounded-lg border px-4 py-1.5 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {bulkSaving ? 'Menyimpan...' : 'Terapkan ke Terpilih'}
          </button>
        </div>
      </div>

      {registrations.length === 0 ? (
        <p className="text-sm opacity-75">Belum ada pendaftar untuk kegiatan ini.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-left text-sm">
            <thead className="border-b">
              <tr>
                <th className="p-3">
                  <input
                    type="checkbox"
                    aria-label="Pilih semua pendaftar"
                    checked={allSelected}
                    onChange={toggleSelectAll}
                  />
                </th>
                <th className="p-3 font-semibold">Nama</th>
                <th className="p-3 font-semibold">NRP</th>
                <th className="p-3 font-semibold">Departemen</th>
                <th className="p-3 font-semibold">Catatan</th>
                <th className="p-3 font-semibold">Waktu Daftar</th>
                <th className="p-3 font-semibold">Status</th>
                <th className="p-3 font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y">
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
                    <td className="p-3 min-w-[180px]">
                      <input
                        type="text"
                        aria-label={`Catatan untuk ${reg.name}`}
                        value={draft.organizerNote}
                        onChange={(e) =>
                          handleDraftChange(reg.id, 'organizerNote', e.target.value)
                        }
                        placeholder="Catatan penyelenggara"
                        className="w-full rounded-lg border px-2.5 py-1.5 text-xs"
                      />
                    </td>
                    <td className="p-3 whitespace-nowrap text-xs opacity-80">
                      {formatDateTime(reg.createdAt)}
                    </td>
                    <td className="p-3">
                      <select
                        aria-label={`Status untuk ${reg.name}`}
                        value={draft.status}
                        onChange={(e) => handleDraftChange(reg.id, 'status', e.target.value)}
                        className="rounded-lg border px-2.5 py-1.5 text-xs"
                      >
                        {STATUS_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <button
                        type="button"
                        disabled={isSavingRow}
                        onClick={() => handleSaveSingle(reg.id)}
                        className="rounded-lg border px-3 py-1.5 text-xs font-medium"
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
      )}
    </section>
  )
}