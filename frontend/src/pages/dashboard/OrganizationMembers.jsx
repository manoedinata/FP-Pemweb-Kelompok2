import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../../lib/api.js'
import Loading from '../../components/Loading.jsx'
import { INPUT_CLASS, SECONDARY_BUTTON } from '../../components/formClasses.js'

export default function OrganizationMembers() {
  const { orgId } = useParams()
  const [members, setMembers] = useState([])
  const [invitations, setInvitations] = useState([])
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [removingId, setRemovingId] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([
      api(`/organizations/${orgId}/members`),
      api(`/organizations/${orgId}/invitations`),
    ])
      .then(([membersData, invitesData]) => {
        if (!active) return
        setMembers(membersData.members ?? [])
        setInvitations(invitesData.invitations ?? [])
      })
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [orgId])

  async function handleInvite(e) {
    e.preventDefault()
    setError('')
    setNotice('')
    const trimmed = email.trim()
    if (!trimmed) {
      setError('Email wajib diisi')
      return
    }

    setSubmitting(true)
    try {
      const data = await api(`/organizations/${orgId}/invitations`, {
        method: 'POST',
        body: { email: trimmed },
      })
      if (data.invitation) {
        setInvitations((prev) => [data.invitation, ...prev])
      }
      setEmail('')
      setNotice(`Undangan terkirim ke ${trimmed}`)
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  async function handleRemove(member) {
    setError('')
    setNotice('')
    setRemovingId(member.id)
    try {
      await api(`/organizations/${orgId}/members/${member.id}`, { method: 'DELETE' })
      setMembers((prev) => prev.filter((m) => m.id !== member.id))
      setNotice(`${member.user?.name ?? member.name ?? 'Anggota'} dikeluarkan`)
    } catch (err) {
      setError(err.message)
    } finally {
      setRemovingId(null)
    }
  }

  if (loading) return <Loading />

  const pendingInvitations = invitations.filter((inv) => !inv.status || inv.status === 'PENDING')

  return (
    <section className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Link to={`/dashboard/penyelenggara/${orgId}`} className="text-sm text-fg-secondary no-underline hover:underline">
            &larr; Kembali ke Penyelenggara
          </Link>
          <h2 className="m-0">Anggota &amp; Undangan</h2>
        </div>
      </div>

      {error && (
        <p role="alert" className="m-0 rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>
      )}
      {notice && (
        <p className="m-0 rounded-control border border-hairline bg-surface px-3 py-2 text-sm">{notice}</p>
      )}

      <form onSubmit={handleInvite} className="flex flex-col gap-3 rounded-card border border-hairline bg-surface p-4">
        <h3 className="m-0 text-base">Undang Anggota via Email</h3>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value)
              setError('')
            }}
            placeholder="nama@its.ac.id"
            className={INPUT_CLASS}
          />
          <button type="submit" disabled={submitting} className="button shrink-0">
            {submitting ? 'Mengirim...' : 'Undang'}
          </button>
        </div>
      </form>

      <div className="flex flex-col gap-3">
        <h3 className="m-0 text-base">Daftar Anggota ({members.length})</h3>
        <ul className="m-0 flex list-none flex-col divide-y divide-hairline rounded-card border border-hairline bg-surface p-0">
          {members.map((member) => {
            const name = member.user?.name ?? member.name ?? 'Pengguna'
            const memberEmail = member.user?.email ?? member.email ?? ''
            return (
              <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex flex-col gap-0.5">
                  <span className="font-medium">{name}</span>
                  <span className="text-sm text-fg-secondary">
                    {[memberEmail, member.role === 'OWNER' ? 'Pemilik' : 'Anggota'].filter(Boolean).join(' · ')}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={removingId === member.id}
                  onClick={() => handleRemove(member)}
                  className={SECONDARY_BUTTON}
                >
                  {removingId === member.id ? 'Mengeluarkan...' : 'Keluarkan'}
                </button>
              </li>
            )
          })}
        </ul>
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="m-0 text-base">Undangan Pending ({pendingInvitations.length})</h3>
        {pendingInvitations.length === 0 ? (
          <p className="m-0 text-sm text-fg-secondary">Tidak ada undangan pending.</p>
        ) : (
          <ul className="m-0 flex list-none flex-col divide-y divide-hairline rounded-card border border-hairline bg-surface p-0">
            {pendingInvitations.map((inv) => (
              <li key={inv.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <span className="text-sm font-medium">{inv.email ?? inv.user?.email}</span>
                <span className="text-xs text-fg-secondary">{inv.status ?? 'PENDING'}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}