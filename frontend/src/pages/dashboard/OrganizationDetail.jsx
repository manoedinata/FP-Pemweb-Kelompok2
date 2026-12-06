import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../../lib/api.js'
import { formatDateRange } from '../../lib/format.js'
import EmptyState from '../../components/EmptyState.jsx'
import Loading from '../../components/Loading.jsx'
import OrganizationForm from '../../components/OrganizationForm.jsx'
import OrgLogo from '../../components/OrgLogo.jsx'
import { SECONDARY_BUTTON } from '../../components/formClasses.js'

const SMALL_LINK = `${SECONDARY_BUTTON} h-8 no-underline`

export default function OrganizationDetail() {
  const { orgId } = useParams()
  const [organization, setOrganization] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setError('')
      setEditing(false)
      try {
        // members only: 403 for others, 404 for an unknown id
        const data = await api(`/me/organizations/${encodeURIComponent(orgId)}`)
        if (active) setOrganization(data.organization)
      } catch (err) {
        if (active) setError(err.message)
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [orgId])

  async function save(fields) {
    const { organization: updated } = await api(`/organizations/${organization.id}`, { method: 'PUT', body: fields })
    setOrganization((o) => ({ ...o, ...updated }))
    setEditing(false)
  }

  if (loading) return <Loading />

  if (error) {
    return (
      <div className="flex flex-col gap-4">
        <EmptyState title={error} />
        <Link to="/dashboard/penyelenggara">Kembali ke Penyelenggara Saya</Link>
      </div>
    )
  }

  const isOwner = organization.role === 'OWNER'
  const base = `/dashboard/penyelenggara/${organization.id}`

  return (
    <section className="flex flex-col gap-8">
      <Link to="/dashboard/penyelenggara" className="text-sm">&larr; Penyelenggara Saya</Link>

      {organization.isHidden && (
        <p role="status" className="m-0 rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
          Penyelenggara ini disembunyikan oleh Admin: profil dan kegiatannya tidak tampil untuk publik.
        </p>
      )}

      {editing ? (
        <div className="flex flex-col gap-4">
          <h2 className="m-0">Edit profil</h2>
          <OrganizationForm initial={organization} submitLabel="Simpan" onSubmit={save} onCancel={() => setEditing(false)} />
        </div>
      ) : (
        <header className="flex flex-col items-start gap-5 sm:flex-row">
          <OrgLogo organization={organization} size="size-20" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <h2 className="m-0">{organization.name}</h2>
            {organization.description && <p className="m-0 max-w-[70ch] text-fg-secondary">{organization.description}</p>}
            {organization.contact && (
              <p className="m-0 text-sm"><span className="font-medium">Kontak:</span> {organization.contact}</p>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
              {/* PUT /organizations/:id is for the owner only */}
              {isOwner && <button type="button" className={SECONDARY_BUTTON} onClick={() => setEditing(true)}>Edit profil</button>}
              <Link to={`${base}/anggota`} className={`${SECONDARY_BUTTON} no-underline`}>Anggota ({organization._count.members})</Link>
              {!organization.isHidden && (
                <Link to={`/penyelenggara/${organization.slug}`} className={`${SECONDARY_BUTTON} no-underline`}>Profil publik</Link>
              )}
            </div>
          </div>
        </header>
      )}

      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="m-0">Kegiatan</h2>
          <Link to={`${base}/kegiatan/baru`} className="button">Buat kegiatan</Link>
        </div>
        {organization.activities.length === 0 ? (
          <EmptyState title="Belum ada kegiatan" />
        ) : (
          <ul className="m-0 list-none divide-y divide-hairline rounded-card border border-hairline bg-surface p-0">
            {organization.activities.map((activity) => (
              <li key={activity.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex min-w-0 flex-col gap-1">
                  {activity.isHidden ? (
                    <span className="font-medium">{activity.title}</span>
                  ) : (
                    <Link to={`/kegiatan/${activity.id}`} className="font-medium">{activity.title}</Link>
                  )}
                  <p className="m-0 text-sm text-fg-secondary">
                    {formatDateRange(activity.startDate, activity.endDate)}
                    {activity.isHidden && <span className="text-danger"> &middot; Disembunyikan oleh Admin</span>}
                  </p>
                </div>
                <div className="flex gap-2">
                  {activity.registrationEnabled && (
                    <Link to={`${base}/kegiatan/${activity.id}/pendaftar`} className={SMALL_LINK}>Pendaftar</Link>
                  )}
                  <Link to={`${base}/kegiatan/${activity.id}/edit`} className={SMALL_LINK}>Edit</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
