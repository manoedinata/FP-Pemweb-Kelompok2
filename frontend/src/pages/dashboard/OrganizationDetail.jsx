import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api from '../../lib/api'

const FALLBACK_DETAIL = {
  id: 'org-1',
  name: 'BEM ITS',
  slug: 'bem-its',
  description: 'Badan Eksekutif Mahasiswa Institut Teknologi Sepuluh Nopember.',
  logoUrl: 'https://example.com/logo-bem.png',
  contact: 'bem@its.ac.id',
  activities: [
    {
      id: 'act-1',
      title: 'Seminar Nasional Teknologi',
      startDate: '2026-12-20',
      location: 'Auditorium Utama',
    },
  ],
}

function isValidHttpUrl(value) {
  if (!value || !value.trim()) return true
  try {
    const parsed = new URL(value.trim())
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export default function OrganizationDetail() {
  const { orgId } = useParams()
  const [organization, setOrganization] = useState(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    logoUrl: '',
    contact: '',
  })

  useEffect(() => {
    let active = true
    setLoading(true)

    api
      .get(`/organizations/${encodeURIComponent(orgId)}`)
      .then((res) => {
        if (!active) return
        const data = res?.organization ?? res?.data?.organization ?? res?.data ?? {
          ...FALLBACK_DETAIL,
          id: orgId,
        }
        setOrganization(data)
        setFormData({
          name: data.name || '',
          description: data.description || '',
          logoUrl: data.logoUrl || '',
          contact: data.contact || '',
        })
      })
      .catch(() => {
        if (!active) return
        const fallback = { ...FALLBACK_DETAIL, id: orgId }
        setOrganization(fallback)
        setFormData({
          name: fallback.name,
          description: fallback.description,
          logoUrl: fallback.logoUrl,
          contact: fallback.contact,
        })
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [orgId])

  function handleChange(e) {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    setFormError('')
  }

  async function handleSaveProfile(e) {
    e.preventDefault()
    setFormError('')

    if (!formData.name.trim()) {
      setFormError('Nama Penyelenggara wajib diisi.')
      return
    }

    if (!isValidHttpUrl(formData.logoUrl)) {
      setFormError('URL logo harus menggunakan format http:// atau https://.')
      return
    }

    const payload = {
      name: formData.name.trim(),
      description: formData.description.trim(),
      logoUrl: formData.logoUrl.trim(),
      contact: formData.contact.trim(),
    }

    setSaving(true)
    try {
      const res = await api.put(`/organizations/${encodeURIComponent(orgId)}`, payload)
      const updated = res?.organization ?? res?.data?.organization ?? res?.data ?? {
        ...organization,
        ...payload,
      }
      setOrganization(updated)
      setEditing(false)
    } catch {
      setOrganization((prev) => ({ ...prev, ...payload }))
      setEditing(false)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <p className="p-6">Memuat detail Penyelenggara...</p>
  if (!organization) return <p className="p-6">Penyelenggara tidak ditemukan.</p>

  const activities = organization.activities ?? []

  return (
    <section className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/dashboard/penyelenggara" className="text-sm underline">
          &larr; Kembali ke daftar Penyelenggara
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditing((prev) => !prev)
              setFormError('')
            }}
            className="rounded-lg border px-3.5 py-1.5 text-sm font-medium"
          >
            {editing ? 'Batal Edit' : 'Edit Profil'}
          </button>
          <Link
            to={`/dashboard/penyelenggara/${orgId}/kegiatan/baru`}
            className="rounded-lg border px-3.5 py-1.5 text-sm font-medium"
          >
            Buat Kegiatan
          </Link>
        </div>
      </div>

      {/* Profil Penyelenggara */}
      {editing ? (
        <form onSubmit={handleSaveProfile} className="rounded-xl border p-5 space-y-4">
          <h2 className="text-base font-semibold">Edit Profil Penyelenggara</h2>
          {formError && <p className="text-sm text-red-600">{formError}</p>}

          <div className="space-y-1">
            <label htmlFor="edit-name" className="block text-sm font-medium">
              Nama *
            </label>
            <input
              id="edit-name"
              name="name"
              type="text"
              value={formData.name}
              onChange={handleChange}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="edit-description" className="block text-sm font-medium">
              Deskripsi
            </label>
            <textarea
              id="edit-description"
              name="description"
              rows={3}
              value={formData.description}
              onChange={handleChange}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="edit-logo" className="block text-sm font-medium">
              URL Logo
            </label>
            <input
              id="edit-logo"
              name="logoUrl"
              type="url"
              value={formData.logoUrl}
              onChange={handleChange}
              placeholder="https://..."
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="edit-contact" className="block text-sm font-medium">
              Kontak
            </label>
            <input
              id="edit-contact"
              name="contact"
              type="text"
              value={formData.contact}
              onChange={handleChange}
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg border px-4 py-2 text-sm font-medium"
            >
              {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      ) : (
        <header className="rounded-xl border p-5 flex flex-col sm:flex-row gap-5 items-start">
          {isValidHttpUrl(organization.logoUrl) && organization.logoUrl ? (
            <img
              src={organization.logoUrl}
              alt={organization.name}
              className="h-20 w-20 rounded-xl object-cover border shrink-0"
            />
          ) : (
            <div className="h-20 w-20 rounded-xl border flex items-center justify-center text-2xl font-bold shrink-0">
              {(organization.name || 'P').charAt(0).toUpperCase()}
            </div>
          )}

          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold">{organization.name}</h1>
            {organization.description && (
              <p className="text-sm opacity-85">{organization.description}</p>
            )}
            {organization.contact && (
              <p className="text-sm">
                <span className="font-medium">Kontak:</span> {organization.contact}
              </p>
            )}
          </div>
        </header>
      )}

      {/* Daftar Kegiatan */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Daftar Kegiatan</h2>
          <Link
            to={`/dashboard/penyelenggara/${orgId}/kegiatan/baru`}
            className="text-sm font-medium underline"
          >
            + Buat Kegiatan
          </Link>
        </div>

        {activities.length === 0 ? (
          <p className="text-sm opacity-75">Belum ada kegiatan untuk Penyelenggara ini.</p>
        ) : (
          <div className="divide-y rounded-xl border">
            {activities.map((activity) => (
              <div
                key={activity.id}
                className="p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <h3 className="font-medium">{activity.title}</h3>
                  <p className="text-xs opacity-75">
                    {[activity.startDate, activity.location].filter(Boolean).join(' • ') ||
                      'Detail kegiatan'}
                  </p>
                </div>

                <Link
                  to={`/dashboard/penyelenggara/${orgId}/kegiatan/${activity.id}/edit`}
                  className="rounded-lg border px-3 py-1.5 text-xs font-medium"
                >
                  Edit Kegiatan
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}