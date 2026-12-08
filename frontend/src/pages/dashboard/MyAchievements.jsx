import { useEffect, useState } from 'react'
import { api } from '../../lib/api.js'
import EmptyState from '../../components/EmptyState.jsx'
import Loading from '../../components/Loading.jsx'
import { FIELD, SECONDARY_BUTTON } from '../../components/formClasses.js'

const LEVEL_OPTIONS = [
  { value: 'REGIONAL', label: 'Regional / Provinsi' },
  { value: 'NATIONAL', label: 'Nasional' },
  { value: 'INTERNATIONAL', label: 'Internasional' },
  { value: 'UNIVERSITY', label: 'Universitas / Lokal' },
]

const STATUS_META = {
  PENDING: {
    label: 'Menunggu',
    badgeClass: 'border border-hairline bg-surface text-fg-secondary',
  },
  VERIFIED: {
    label: 'Terverifikasi',
    badgeClass: 'border border-hairline bg-surface font-medium',
  },
  REJECTED: {
    label: 'Ditolak',
    badgeClass: 'bg-danger-soft text-danger font-medium',
  },
}

const INITIAL_FORM = {
  title: '',
  competitionName: '',
  competitionOrganizer: '',
  level: 'NATIONAL',
  rank: '',
  date: '',
  description: '',
  photoUrl: '',
  certificateUrl: '',
}

function isValidHttpUrl(value) {
  if (!value || !String(value).trim()) return true
  try {
    const parsed = new URL(String(value).trim())
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

function toDateInputValue(value) {
  if (!value) return ''
  const str = String(value)
  return str.length >= 10 ? str.slice(0, 10) : str
}

function formatDate(value) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export default function MyAchievements() {
  const [achievements, setAchievements] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [formData, setFormData] = useState(INITIAL_FORM)
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let active = true
    api('/me/achievements')
      .then((data) => {
        if (!active) return
        setAchievements(data.achievements ?? [])
      })
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [])

  function openCreateForm() {
    setEditingId(null)
    setFormData(INITIAL_FORM)
    setFormError('')
    setNotice('')
    setFormOpen(true)
  }

  function openResubmitForm(item) {
    setEditingId(item.id)
    setFormData({
      title: item.title ?? '',
      competitionName: item.competitionName ?? '',
      competitionOrganizer: item.competitionOrganizer ?? '',
      level: item.level ?? 'NATIONAL',
      rank: item.rank ?? '',
      date: toDateInputValue(item.date ?? item.achievedAt),
      description: item.description ?? '',
      photoUrl: item.photoUrl ?? '',
      certificateUrl: item.certificateUrl ?? '',
    })
    setFormError('')
    setNotice('')
    setFormOpen(true)
  }

  function closeForm() {
    setFormOpen(false)
    setEditingId(null)
    setFormData(INITIAL_FORM)
    setFormError('')
  }

  function handleChange(e) {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    setFormError('')
  }

  function validateForm() {
    if (!formData.title.trim()) return 'Judul prestasi wajib diisi'
    if (!formData.competitionName.trim()) return 'Nama lomba wajib diisi'
    if (!formData.competitionOrganizer.trim()) return 'Penyelenggara lomba wajib diisi'
    if (!formData.rank.trim()) return 'Peringkat wajib diisi'
    if (!formData.date) return 'Tanggal prestasi wajib diisi'
    if (!isValidHttpUrl(formData.photoUrl)) {
      return 'URL foto harus menggunakan format http:// atau https://'
    }
    if (!formData.certificateUrl.trim()) return 'URL sertifikat wajib diisi'
    if (!isValidHttpUrl(formData.certificateUrl)) {
      return 'URL sertifikat harus menggunakan format http:// atau https://'
    }
    return ''
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setFormError('')
    setNotice('')

    const validationError = validateForm()
    if (validationError) {
      setFormError(validationError)
      return
    }

    const payload = {
      title: formData.title.trim(),
      competitionName: formData.competitionName.trim(),
      competitionOrganizer: formData.competitionOrganizer.trim(),
      level: formData.level,
      rank: formData.rank.trim(),
      date: formData.date,
      description: formData.description.trim() || null,
      photoUrl: formData.photoUrl.trim() || null,
      certificateUrl: formData.certificateUrl.trim(),
    }

    setSubmitting(true)
    try {
      if (editingId) {
        const data = await api(`/achievements/${editingId}`, {
          method: 'PUT',
          body: payload,
        })
        const updated = data.achievement ?? {
          id: editingId,
          ...payload,
          status: 'PENDING',
          rejectionReason: null,
        }
        setAchievements((prev) =>
          prev.map((item) => (item.id === editingId ? updated : item))
        )
        setNotice('Prestasi berhasil diperbarui dan diajukan ulang.')
      } else {
        const data = await api('/achievements', {
          method: 'POST',
          body: payload,
        })
        const created = data.achievement ?? {
          id: Date.now(),
          ...payload,
          status: 'PENDING',
        }
        setAchievements((prev) => [created, ...prev])
        setNotice('Prestasi berhasil diajukan dan menunggu verifikasi.')
      }
      closeForm()
    } catch (err) {
      setFormError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <Loading />

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0">Prestasi Saya</h2>
        {!formOpen && (
          <button type="button" className="button" onClick={openCreateForm}>
            Ajukan Prestasi
          </button>
        )}
      </div>

      {notice && (
        <p className="m-0 rounded-control border border-hairline bg-surface px-3 py-2 text-sm">
          {notice}
        </p>
      )}

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-4 rounded-card border border-hairline bg-surface p-4"
        >
          <h3 className="m-0 text-base">
            {editingId ? 'Edit & Ajukan Ulang Prestasi' : 'Ajukan Prestasi Baru'}
          </h3>

          {formError && (
            <p role="alert" className="m-0 rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
              {formError}
            </p>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              <span>Judul Prestasi *</span>
              <input
                type="text"
                name="title"
                value={formData.title}
                onChange={handleChange}
                placeholder="Contoh: Juara 1 Lomba Web Design"
                className={FIELD}
              />
            </label>

            <label className="flex flex-col gap-1 text-sm">
              <span>Nama Lomba *</span>
              <input
                type="text"
                name="competitionName"
                value={formData.competitionName}
                onChange={handleChange}
                placeholder="Contoh: GEMASTIK XVII"
                className={FIELD}
              />
            </label>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              <span>Penyelenggara Lomba *</span>
              <input
                type="text"
                name="competitionOrganizer"
                value={formData.competitionOrganizer}
                onChange={handleChange}
                placeholder="Contoh: Kemendikbudristek"
                className={FIELD}
              />
            </label>

            <label className="flex flex-col gap-1 text-sm">
              <span>Tingkat *</span>
              <select
                name="level"
                value={formData.level}
                onChange={handleChange}
                className={FIELD}
              >
                {LEVEL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              <span>Peringkat *</span>
              <input
                type="text"
                name="rank"
                value={formData.rank}
                onChange={handleChange}
                placeholder="Contoh: Juara 1 / Finalis / Best Paper"
                className={FIELD}
              />
            </label>

            <label className="flex flex-col gap-1 text-sm">
              <span>Tanggal *</span>
              <input
                type="date"
                name="date"
                value={formData.date}
                onChange={handleChange}
                className={FIELD}
              />
            </label>
          </div>

          <label className="flex flex-col gap-1 text-sm">
            <span>Deskripsi</span>
            <textarea
              name="description"
              rows={3}
              value={formData.description}
              onChange={handleChange}
              placeholder="Ceritakan singkat tentang kompetisi atau kontribusi tim"
              className={FIELD}
            />
          </label>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              <span>URL Foto</span>
              <input
                type="url"
                name="photoUrl"
                value={formData.photoUrl}
                onChange={handleChange}
                placeholder="https://..."
                className={FIELD}
              />
            </label>

            <label className="flex flex-col gap-1 text-sm">
              <span>URL Sertifikat *</span>
              <input
                type="url"
                name="certificateUrl"
                value={formData.certificateUrl}
                onChange={handleChange}
                placeholder="https://..."
                className={FIELD}
              />
            </label>
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={closeForm} className={SECONDARY_BUTTON}>
              Batal
            </button>
            <button type="submit" disabled={submitting} className="button">
              {submitting
                ? 'Menyimpan...'
                : editingId
                  ? 'Ajukan Ulang'
                  : 'Kirim Pengajuan'}
            </button>
          </div>
        </form>
      )}

      {error ? (
        <p role="alert" className="m-0 rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
          {error}
        </p>
      ) : achievements.length === 0 ? (
        <EmptyState title="Belum ada prestasi diajukan">
          Klik tombol &ldquo;Ajukan Prestasi&rdquo; untuk menambahkan capaian lombamu.
        </EmptyState>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-4 p-0">
          {achievements.map((item) => {
            const statusInfo = STATUS_META[item.status] ?? STATUS_META.PENDING
            const rejectionReason = item.rejectionReason ?? item.reason ?? item.adminNote

            return (
              <li
                key={item.id}
                className="flex flex-col gap-3 rounded-card border border-hairline bg-surface p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-col gap-1">
                    <h3 className="m-0 text-base">{item.title}</h3>
                    <p className="m-0 text-sm text-fg-secondary">
                      {[item.competitionName, item.competitionOrganizer].filter(Boolean).join(' · ')}
                    </p>
                    <p className="m-0 text-xs text-fg-secondary">
                      {[item.rank, item.level, formatDate(item.date ?? item.achievedAt)]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>

                  <span className={`rounded-control px-2.5 py-1 text-xs ${statusInfo.badgeClass}`}>
                    {statusInfo.label}
                  </span>
                </div>

                {item.description && (
                  <p className="m-0 text-sm text-fg-secondary">{item.description}</p>
                )}

                {item.status === 'REJECTED' && rejectionReason && (
                  <p role="alert" className="m-0 rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
                    Alasan ditolak: {rejectionReason}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    {item.photoUrl && (
                      <a href={item.photoUrl} target="_blank" rel="noreferrer" className="underline">
                        Lihat Foto
                      </a>
                    )}
                    {item.certificateUrl && (
                      <a
                        href={item.certificateUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="underline"
                      >
                        Lihat Sertifikat
                      </a>
                    )}
                  </div>

                  {item.status === 'REJECTED' && (
                    <button
                      type="button"
                      onClick={() => openResubmitForm(item)}
                      className={SECONDARY_BUTTON}
                    >
                      Edit &amp; Ajukan Ulang
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}