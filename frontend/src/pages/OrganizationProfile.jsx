import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../lib/api.js'
import ActivityCard from '../components/ActivityCard.jsx'
import EmptyState from '../components/EmptyState.jsx'
import Loading from '../components/Loading.jsx'

export default function OrganizationProfile() {
  const { slug } = useParams()
  const [organization, setOrganization] = useState(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setNotFound(false)
      setError('')
      try {
        // hidden or unknown organizations come back as 404 from the API
        const data = await api(`/organizations/${encodeURIComponent(slug)}`)
        if (active) setOrganization(data.organization)
      } catch (err) {
        if (!active) return
        if (err.status === 404) setNotFound(true)
        else setError(err.message)
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [slug])

  if (loading) return <Loading />

  if (notFound) {
    return (
      <div className="flex flex-col gap-4">
        <EmptyState title="Penyelenggara tidak ditemukan">
          Penyelenggara yang kamu cari tidak tersedia atau sudah disembunyikan.
        </EmptyState>
        <Link to="/">Kembali ke Beranda</Link>
      </div>
    )
  }

  if (error) {
    return (
      <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
        {error}
      </p>
    )
  }

  const { activities } = organization

  return (
    <section className="flex flex-col gap-8">
      <header className="flex flex-col items-start gap-6 border-b border-hairline pb-6 sm:flex-row">
        {organization.logoUrl && (
          <img
            src={organization.logoUrl}
            alt=""
            className="size-20 shrink-0 rounded-card border border-hairline object-cover"
          />
        )}
        <div className="flex flex-col gap-2">
          <h1 className="m-0">{organization.name}</h1>
          {organization.description && (
            <p className="m-0 max-w-[70ch] text-fg-secondary">{organization.description}</p>
          )}
          {organization.contact && (
            <p className="m-0 text-sm">
              <span className="font-medium">Kontak:</span> {organization.contact}
            </p>
          )}
        </div>
      </header>

      <div className="flex flex-col gap-4">
        <h2 className="m-0">Daftar Kegiatan</h2>
        {activities.length === 0 ? (
          <EmptyState title="Belum ada kegiatan">
            Penyelenggara ini belum mempublikasikan kegiatan.
          </EmptyState>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {activities.map((activity) => (
              <ActivityCard key={activity.id} activity={activity} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
