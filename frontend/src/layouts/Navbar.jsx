import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router'
import { useAuth } from '../auth/AuthContext.jsx'
import { CATEGORIES } from '../lib/categories.js'

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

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

  return (
    <header className="navbar">
      <Link to="/" className="logo">StudentHub ITS</Link>
      <button
        type="button"
        className="menu-toggle"
        aria-expanded={open}
        aria-controls="nav-menu"
        onClick={() => setOpen(!open)}
      >
        Menu
      </button>
      <div id="nav-menu" className={open ? 'nav-menu open' : 'nav-menu'}>
        <form role="search" onSubmit={onSearch}>
          <input type="search" name="q" placeholder="Cari kegiatan..." aria-label="Cari kegiatan" />
        </form>
        <div className="nav-right">
          <nav className="nav-links">
            {CATEGORIES.map((c) => (
              <NavLink key={c.slug} to={`/kategori/${c.slug}`}>{c.label}</NavLink>
            ))}
            <NavLink to="/apresiasits">ApresiasITS</NavLink>
          </nav>
          {user ? (
            <details className="user-menu">
              <summary>{user.name}</summary>
              <div className="user-menu-items">
                <Link to="/dashboard">Dashboard</Link>
                <Link to="/profil">Profil Saya</Link>
                {user.role === 'ADMIN' && <Link to="/admin">Admin</Link>}
                <button type="button" onClick={onLogout}>Logout</button>
              </div>
            </details>
          ) : (
            <Link to="/login" className="button">Login</Link>
          )}
        </div>
      </div>
    </header>
  )
}
