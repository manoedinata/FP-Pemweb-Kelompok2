import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '../auth/AuthContext.jsx'
import { withNext } from '../auth/redirect.js'
import { api } from '../lib/api.js'
import { getRegistrationState } from '../lib/registration.js'
import { SECONDARY_BUTTON } from './formClasses.js'
import RegistrationDialog from './RegistrationDialog.jsx'
import StatusBadge from './StatusBadge.jsx'

// Action next to the activity title (Brief §4.3). Props: activity (object from GET /api/activities/:id)
export default function RegistrationButton({ activity }) {
  const { user, loading: authLoading } = useAuth()
  const location = useLocation()
  const userId = user?.id
  // only students need their registration: guests, admins and activities without internal registration never ask the server
  const needsRegistration = Boolean(userId) && user.role !== 'ADMIN' && activity.registrationEnabled

  const [retry, setRetry] = useState(0)
  // what was loaded, and for whom: when the viewer, the activity or the retry counter changes, the key no longer matches and the button shows "loading" without any setState in the effect
  const key = `${userId}:${activity.id}:${retry}`
  const [state, setState] = useState({ key: null, registration: null, error: '' })
  const view = state.key !== key ? 'loading' : state.error ? 'error' : 'ready'
  const [dialogOpen, setDialogOpen] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [cancelError, setCancelError] = useState('')

  // the public activity endpoint does not know the viewer, so the viewer's own registration comes from /me/registrations
  const fetchRegistration = useCallback(async () => {
    const data = await api('/me/registrations')
    return data.registrations.find((r) => r.activity.id === activity.id) ?? null
  }, [activity.id])

  useEffect(() => {
    if (!needsRegistration) return
    let active = true
    fetchRegistration()
      .then((registration) => active && setState({ key, registration, error: '' }))
      .catch((err) => active && setState({ key, registration: null, error: err.message }))
    return () => {
      active = false
    }
  }, [needsRegistration, key, fetchRegistration])

  // after a 409 the server knows better than this page: re-read quietly, without flipping the UI to "loading"
  function resync() {
    fetchRegistration()
      .then((registration) => setState({ key, registration, error: '' }))
      .catch(() => {})
  }

  async function handleCancel() {
    setCancelError('')
    setCancelling(true)
    try {
      const data = await api(`/registrations/${state.registration.id}`, { method: 'DELETE' })
      setState({ key, registration: data.registration, error: '' })
      setConfirming(false)
    } catch (err) {
      setCancelError(err.message)
      // e.g. the organizer already accepted it: show the real status instead of a stale Menunggu
      if (err.status === 409 || err.status === 404) {
        setConfirming(false)
        resync()
      }
    } finally {
      setCancelling(false)
    }
  }

  if (authLoading) return null
  // Admin is a moderation account and cannot register (Brief §2)
  if (user?.role === 'ADMIN') return null
  // activities without internal registration only show info and the external link
  if (!activity.registrationEnabled) return null

  const { isOpen } = getRegistrationState(activity)
  const closedButton = (
    <button type="button" className={SECONDARY_BUTTON} disabled>Pendaftaran ditutup</button>
  )

  if (!user) {
    // logging in would not help when registration is closed
    if (!isOpen) return closedButton
    return (
      <Link to={withNext('/login', location.pathname + location.search)} className="button">
        Login untuk mendaftar
      </Link>
    )
  }

  if (view === 'loading') {
    return <button type="button" className={SECONDARY_BUTTON} disabled>Memuat...</button>
  }

  if (view === 'error') {
    return (
      <div className="flex flex-col items-start gap-2">
        <p role="alert" className="m-0 text-[13px] text-danger">{state.error}</p>
        <button type="button" className={SECONDARY_BUTTON} onClick={() => setRetry((n) => n + 1)}>Coba lagi</button>
      </div>
    )
  }

  const { registration } = state
  // a cancelled registration counts as "not registered": the same row is reused when registering again
  if (registration && registration.status !== 'CANCELLED') {
    return (
      <div className="flex flex-col items-start gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={registration.status} />
          {registration.status === 'PENDING' && !confirming && (
            <button type="button" className={SECONDARY_BUTTON} onClick={() => setConfirming(true)}>Batalkan</button>
          )}
          {registration.status === 'PENDING' && confirming && (
            <>
              <span className="text-sm text-fg-secondary">Batalkan pendaftaran?</span>
              <button type="button" className={SECONDARY_BUTTON} onClick={() => setConfirming(false)} disabled={cancelling}>Tidak</button>
              <button type="button" className={SECONDARY_BUTTON} onClick={handleCancel} disabled={cancelling}>
                {cancelling ? 'Membatalkan...' : 'Ya, batalkan'}
              </button>
            </>
          )}
        </div>
        {cancelError && <p role="alert" className="m-0 text-[13px] text-danger">{cancelError}</p>}
      </div>
    )
  }

  if (!isOpen) return closedButton

  return (
    <>
      <button type="button" className="button" onClick={() => setDialogOpen(true)}>Daftar Sekarang</button>
      <RegistrationDialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        activity={activity}
        user={user}
        onRegistered={(r) => {
          setState({ key, registration: r, error: '' })
          setDialogOpen(false)
        }}
        onConflict={resync}
      />
    </>
  )
}
