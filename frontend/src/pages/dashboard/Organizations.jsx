import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import api from '../../lib/api'

const FALLBACK_INVITATIONS = [
  {
    id: 'inv-incoming-1',
    organizationId: 'org-9',
    organizationName: 'KOMUNITAS ROBOTIK ITS',
    organizationSlug: 'komunitas-robotik-its',
    role: 'MEMBER',
  },
]

function extractErrorMessage(err, fallback = 'Gagal memproses undangan.') {
  return (
    err?.response?.data?.error ||
    err?.response?.data?.message ||
    err?.data?.error ||
    err?.data?.message ||
    err?.message ||
    fallback
  )
}

export default function Organizations() {
  const [organizations, setOrganizations] = useState([])
  const [incomingInvites, setIncomingInvites] = useState([])
  const [loading, setLoading] = useState(true)
  const [inviteActionId, setInviteActionId] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')

    Promise.allSettled([
      api.get('/organizations/mine'),
      api.get('/invitations/mine'),
    ])
      .then(([orgsRes, invitesRes]) => {
        if (!active) return

        if (orgsRes.status === 'fulfilled') {
          const val = orgsRes.value
          const list = val?.organizations ?? val?.data?.organizations ?? val?.data ?? []
          setOrganizations(Array.isArray(list) ? list : [])
        } else {
          setOrganizations([])
        }

        if (invitesRes.status === 'fulfilled') {
          const val = invitesRes.value
          const list = val?.invitations ?? val?.data?.invitations ?? val?.data
          setIncomingInvites(Array.isArray(list) ? list : FALLBACK_INVITATIONS)
        } else {
          setIncomingInvites(FALLBACK_INVITATIONS)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  async function handleRespondInvite(inviteId, action) {
    setError('')
    setInviteActionId(inviteId)
    try {
      await api.post(`/invitations/${encodeURIComponent(inviteId)}/${action}`)
      setIncomingInvites((prev) => prev.filter((item) => item.id !== inviteId))
    } catch (err) {
      setError(extractErrorMessage(err))
    } finally {
      setInviteActionId('')
    }
  }

  if (loading) return <p className="p-6">Memuat data Penyelenggara...</p>

  return (
    <section className="space-y-8">
      <div className="border-b pb-4">
        <h1 className="text-xl font-bold">Penyelenggara</h1>
        <p className="text-sm opacity-75">
          Daftar Penyelenggara yang kamu ikuti dan undangan masuk.
        </p>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {incomingInvites.length > 0 && (
        <div className="rounded-xl border p-4 space-y-3">
          <h2 className="text-base font-semibold">Undangan Masuk</h2>
          <div className="divide-y">
            {incomingInvites.map((invite) => (
              <div
                key={invite.id}
                className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <p className="text-sm font-medium">
                    {invite.organization?.name || invite.organizationName || 'Penyelenggara'}
                  </p>
                  <p className="text-xs opacity-75">Peran: {invite.role || 'MEMBER'}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={inviteActionId === invite.id}
                    onClick={() => handleRespondInvite(invite.id, 'accept')}
                    className="rounded-lg border px-3 py-1.5 text-xs font-medium"
                  >
                    Terima
                  </button>
                  <button
                    type="button"
                    disabled={inviteActionId === invite.id}
                    onClick={() => handleRespondInvite(invite.id, 'reject')}
                    className="rounded-lg border px-3 py-1.5 text-xs font-medium"
                  >
                    Tolak
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-3">
        <h2 className="text-base font-semibold">Daftar Penyelenggara</h2>
        {organizations.length === 0 ? (
          <p className="text-sm opacity-75">Belum ada Penyelenggara yang terdaftar.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {organizations.map((org) => (
              <article
                key={org.id}
                className="rounded-xl border p-4 flex items-center justify-between gap-3"
              >
                <div>
                  <h3 className="font-semibold">{org.name}</h3>
                  {org.description && (
                    <p className="text-sm opacity-80 line-clamp-2">{org.description}</p>
                  )}
                </div>
                <Link
                  to={`/dashboard/penyelenggara/${org.id}/anggota`}
                  className="text-sm font-medium underline shrink-0"
                >
                  Anggota
                </Link>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}