import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api from '../lib/api'
import NotFound from './NotFound'

export default function UserProfile() {
  const { id } = useParams()
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setNotFound(false)
    setError('')

    api
      .get(`/users/${encodeURIComponent(id)}`)
      .then((res) => {
        if (!active) return
        const data = res?.user ?? res?.data?.user ?? res?.data ?? res
        if (!data) {
          setNotFound(true)
        } else {
          setUser(data)
        }
      })
      .catch((err) => {
        if (!active) return
        const status = err?.status ?? err?.response?.status
        if (status === 404) {
          setNotFound(true)
        } else {
          setError(err?.message || 'Gagal memuat profil pengguna.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [id])

  if (loading) return <p className="p-6">Memuat profil pengguna...</p>
  if (notFound) return <NotFound />
  if (error) return <p className="p-6 text-red-600">{error}</p>
  if (!user) return <NotFound />

  const department = user.department ?? user.departemen ?? ''
  const batch = user.batch ?? user.angkatan ?? ''
  const organizations =
    user.organizations ??
    user.memberships?.map((m) => m.organization).filter(Boolean) ??
    []
  const verifiedAchievements = (user.achievements ?? []).filter(
    (item) => !item.status || item.status === 'VERIFIED'
  )

  return (
    <section className="mx-auto max-w-5xl px-4 py-8 space-y-8">
      {/* Profil Mahasiswa */}
      <header className="flex flex-col sm:flex-row gap-6 items-start border-b pb-6">
        {user.avatarUrl ? (
          <img
            src={user.avatarUrl}
            alt={user.name || 'Foto profil'}
            className="h-24 w-24 rounded-full object-cover border"
          />
        ) : (
          <div className="h-24 w-24 rounded-full border flex items-center justify-center text-2xl font-bold">
            {(user.name || 'M').charAt(0).toUpperCase()}
          </div>
        )}

        <div className="space-y-2">
          <h1 className="text-2xl font-bold">{user.name}</h1>

          {(department || batch) && (
            <p className="text-sm opacity-80">
              {[department, batch ? `Angkatan ${batch}` : ''].filter(Boolean).join(' • ')}
            </p>
          )}

          {user.bio && (
            <p className="text-sm leading-relaxed opacity-90 pt-1">{user.bio}</p>
          )}
        </div>
      </header>

      {/* Daftar Penyelenggara */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Penyelenggara</h2>
        {organizations.length === 0 ? (
          <p className="text-sm opacity-75">Belum tergabung dalam Penyelenggara.</p>
        ) : (
          <div className="flex flex-wrap gap-3">
            {organizations.map((org) => (
              <Link
                key={org.id ?? org.slug}
                to={`/penyelenggara/${org.slug}`}
                className="flex items-center gap-2.5 rounded-xl border px-3.5 py-2 text-sm hover:opacity-80"
              >
                {org.logoUrl && (
                  <img
                    src={org.logoUrl}
                    alt={org.name}
                    className="h-6 w-6 rounded-full object-cover"
                  />
                )}
                <span className="font-medium">{org.name}</span>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* Daftar Prestasi TERVERIFIKASI */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Prestasi Terverifikasi</h2>
        {verifiedAchievements.length === 0 ? (
          <p className="text-sm opacity-75">Belum ada prestasi terverifikasi.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {verifiedAchievements.map((ach) => (
              <article key={ach.id} className="rounded-xl border p-4 space-y-1.5">
                <h3 className="font-semibold">{ach.title}</h3>
                {(ach.level || ach.year || ach.category) && (
                  <p className="text-xs opacity-75">
                    {[ach.category, ach.level, ach.year].filter(Boolean).join(' • ')}
                  </p>
                )}
                {ach.description && (
                  <p className="text-sm opacity-85">{ach.description}</p>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}