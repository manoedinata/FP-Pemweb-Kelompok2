import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { api } from '../../lib/api.js'
import EmptyState from '../../components/EmptyState.jsx'
import Loading from '../../components/Loading.jsx'
import OrganizationForm from '../../components/OrganizationForm.jsx'
import OrgLogo from '../../components/OrgLogo.jsx'
import { SECONDARY_BUTTON } from '../../components/formClasses.js'

export default function Organizations() {
  const navigate = useNavigate()
  const [organizations, setOrganizations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    let active = true
    api('/me/organizations')
      .then((data) => active && setOrganizations(data.organizations))
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [])

  async function create(fields) {
    const { organization } = await api('/organizations', { method: 'POST', body: fields })
    navigate(`/dashboard/penyelenggara/${organization.id}`)
  }

  if (loading) return <Loading />

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="m-0">Penyelenggara Saya</h2>
        {!creating && (
          <button type="button" className="button" onClick={() => setCreating(true)}>Buat Penyelenggara</button>
        )}
      </div>

      {creating && (
        <OrganizationForm submitLabel="Buat Penyelenggara" onSubmit={create} onCancel={() => setCreating(false)} />
      )}

      {error ? (
        <p role="alert" className="m-0 rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>
      ) : organizations.length === 0 ? (
        <EmptyState title="Kamu belum tergabung di Penyelenggara mana pun">
          Buat Penyelenggara untuk organisasimu, atau terima undangan dari Penyelenggara lain.
        </EmptyState>
      ) : (
        <ul className="m-0 grid list-none gap-4 p-0 md:grid-cols-2">
          {organizations.map((org) => (
            <li key={org.id} className="flex flex-col gap-4 rounded-card border border-hairline bg-surface p-4">
              <div className="flex items-start gap-3">
                <OrgLogo organization={org} />
                <div className="flex min-w-0 flex-col gap-1">
                  <h3 className="m-0 text-base">{org.name}</h3>
                  <p className="m-0 text-sm text-fg-secondary">
                    {org.role === 'OWNER' ? 'Pemilik' : 'Anggota'} &middot; {org._count.members} anggota &middot; {org._count.activities} kegiatan
                  </p>
                  {org.isHidden && (
                    <p className="m-0 text-sm text-danger">Disembunyikan oleh Admin, tidak tampil untuk publik</p>
                  )}
                </div>
              </div>
              <div className="mt-auto flex flex-wrap items-center justify-end gap-2">
                {!org.isHidden && (
                  <Link to={`/penyelenggara/${org.slug}`} className={SECONDARY_BUTTON + ' no-underline'}>Profil publik</Link>
                )}
                <Link to={`/dashboard/penyelenggara/${org.id}`} className="button">Kelola</Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
