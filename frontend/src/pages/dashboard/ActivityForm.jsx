import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import api from '../../lib/api'
import { CATEGORIES } from '../../lib/categories'

const CATEGORY_OPTIONS =
  Array.isArray(CATEGORIES) && CATEGORIES.length > 0
    ? CATEGORIES
    : [
        { slug: 'event', value: 'EVENT', label: 'Event' },
        { slug: 'beasiswa', value: 'SCHOLARSHIP', label: 'Beasiswa' },
        { slug: 'seminar', value: 'SEMINAR', label: 'Seminar' },
        { slug: 'lomba', value: 'COMPETITION', label: 'Lomba' },
      ]

const FALLBACK_ACTIVITY = {
  id: 'act-1',
  title: 'Seminar Nasional Teknologi',
  category: 'SEMINAR',
  posterUrl: 'https://example.com/poster-seminar.png',
  summary: 'Seminar teknologi informasi untuk mahasiswa.',
  description: 'Pembahasan mendalam mengenai arsitektur web modern dan AI.',
  requirements: 'Mahasiswa aktif S1/D3/D4.',
  startDate: '2026-12-20',
  endDate: '2026-12-20',
  location: 'Auditorium Utama / Zoom',
  registrationEnabled: true,
  registrationClosed: false,
  registrationDeadline: '2026-12-18',
  quota: 150,
  externalUrl: 'https://example.com/pendaftaran',
  contact: 'panitia@its.ac.id',
  registrantsCount: 0,
}

const INITIAL_FORM = {
  title: '',
  category: CATEGORY_OPTIONS[0]?.value || CATEGORY_OPTIONS[0]?.slug || 'EVENT',
  posterUrl: '',
  summary: '',
  description: '',
  requirements: '',
  startDate: '',
  endDate: '',
  location: '',
  registrationEnabled: true,
  registrationClosed: false,
  registrationDeadline: '',
  quota: '',
  externalUrl: '',
  contact: '',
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

export default function ActivityForm() {
  const { orgId, activityId } = useParams()
  const navigate = useNavigate()
  const isEdit = Boolean(activityId)

  const [formData, setFormData] = useState(INITIAL_FORM)
  const [loading, setLoading] = useState(isEdit)
  const [submitting, setSubmitting] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [togglingClose, setTogglingClose] = useState(false)
  const [error, setError] = useState('')
  const [apiMessage, setApiMessage] = useState('')
  const [registrantsCount, setRegistrantsCount] = useState(0)

  useEffect(() => {
    if (!isEdit) {
      setFormData(INITIAL_FORM)
      setRegistrantsCount(0)
      setLoading(false)
      return
    }

    let active = true
    setLoading(true)
    setError('')

    api
      .get(`/activities/${encodeURIComponent(activityId)}`)
      .then((res) => {
        if (!active) return
        const act = res?.activity ?? res?.data?.activity ?? res?.data ?? FALLBACK_ACTIVITY
        const count =
          act?.registrantsCount ??
          act?._count?.registrations ??
          (Array.isArray(act?.registrations) ? act.registrations.length : 0)

        setRegistrantsCount(Number(count) || 0)
        setFormData({
          title: act.title || '',
          category: act.category || INITIAL_FORM.category,
          posterUrl: act.posterUrl || '',
          summary: act.summary || '',
          description: act.description || '',
          requirements: act.requirements || '',
          startDate: toDateInputValue(act.startDate),
          endDate: toDateInputValue(act.endDate),
          location: act.location || '',
          registrationEnabled: Boolean(act.registrationEnabled),
          registrationClosed: Boolean(act.registrationClosed),
          registrationDeadline: toDateInputValue(act.registrationDeadline),
          quota: act.quota !== null && act.quota !== undefined ? String(act.quota) : '',
          externalUrl: act.externalUrl || '',
          contact: act.contact || '',
        })
      })
      .catch(() => {
        if (!active) return
        setRegistrantsCount(FALLBACK_ACTIVITY.registrantsCount)
        setFormData({
          ...FALLBACK_ACTIVITY,
          startDate: toDateInputValue(FALLBACK_ACTIVITY.startDate),
          endDate: toDateInputValue(FALLBACK_ACTIVITY.endDate),
          registrationDeadline: toDateInputValue(FALLBACK_ACTIVITY.registrationDeadline),
          quota: String(FALLBACK_ACTIVITY.quota),
        })
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [activityId, isEdit])

  function handleChange(e) {
    const { name, type, value, checked } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }))
    setError('')
    setApiMessage('')
  }

  function validateForm() {
    if (!formData.title.trim()) {
      return 'Judul kegiatan wajib diisi.'
    }

    if (!isValidHttpUrl(formData.posterUrl)) {
      return 'URL poster harus menggunakan format http:// atau https://.'
    }

    if (!isValidHttpUrl(formData.externalUrl)) {
      return 'Tautan eksternal harus menggunakan format http:// atau https://.'
    }

    if (formData.startDate && formData.endDate) {
      if (new Date(formData.endDate) < new Date(formData.startDate)) {
        return 'Tanggal selesai harus lebih besar atau sama dengan tanggal mulai.'
      }
    }

    if (formData.registrationDeadline && formData.startDate) {
      if (new Date(formData.registrationDeadline) > new Date(formData.startDate)) {
        return 'Deadline pendaftaran harus lebih kecil atau sama dengan tanggal mulai.'
      }
    }

    if (formData.quota !== '' && Number(formData.quota) < 0) {
      return 'Kuota tidak boleh bernilai negatif.'
    }

    return ''
  }

  function buildPayload() {
    return {
      organizationId: orgId,
      title: formData.title.trim(),
      category: formData.category,
      posterUrl: formData.posterUrl.trim() || null,
      summary: formData.summary.trim(),
      description: formData.description.trim(),
      requirements: formData.requirements.trim() || null,
      startDate: formData.startDate || null,
      endDate: formData.endDate || null,
      location: formData.location.trim(),
      registrationEnabled: Boolean(formData.registrationEnabled),
      registrationClosed: Boolean(formData.registrationClosed),
      registrationDeadline: formData.registrationDeadline || null,
      quota: formData.quota === '' ? null : Number(formData.quota),
      externalUrl: formData.externalUrl.trim() || null,
      contact: formData.contact.trim(),
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setApiMessage('')

    const validationError = validateForm()
    if (validationError) {
      setError(validationError)
      return
    }

    const payload = buildPayload()
    console.log(isEdit ? 'Submit edit kegiatan:' : 'Submit buat kegiatan:', payload)

    setSubmitting(true)
    try {
      if (isEdit) {
        await api.put(`/activities/${encodeURIComponent(activityId)}`, payload)
      } else {
        await api.post(`/organizations/${encodeURIComponent(orgId)}/activities`, payload)
      }
      navigate(`/dashboard/penyelenggara/${orgId}`)
    } catch (err) {
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        'API belum tersedia atau gagal menyimpan; data form sudah di-log ke console.'
      setApiMessage(msg)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleCloseRegistration() {
    if (!isEdit) return
    setError('')
    setApiMessage('')
    const nextClosed = !formData.registrationClosed

    setTogglingClose(true)
    try {
      await api.patch(`/activities/${encodeURIComponent(activityId)}`, {
        registrationClosed: nextClosed,
      })
      setFormData((prev) => ({ ...prev, registrationClosed: nextClosed }))
      setApiMessage(
        nextClosed ? 'Pendaftaran kegiatan ditutup.' : 'Pendaftaran kegiatan dibuka kembali.'
      )
    } catch (err) {
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        'Gagal memperbarui status pendaftaran.'
      setApiMessage(msg)
    } finally {
      setTogglingClose(false)
    }
  }

  async function handleDelete() {
    if (!isEdit || registrantsCount > 0) return
    setError('')
    setApiMessage('')

    setDeleting(true)
    try {
      await api.delete(`/activities/${encodeURIComponent(activityId)}`)
      navigate(`/dashboard/penyelenggara/${orgId}`)
    } catch (err) {
      const msg =
        err?.response?.data?.error ||
        err?.response?.data?.message ||
        err?.message ||
        'Gagal menghapus kegiatan.'
      setApiMessage(msg)
    } finally {
      setDeleting(false)
    }
  }

  if (loading) return <p className="p-6">Memuat form kegiatan...</p>

  const hasRegistrants = registrantsCount > 0

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div>
          <Link to={`/dashboard/penyelenggara/${orgId}`} className="text-xs underline">
            &larr; Kembali ke detail Penyelenggara
          </Link>
          <h1 className="text-xl font-bold mt-1">
            {isEdit ? 'Edit Kegiatan' : 'Buat Kegiatan Baru'}
          </h1>
        </div>

        {isEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCloseRegistration}
              disabled={togglingClose}
              className="rounded-lg border px-3.5 py-2 text-sm font-medium"
            >
              {togglingClose
                ? 'Memproses...'
                : formData.registrationClosed
                  ? 'Buka Pendaftaran'
                  : 'Tutup Pendaftaran'}
            </button>

            <button
              type="button"
              onClick={handleDelete}
              disabled={hasRegistrants || deleting}
              title={
                hasRegistrants
                  ? 'Kegiatan tidak dapat dihapus karena sudah ada pendaftar.'
                  : 'Hapus kegiatan'
              }
              className="rounded-lg border px-3.5 py-2 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {deleting ? 'Menghapus...' : 'Hapus'}
            </button>
          </div>
        )}
      </div>

      {isEdit && hasRegistrants && (
        <p className="text-xs opacity-75">
          Tombol Hapus dinonaktifkan karena sudah ada {registrantsCount} pendaftar.
        </p>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
      {apiMessage && <p className="text-sm">{apiMessage}</p>}

      <form onSubmit={handleSubmit} className="space-y-5 rounded-xl border p-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label htmlFor="title" className="block text-sm font-medium">
              Judul Kegiatan *
            </label>
            <input
              id="title"
              name="title"
              type="text"
              value={formData.title}
              onChange={handleChange}
              placeholder="Judul kegiatan"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="category" className="block text-sm font-medium">
              Kategori
            </label>
            <select
              id="category"
              name="category"
              value={formData.category}
              onChange={handleChange}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            >
              {CATEGORY_OPTIONS.map((cat) => {
                const optValue = cat.value ?? cat.slug
                return (
                  <option key={optValue} value={optValue}>
                    {cat.label}
                  </option>
                )
              })}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label htmlFor="posterUrl" className="block text-sm font-medium">
              URL Poster
            </label>
            <input
              id="posterUrl"
              name="posterUrl"
              type="url"
              value={formData.posterUrl}
              onChange={handleChange}
              placeholder="https://..."
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="location" className="block text-sm font-medium">
              Lokasi / Link
            </label>
            <input
              id="location"
              name="location"
              type="text"
              value={formData.location}
              onChange={handleChange}
              placeholder="Gedung / Ruang / Link pertemuan"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="summary" className="block text-sm font-medium">
            Deskripsi Singkat
          </label>
          <input
            id="summary"
            name="summary"
            type="text"
            value={formData.summary}
            onChange={handleChange}
            placeholder="Ringkasan singkat kegiatan"
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="description" className="block text-sm font-medium">
            Deskripsi Lengkap
          </label>
          <textarea
            id="description"
            name="description"
            rows={4}
            value={formData.description}
            onChange={handleChange}
            placeholder="Detail lengkap kegiatan"
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="requirements" className="block text-sm font-medium">
            Persyaratan
          </label>
          <textarea
            id="requirements"
            name="requirements"
            rows={3}
            value={formData.requirements}
            onChange={handleChange}
            placeholder="Syarat peserta atau ketentuan"
            className="w-full rounded-lg border px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label htmlFor="startDate" className="block text-sm font-medium">
              Tanggal Mulai
            </label>
            <input
              id="startDate"
              name="startDate"
              type="date"
              value={formData.startDate}
              onChange={handleChange}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="endDate" className="block text-sm font-medium">
              Tanggal Selesai
            </label>
            <input
              id="endDate"
              name="endDate"
              type="date"
              value={formData.endDate}
              onChange={handleChange}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="registrationDeadline" className="block text-sm font-medium">
              Deadline Pendaftaran
            </label>
            <input
              id="registrationDeadline"
              name="registrationDeadline"
              type="date"
              value={formData.registrationDeadline}
              onChange={handleChange}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <label className="inline-flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              name="registrationEnabled"
              checked={formData.registrationEnabled}
              onChange={handleChange}
            />
            Aktifkan Pendaftaran Internal
          </label>

          {isEdit && (
            <label className="inline-flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                name="registrationClosed"
                checked={formData.registrationClosed}
                onChange={handleChange}
              />
              Tutup Pendaftaran
            </label>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label htmlFor="quota" className="block text-sm font-medium">
              Kuota
            </label>
            <input
              id="quota"
              name="quota"
              type="number"
              min="0"
              value={formData.quota}
              onChange={handleChange}
              placeholder="Kosongkan jika tak terbatas"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="externalUrl" className="block text-sm font-medium">
              Tautan Eksternal
            </label>
            <input
              id="externalUrl"
              name="externalUrl"
              type="url"
              value={formData.externalUrl}
              onChange={handleChange}
              placeholder="https://..."
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="contact" className="block text-sm font-medium">
              Narahubung / Kontak
            </label>
            <input
              id="contact"
              name="contact"
              type="text"
              value={formData.contact}
              onChange={handleChange}
              placeholder="Email / WA / IG"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Link
            to={`/dashboard/penyelenggara/${orgId}`}
            className="rounded-lg border px-4 py-2 text-sm"
          >
            Batal
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg border px-4 py-2 text-sm font-medium"
          >
            {submitting ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Publikasikan Kegiatan'}
          </button>
        </div>
      </form>
    </section>
  )
}