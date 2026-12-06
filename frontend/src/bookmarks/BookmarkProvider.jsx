import { useEffect, useState } from 'react'
import { useAuth } from '../auth/AuthContext.jsx'
import { api } from '../lib/api.js'
import { BookmarksContext } from './bookmarksContext.js'

// Fetches GET /api/me/bookmarks once per login and keeps the saved activity ids, so every BookmarkButton
// (one per card, plus the detail page) reads from here instead of asking the server itself.
export function BookmarkProvider({ children }) {
  const { user } = useAuth()
  // Admin is a moderation account, not a student: the API refuses its bookmarks, so there is nothing to show
  const enabled = Boolean(user) && user.role !== 'ADMIN'

  const [retry, setRetry] = useState(0)
  // which login (and retry) the loaded ids belong to: another user logging in changes the key, so the old ids are never shown
  const key = `${user?.id}:${retry}`
  const [state, setState] = useState({ key: null, ids: new Set(), error: '' })
  const [pending, setPending] = useState(() => new Set())

  useEffect(() => {
    if (!enabled) return
    let active = true
    api('/me/bookmarks')
      .then((data) => active && setState({ key, ids: new Set(data.bookmarks.map((b) => b.activityId)), error: '' }))
      .catch((err) => active && setState({ key, ids: new Set(), error: err.message }))
    return () => {
      active = false
    }
  }, [enabled, key])

  const status = !enabled ? 'idle' : state.key !== key ? 'loading' : state.error ? 'error' : 'ready'

  function setSaved(activityId, saved) {
    setState((s) => {
      if (s.key !== key) return s // the user changed meanwhile
      const ids = new Set(s.ids)
      if (saved) ids.add(activityId)
      else ids.delete(activityId)
      return { ...s, ids }
    })
  }

  function setBusy(activityId, busy) {
    setPending((p) => {
      const next = new Set(p)
      if (busy) next.add(activityId)
      else next.delete(activityId)
      return next
    })
  }

  // Optimistic: the button flips at once and flips back if the server says no. Rejects with the ApiError so the button can show it.
  async function toggle(activityId) {
    if (status !== 'ready' || pending.has(activityId)) return
    const wasSaved = state.ids.has(activityId)
    setSaved(activityId, !wasSaved)
    setBusy(activityId, true)
    try {
      await api(`/activities/${activityId}/bookmark`, { method: wasSaved ? 'DELETE' : 'POST' })
    } catch (err) {
      setSaved(activityId, wasSaved)
      throw err
    } finally {
      setBusy(activityId, false)
    }
  }

  const value = {
    status,
    isBookmarked: (activityId) => status === 'ready' && state.ids.has(activityId),
    isPending: (activityId) => pending.has(activityId),
    toggle,
    reload: () => setRetry((n) => n + 1),
  }

  return <BookmarksContext value={value}>{children}</BookmarksContext>
}
