import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext.jsx'
import { useAuthLink } from '../auth/redirect.js'
import { CATEGORIES } from '../lib/categories.js'

const AVATAR = 'inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-accent object-cover text-[13px] font-medium text-white'

// every dropdown row (category links, account links, Logout, Login on mobile) looks the same
const ROW = 'block w-full border-t border-hairline px-4 py-3 text-left text-fg no-underline transition-colors duration-150 ease-soft hover:bg-raised hover:text-fg'

const ICON_BUTTON = 'inline-flex h-9 items-center rounded-control border border-border bg-surface px-3 text-fg-secondary transition-colors duration-150 ease-soft hover:bg-raised hover:text-fg aria-expanded:border-accent aria-expanded:bg-accent-soft aria-expanded:text-accent nav:hidden'

// open popups fade in; closed ones are hidden
const popup = (open) => (open ? 'flex animate-menu-in motion-reduce:animate-none' : 'hidden')

function Avatar({ user }) {
  const [broken, setBroken] = useState(false)
  if (user.photoUrl && !broken) {
    return <img className={AVATAR} src={user.photoUrl} alt="" onError={() => setBroken(true)} />
  }
  const initials = user.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
  return <span className={AVATAR} aria-hidden="true">{initials}</span>
}

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const loginLink = useAuthLink('/login')
  // which popup is open: 'search' / 'menu' (mobile only) or 'user' (desktop account dropdown)
  const [panel, setPanel] = useState(null)
  const searchRef = useRef(null)
  const headerRef = useRef(null)

  useEffect(() => {
    if (panel === 'search') searchRef.current.focus()
    if (!panel) return
    // close any open popup on a click outside the navbar or on Escape
    const onPointerDown = (e) => { if (!headerRef.current.contains(e.target)) setPanel(null) }
    const onKeyDown = (e) => { if (e.key === 'Escape') setPanel(null) }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [panel])

  // "/" (outside text fields) or Ctrl/Cmd+K jumps to search; on mobile it opens the search bar first
  useEffect(() => {
    function onKeyDown(e) {
      const typing = e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"]')
      const slash = e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey
      const ctrlK = e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)
      if (!slash && !ctrlK) return
      e.preventDefault()
      if (searchRef.current.offsetParent) searchRef.current.focus()
      else setPanel('search')
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  function toggle(name) {
    setPanel(panel === name ? null : name)
  }

  function onSearch(e) {
    e.preventDefault()
    const q = new FormData(e.currentTarget).get('q').trim()
    navigate(q ? `/cari?q=${encodeURIComponent(q)}` : '/cari')
  }

  async function onLogout() {
    // leave guarded pages first, or RequireAuth redirects to /login?next= once user is null
    await navigate('/')
    await logout()
  }

  // account links: in the avatar dropdown on desktop, inside the Menu dropdown on mobile
  const account = user && (
    <>
      <div className="flex items-center gap-3 px-4 py-3 [overflow-wrap:anywhere]">
        <Avatar user={user} />
        <div className="flex min-w-0 flex-col">
          <strong className="font-medium">{user.name}</strong>
          <span className="text-[13px] text-fg-secondary">{user.email}</span>
        </div>
      </div>
      <Link to="/dashboard" className={`${ROW} nav:py-2`}>Dashboard</Link>
      <Link to="/profil" className={`${ROW} nav:py-2`}>Profil Saya</Link>
      {user.role === 'ADMIN' && <Link to="/admin" className={`${ROW} nav:py-2`}>Admin</Link>}
      <button type="button" className={`${ROW} nav:py-2`} onClick={onLogout}>Logout</button>
    </>
  )

  return (
    <header
      ref={headerRef}
      className="relative flex flex-wrap items-center justify-between gap-3 border-b border-hairline bg-surface px-4 py-3 nav:grid nav:grid-cols-[1fr_minmax(200px,320px)_1fr] nav:px-[max(2rem,calc((100%-1280px)/2))]"
    >
      <Link to="/" className="whitespace-nowrap text-lg font-semibold text-accent no-underline">StudentHub ITS</Link>
      {/* on mobile the search bar sits on its own row under the navbar */}
      <form
        id="nav-search"
        role="search"
        className={`group relative order-1 basis-full nav:order-none nav:block ${panel === 'search' ? 'block' : 'hidden'}`}
        onSubmit={onSearch}
      >
        <input
          ref={searchRef}
          type="search"
          name="q"
          placeholder="Cari kegiatan"
          aria-label="Cari kegiatan"
          aria-keyshortcuts="/ Control+K Meta+K"
          className="h-9 w-full rounded-control border border-border bg-surface pr-9 pl-3 text-fg placeholder:text-fg-muted focus-visible:border-accent focus-visible:outline-offset-0"
        />
        {/* keyboard shortcut hint as a keycap, hidden once the field has focus */}
        <kbd
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-2 min-w-5 -translate-y-1/2 rounded border border-b-2 border-border px-1.5 text-center font-sans text-xs/5 text-fg-muted group-focus-within:hidden"
        >
          /
        </kbd>
      </form>
      <div className="flex items-center gap-2 nav:justify-self-end nav:gap-4">
        <div
          id="nav-menu"
          className={`${popup(panel === 'menu')} absolute inset-x-0 top-full z-10 flex-col border-b border-hairline bg-surface shadow-float nav:static nav:flex nav:animate-none nav:flex-row nav:items-center nav:gap-4 nav:border-0 nav:shadow-none`}
        >
          <nav className="flex flex-col nav:flex-row nav:gap-4 nav:whitespace-nowrap">
            {[...CATEGORIES.map((c) => [`/kategori/${c.slug}`, c.label]), ['/apresiasits', 'ApresiasITS']].map(([to, label]) => (
              <NavLink
                key={to}
                to={to}
                className={`${ROW} nav:border-0 nav:p-0 nav:text-fg-secondary nav:hover:bg-transparent nav:hover:text-fg aria-[current=page]:font-medium aria-[current=page]:text-accent nav:aria-[current=page]:text-accent`}
              >
                {label}
              </NavLink>
            ))}
          </nav>
          {user ? (
            <div className="flex flex-col border-t border-hairline nav:hidden">{account}</div>
          ) : (
            <Link
              to={loginLink}
              className={`${ROW} nav:inline-flex nav:h-9 nav:w-auto nav:items-center nav:rounded-control nav:border nav:border-accent nav:bg-accent nav:px-4 nav:py-0 nav:font-medium nav:text-white nav:hover:bg-accent-hover nav:hover:text-white`}
            >
              Login
            </Link>
          )}
        </div>
        <button
          type="button"
          className={ICON_BUTTON}
          aria-label="Cari"
          aria-expanded={panel === 'search'}
          aria-controls="nav-search"
          onClick={() => toggle('search')}
        >
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
        </button>
        {user && (
          <div className="relative hidden nav:block">
            <button
              type="button"
              className="flex rounded-full aria-expanded:outline-2 aria-expanded:outline-offset-2 aria-expanded:outline-accent"
              aria-label="Menu akun"
              aria-expanded={panel === 'user'}
              aria-controls="user-menu-items"
              onClick={() => toggle('user')}
            >
              <Avatar user={user} />
            </button>
            <div
              id="user-menu-items"
              className={`${popup(panel === 'user')} absolute top-[calc(100%+0.5rem)] right-0 z-10 max-w-[calc(100vw-2rem)] min-w-60 flex-col overflow-hidden rounded-card border border-hairline bg-surface shadow-float`}
            >
              {account}
            </div>
          </div>
        )}
        <button
          type="button"
          className={ICON_BUTTON}
          aria-expanded={panel === 'menu'}
          aria-controls="nav-menu"
          onClick={() => toggle('menu')}
        >
          Menu
        </button>
      </div>
    </header>
  )
}
