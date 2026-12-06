import { useState } from 'react'
import { useBookmarks } from '../bookmarks/bookmarksContext.js'

const BUTTON = 'inline-flex size-9 shrink-0 items-center justify-center rounded-control border transition-colors duration-150 ease-soft active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50'
const OFF = 'border-border bg-surface text-fg-secondary hover:bg-raised hover:text-fg'
const ON = 'border-accent bg-accent-soft text-accent'

// Icon button on every card and on the detail page. Only logged in students see it (Brief §4.1).
// Props: activityId. All state lives in BookmarkProvider.
export default function BookmarkButton({ activityId }) {
  const { status, isBookmarked, toggle, reload } = useBookmarks()
  const [error, setError] = useState('')

  if (status === 'idle') return null

  const saved = isBookmarked(activityId)

  async function handleClick() {
    setError('')
    // the one request for the saved list failed: a click tries it again
    if (status === 'error') return reload()
    try {
      await toggle(activityId)
    } catch (err) {
      setError(err.message)
    }
  }

  const title =
    error ||
    (status === 'error' ? 'Gagal memuat daftar tersimpan, klik untuk mencoba lagi' : saved ? 'Hapus dari tersimpan' : 'Simpan kegiatan')

  return (
    <>
      <button
        type="button"
        className={`${BUTTON} ${saved ? ON : OFF}`}
        aria-label="Simpan kegiatan"
        aria-pressed={status === 'ready' ? saved : undefined}
        title={title}
        disabled={status === 'loading'}
        onClick={handleClick}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
          <path d="M6 3h12v18l-6-4-6 4z" />
        </svg>
      </button>
      {/* the icon flips back on failure; screen readers also get the reason */}
      {error && <span role="alert" className="sr-only">{error}</span>}
    </>
  )
}
