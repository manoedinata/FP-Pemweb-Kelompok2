import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext.jsx'
import { CATEGORIES } from '../lib/categories.js'

function Avatar({ user }) {
  const [broken, setBroken] = useState(false)
  if (user.photoUrl && !broken) {
    return <img className="avatar" src={user.photoUrl} alt="" onError={() => setBroken(true)} />
  }
  const initials = user.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
  return <span className="avatar" aria-hidden="true">{initials}</span>
}

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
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
      <div className="account-header">
        <Avatar user={user} />
        <div>
          <strong>{user.name}</strong>
          <span>{user.email}</span>
        </div>
      </div>
      <Link to="/dashboard">Dashboard</Link>
      <Link to="/profil">Profil Saya</Link>
      {user.role === 'ADMIN' && <Link to="/admin">Admin</Link>}
      <button type="button" onClick={onLogout}>Logout</button>
    </>
  )

  return (
    <header ref={headerRef} className="navbar">
      <Link to="/" className="logo">StudentHub ITS</Link>
      <form id="nav-search" role="search" className={panel === 'search' ? 'nav-search open' : 'nav-search'} onSubmit={onSearch}>
        <input
          ref={searchRef}
          type="search"
          name="q"
          placeholder="Cari kegiatan..."
          aria-label="Cari kegiatan"
          aria-keyshortcuts="/ Control+K Meta+K"
        />
        <kbd className="search-hint" aria-hidden="true">/</kbd>
      </form>
      <div className="nav-right">
        <div id="nav-menu" className={panel === 'menu' ? 'nav-menu open' : 'nav-menu'}>
          <nav className="nav-links">
            {CATEGORIES.map((c) => (
              <NavLink key={c.slug} to={`/kategori/${c.slug}`}>{c.label}</NavLink>
            ))}
            <NavLink to="/apresiasits">ApresiasITS</NavLink>
          </nav>
          {user
            ? <div className="menu-account mobile-only">{account}</div>
            : <Link to="/login" className="button">Login</Link>}
        </div>
        <button
          type="button"
          className="icon-button mobile-only"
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
          <div className={panel === 'user' ? 'user-menu desktop-only open' : 'user-menu desktop-only'}>
            <button
              type="button"
              className="avatar-button"
              aria-label="Menu akun"
              aria-expanded={panel === 'user'}
              aria-controls="user-menu-items"
              onClick={() => toggle('user')}
            >
              <Avatar user={user} />
            </button>
            <div id="user-menu-items" className="user-menu-items">{account}</div>
          </div>
        )}
        <button
          type="button"
          className="icon-button mobile-only"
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
