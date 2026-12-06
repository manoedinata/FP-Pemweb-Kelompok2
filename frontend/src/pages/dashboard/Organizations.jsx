import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../lib/api'

const FALLBACK_ORGANIZATIONS = [
  {
    id: 'org-1',
    name: 'BEM ITS',
    slug: 'bem-its',
    description: 'Badan Eksekutif Mahasiswa Institut Teknologi Sepuluh Nopember.',
    logoUrl: 'https://example.com/logo-bem.png',
    contact: 'bem@its.ac.id',
  },
  {
    id: 'org-2',
    name: 'HIMATEK',
    slug: 'himatek',
    description: 'Himpunan mahasiswa penyelenggara seminar, workshop, dan kompetisi.',
    logoUrl: 'https://example.com/logo-himatek.png',
    contact: '@himatek.its',
  },
]

function isValidHttpUrl(value) {
  if (!value || !value.trim()) return true // opsional jika kosong
  try {
    const parsed = new URL(value.trim())
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export default function Organizations() {
  const [organizations, setOrganizations] = useState([])
  const [loading, setLoading] = useState(true)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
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
    setError('')

    api
      .get('/organizations/mine')
      .then((res) => {
        if (!active) return
        const list = res?.organizations ?? res?.data?.organizations ?? res?.data
        setOrganizations(Array.isArray(list) ? list : FALLBACK_ORGANIZATIONS)
      })
      .catch(() => {
        if (!active) return
        // Fallback data hardcode sesuai kesepakatan antarmuka sebelum API siap
        setOrganizations(FALLBACK_ORGANIZATIONS)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  function handleChange(e) {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
    setFormError('')
  }

  async function handleCreateSubmit(e) {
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

    setSubmitting(true)
    try {
      const res = await api.post('/organizations', payload)
      const created = res?.organization ?? res?.data?.organization ?? res?.data ?? {
        id: `org-${Date.now()}`,
        slug: payload.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        ...payload,
      }
      setOrganizations((prev) => [created, ...prev])
      setFormData({ name: '', description: '', logoUrl: '', contact: '' })
      setShowCreateForm(false)
    } catch {
      // Tetap tambahkan ke state lokal bila endpoint belum tersedia di environment ini
      const localCreated = {
        id: `org-${Date.now()}`,
        slug: payload.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        ...payload,
      }
      setOrganizations((prev) => [localCreated, ...prev])
      setFormData({ name: '', description: '', logoUrl: '', contact: '' })
      setShowCreateForm(false)
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <p className="p-6">Memuat daftar Penyelenggara...</p>

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4">
        <div>
          <h1 className="text-xl font-bold">Penyelenggara</h1>
          <p className="text-sm opacity-75">Kelola daftar Penyelenggara yang kamu miliki.</p>
        </div>

        <button
          type="button"
          onClick={() => {
            setShowCreateForm((prev) => !prev)
            setFormError('')
          }}
          className="rounded-xl border px-4 py-2 text-sm font-medium"
        >
          {showCreateForm ? 'Tutup Form' : 'Buat Penyelenggara'}
        </button>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {showCreateForm && (
        <form onSubmit={handleCreateSubmit} className="rounded-xl border p-5 space-y-4">
          <h2 className="text-base font-semibold">Buat Penyelenggara Baru</h2>

          {formError && <p className="text-sm text-red-600">{formError}</p>}

          <div className="space-y-1">
            <label htmlFor="org-name" className="block text-sm font-medium">
              Nama Penyelenggara *
            </label>
            <input
              id="org-name"
              name="name"
              type="text"
              value={formData.name}
              onChange={handleChange}
              placeholder="Contoh: Himpunan Mahasiswa..."
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="org-description" className="block text-sm font-medium">
              Deskripsi
            </label>
            <textarea
              id="org-description"
              name="description"
              rows={3}
              value={formData.description}
              onChange={handleChange}
              placeholder="Deskripsi singkat Penyelenggara"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="org-logo" className="block text-sm font-medium">
              URL Logo
            </label>
            <input
              id="org-logo"
              name="logoUrl"
              type="url"
              value={formData.logoUrl}
              onChange={handleChange}
              placeholder="https://..."
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="org-contact" className="block text-sm font-medium">
              Kontak
            </label>
            <input
              id="org-contact"
              name="contact"
              type="text"
              value={formData.contact}
              onChange={handleChange}
              placeholder="Email, Instagram, atau narahubung"
              className="w-full rounded-lg border px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="rounded-lg border px-4 py-2 text-sm"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg border px-4 py-2 text-sm font-medium"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Penyelenggara'}
            </button>
          </div>
        </form>
      )}

      {organizations.length === 0 ? (
        <p className="text-sm opacity-75">Belum ada Penyelenggara. Klik &ldquo;Buat Penyelenggara&rdquo; untuk memulai.</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {organizations.map((org) => (
            <article key={org.id} className="rounded-xl border p-4 flex flex-col justify-between gap-4">
              <div className="flex items-start gap-3.5">
                {isValidHttpUrl(org.logoUrl) && org.logoUrl ? (
                  <img
                    src={org.logoUrl}
                    alt={org.name}
                    className="h-12 w-12 rounded-lg object-cover border shrink-0"
                  />
                ) : (
                  <div className="h-12 w-12 rounded-lg border flex items-center justify-center font-bold shrink-0">
                    {(org.name || 'P').charAt(0).toUpperCase()}
                  </div>
                )}

                <div className="space-y-1">
                  <h2 className="font-semibold">{org.name}</h2>
                  {org.description && (
                    <p className="text-sm opacity-80 line-clamp-2">{org.description}</p>
                  )}
                  {org.contact && (
                    <p className="text-xs opacity-75">Kontak: {org.contact}</p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t text-sm">
                {org.slug ? (
                  <Link to={`/penyelenggara/${org.slug}`} className="underline">
                    Lihat Profil Publik
                  </Link>
                ) : (
                  <span />
                )}
                <Link to={`/dashboard/penyelenggara/${org.id}`} className="font-medium underline">
                  Kelola Detail
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}