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
  const [invitations, setInvitations] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [inviteError, setInviteError] = useState('')
  const [respondingId, setRespondingId] = useState(null)
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    let active = true
    Promise.all([
      api('/me/organizations'),
      api('/me/invitations').catch(() => ({ invitations: [] })),
    ])
      .then(([orgData, inviteData]) => {
        if (!active) return
        setOrganizations(orgData.organizations ?? [])
        setInvitations(inviteData.invitations ?? [])
      })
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

  async function respondInvitation(invitation, action) {
    setInviteError('')
    setRespondingId(invitation.id)
    try {
      await api(`/invitations/${invitation.id}/${action}`, { method: 'POST' })
      setInvitations((prev) => prev.filter((item) => item.id !== invitation.id))
      if (action === 'accept') {
        const orgData = await api('/me/organizations')
        setOrganizations(orgData.organizations ?? [])
      }
    } catch (err) {
      setInviteError(err.message)
    } finally {
      setRespondingId(null)
    }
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

      {inviteError && (
        <p role="alert" className="m-0 rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">{inviteError}</p>
      )}

      {invitations.length > 0 && (
        <div className="flex flex-col gap-3 rounded-card border border-hairline bg-surface p-4">
          <h3 className="m-0 text-base">Undangan Masuk</h3>
          <ul className="m-0 flex list-none flex-col divide-y divide-hairline p-0">
            {invitations.map((inv) => (
              <li key={inv.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="flex items-center gap-3">
                  {inv.organization && <OrgLogo organization={inv.organization} />}
                  <div className="flex flex-col gap-0.5">
                    <span className="font-medium">{inv.organization?.name ?? 'Penyelenggara'}</span>
                    <span className="text-sm text-fg-secondary">
                      Diundang sebagai {inv.role === 'OWNER' ? 'Pemilik' : 'Anggota'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={respondingId === inv.id}
                    onClick={() => respondInvitation(inv, 'accept')}
                    className="button"
                  >
                    Terima
                  </button>
                  <button
                    type="button"
                    disabled={respondingId === inv.id}
                    onClick={() => respondInvitation(inv, 'reject')}
                    className={SECONDARY_BUTTON}
                  >
                    Tolak
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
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
                {org.role === 'OWNER' && (
                  <Link to={`/dashboard/penyelenggara/${org.id}/anggota`} className={SECONDARY_BUTTON + ' no-underline'}>Anggota</Link>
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