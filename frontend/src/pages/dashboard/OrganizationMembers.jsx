import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import api from '../../lib/api'
import { useAuth } from '../../auth/AuthContext'

const FALLBACK_MEMBERS = [
  { id: 'm-1', name: 'Budi Santoso', email: 'budi@its.ac.id', role: 'OWNER' },
  { id: 'm-2', name: 'Siti Aminah', email: 'siti@its.ac.id', role: 'MEMBER' },
]

const FALLBACK_INVITATIONS = [
  { id: 'inv-1', email: 'andi@its.ac.id', status: 'PENDING' },
]

function extractErrorMessage(err, fallback = 'Terjadi kesalahan pada server.') {
  return (
    err?.response?.data?.error ||
    err?.response?.data?.message ||
    err?.data?.error ||
    err?.data?.message ||
    err?.message ||
    fallback
  )
}

export default function OrganizationMembers() {
  const { orgId } = useParams()
  const { user } = useAuth()

  const [members, setMembers] = useState([])
  const [invitations, setInvitations] = useState([])
  const [currentRole, setCurrentRole] = useState('OWNER')
  const [inviteEmail, setInviteEmail] = useState('')
  const [loading, setLoading] = useState(true)
  const [inviting, setInviting] = useState(false)
  const [removingId, setRemovingId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')

    Promise.allSettled([
      api.get(`/organizations/${encodeURIComponent(orgId)}/members`),
      api.get(`/organizations/${encodeURIComponent(orgId)}/invitations`),
    ])
      .then(([membersRes, invitesRes]) => {
        if (!active) return

        if (membersRes.status === 'fulfilled') {
          const val = membersRes.value
          const list = val?.members ?? val?.data?.members ?? val?.data
          const memberList = Array.isArray(list) ? list : FALLBACK_MEMBERS
          setMembers(memberList)

          const roleFromApi = val?.currentRole ?? val?.role
          if (roleFromApi) {
            setCurrentRole(roleFromApi)
          } else if (user) {
            const found = memberList.find(
              (m) =>
                (user.id && m.userId === user.id) ||
                (user.email && m.email?.toLowerCase() === user.email.toLowerCase())
            )
            if (found?.role) setCurrentRole(found.role)
          }
        } else {
          setMembers(FALLBACK_MEMBERS)
        }

        if (invitesRes.status === 'fulfilled') {
          const val = invitesRes.value
          const list = val?.invitations ?? val?.data?.invitations ?? val?.data
          setInvitations(Array.isArray(list) ? list : FALLBACK_INVITATIONS)
        } else {
          setInvitations(FALLBACK_INVITATIONS)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [orgId, user])

  async function handleInvite(e) {
    e.preventDefault()
    setError('')
    setNotice('')

    const trimmedEmail = inviteEmail.trim()
    if (!trimmedEmail) {
      setError('Email wajib diisi.')
      return
    }

    setInviting(true)
    try {
      const res = await api.post(`/organizations/${encodeURIComponent(orgId)}/invitations`, {
        email: trimmedEmail,
      })
      const created = res?.invitation ?? res?.data?.invitation ?? res?.data ?? {
        id: `inv-${Date.now()}`,
        email: trimmedEmail,
        status: 'PENDING',
      }
      setInvitations((prev) => [created, ...prev])
      setInviteEmail('')
      setNotice(`Undangan dikirim ke ${trimmedEmail}.`)
    } catch (err) {
      setError(extractErrorMessage(err, 'Gagal mengirim undangan.'))
    } finally {
      setInviting(false)
    }
  }

  async function handleRemoveMember(member) {
    setError('')
    setNotice('')
    setRemovingId(member.id)

    try {
      await api.delete(
        `/organizations/${encodeURIComponent(orgId)}/members/${encodeURIComponent(member.id)}`
      )
      setMembers((prev) => prev.filter((item) => item.id !== member.id))
      setNotice(`${member.name || member.email} dikeluarkan dari Penyelenggara.`)
    } catch (err) {
      setError(extractErrorMessage(err, 'Gagal mengeluarkan anggota.'))
    } finally {
      setRemovingId('')
    }
  }

  if (loading) return <p className="p-6">Memuat anggota dan undangan...</p>

  const isOwner = currentRole === 'OWNER'
  const pendingInvitations = invitations.filter(
    (inv) => !inv.status || inv.status === 'PENDING'
  )

  return (
    <section className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div>
          <Link to={`/dashboard/penyelenggara/${orgId}`} className="text-xs underline">
            &larr; Kembali ke detail Penyelenggara
          </Link>
          <h1 className="text-xl font-bold mt-1">Anggota &amp; Undangan Penyelenggara</h1>
        </div>
        <span className="rounded-full border px-3 py-1 text-xs font-medium">
          Peran kamu: {currentRole}
        </span>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {notice && <p className="text-sm text-emerald-700">{notice}</p>}

      {!isOwner && (
        <p className="rounded-xl border p-4 text-sm opacity-80">
          Hanya <span className="font-semibold">OWNER</span> yang dapat mengundang atau mengeluarkan anggota.
        </p>
      )}

      {/* Form Undang via Email (Khusus OWNER) */}
      {isOwner && (
        <form onSubmit={handleInvite} className="rounded-xl border p-5 space-y-3">
          <h2 className="text-base font-semibold">Undang Anggota via Email</h2>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => {
                setInviteEmail(e.target.value)
                setError('')
              }}
              placeholder="nama@email.ac.id"
              className="flex-1 rounded-lg border px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={inviting}
              className="rounded-lg border px-4 py-2 text-sm font-medium"
            >
              {inviting ? 'Mengirim...' : 'Kirim Undangan'}
            </button>
          </div>
        </form>
      )}

      {/* Daftar Anggota */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Daftar Anggota ({members.length})</h2>
        {members.length === 0 ? (
          <p className="text-sm opacity-75">Belum ada anggota terdaftar.</p>
        ) : (
          <div className="divide-y rounded-xl border">
            {members.map((member) => (
              <div
                key={member.id}
                className="p-4 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="font-medium">{member.name || member.email}</p>
                  <p className="text-xs opacity-75">
                    {[member.email, member.role].filter(Boolean).join(' • ')}
                  </p>
                </div>

                {isOwner && (
                  <button
                    type="button"
                    onClick={() => handleRemoveMember(member)}
                    disabled={removingId === member.id}
                    className="rounded-lg border px-3 py-1.5 text-xs font-medium"
                  >
                    {removingId === member.id ? 'Mengeluarkan...' : 'Keluarkan'}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Daftar Undangan Pending (Khusus OWNER) */}
      {isOwner && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold">
            Undangan Pending ({pendingInvitations.length})
          </h2>
          {pendingInvitations.length === 0 ? (
            <p className="text-sm opacity-75">Tidak ada undangan yang menunggu konfirmasi.</p>
          ) : (
            <div className="divide-y rounded-xl border">
              {pendingInvitations.map((inv) => (
                <div
                  key={inv.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-medium">{inv.email}</p>
                    <p className="text-xs opacity-75">Status: {inv.status || 'PENDING'}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}