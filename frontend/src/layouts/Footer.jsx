import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext.jsx'
import { CATEGORIES } from '../lib/categories.js'

const YEAR = new Date().getFullYear()

export default function Footer() {
  const { user } = useAuth()
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <Link to="/" className="logo">StudentHub ITS</Link>
          <p>Info event, beasiswa, seminar, lomba, dan prestasi mahasiswa ITS dalam satu tempat.</p>
        </div>
        <nav className="footer-links" aria-label="Jelajahi">
          <h2>Jelajahi</h2>
          {CATEGORIES.map((c) => (
            <Link key={c.slug} to={`/kategori/${c.slug}`}>{c.label}</Link>
          ))}
          <Link to="/apresiasits">ApresiasITS</Link>
        </nav>
        <nav className="footer-links" aria-label="Akun">
          <h2>Akun</h2>
          {user ? (
            <>
              <Link to="/dashboard">Dashboard</Link>
              <Link to="/profil">Profil Saya</Link>
            </>
          ) : (
            <>
              <Link to="/login">Login</Link>
              <Link to="/register">Daftar</Link>
            </>
          )}
        </nav>
      </div>
      <p className="footer-bottom">&copy; {YEAR} StudentHub ITS</p>
    </footer>
  )
}
