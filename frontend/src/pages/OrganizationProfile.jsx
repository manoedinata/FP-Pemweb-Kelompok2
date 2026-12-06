import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api from '../lib/api'
import NotFound from './NotFound'

export default function OrganizationProfile() {
  const { slug } = useParams()
  const [organization, setOrganization] = useState(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setNotFound(false)
    setError('')

    api
      .get(`/organizations/${encodeURIComponent(slug)}`)
      .then((res) => {
        if (!active) return
        const data = res?.organization ?? res?.data?.organization ?? res?.data ?? res
        if (!data || data.isHidden) {
          setNotFound(true)
        } else {
          setOrganization(data)
        }
      })
      .catch((err) => {
        if (!active) return
        const status = err?.status ?? err?.response?.status
        if (status === 404) {
          setNotFound(true)
        } else {
          setError(err?.message || 'Gagal memuat profil Penyelenggara.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [slug])

  if (loading) return <p className="p-6">Memuat profil Penyelenggara...</p>
  if (notFound) return <NotFound />
  if (error) return <p className="p-6 text-red-600">{error}</p>
  if (!organization) return <NotFound />

  const activities = organization.activities ?? []

  return (
    <section className="mx-auto max-w-5xl px-4 py-8 space-y-8">
      <header className="flex flex-col sm:flex-row gap-6 items-start border-b pb-6">
        {organization.logoUrl && (
          <img
            src={organization.logoUrl}
            alt={organization.name}
            className="h-20 w-20 rounded-xl object-cover border"
          />
        )}
        <div className="space-y-2">
          <h1 className="text-2xl font-bold">{organization.name}</h1>
          {organization.description && (
            <p className="text-sm leading-relaxed opacity-85">{organization.description}</p>
          )}
          {organization.contact && (
            <p className="text-sm">
              <span className="font-medium">Kontak:</span> {organization.contact}
            </p>
          )}
        </div>
      </header>

      <div className="space-y-4">
        <h2 className="text-lg font-semibold">Daftar Kegiatan</h2>
        {activities.length === 0 ? (
          <p className="text-sm opacity-75">
            Belum ada kegiatan yang dipublikasikan oleh Penyelenggara ini.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {activities.map((activity) => (
              <article key={activity.id} className="rounded-xl border p-4 space-y-2">
                {activity.posterUrl && (
                  <img
                    src={activity.posterUrl}
                    alt={activity.title}
                    className="h-40 w-full rounded-lg object-cover"
                  />
                )}
                <h3 className="font-semibold">{activity.title}</h3>
                {activity.summary && (
                  <p className="text-sm opacity-80 line-clamp-2">{activity.summary}</p>
                )}
                <Link
                  to={`/kegiatan/${activity.id}`}
                  className="inline-block pt-1 text-sm font-medium underline"
                >
                  Lihat detail
                </Link>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}