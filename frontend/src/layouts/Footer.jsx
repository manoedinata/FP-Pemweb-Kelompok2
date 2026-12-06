import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext.jsx'
import { useAuthLink } from '../auth/redirect.js'
import { CATEGORIES } from '../lib/categories.js'

const YEAR = new Date().getFullYear()
const LINK = 'text-inherit no-underline hover:text-accent'

export default function Footer() {
  const { user } = useAuth()
  const loginLink = useAuthLink('/login')
  const registerLink = useAuthLink('/register')
  return (
    <footer className="border-t border-hairline bg-surface px-4 pt-8 pb-4 text-fg-secondary nav:px-[max(2rem,calc((100%-1280px)/2))]">
      <div className="grid grid-cols-2 gap-6 sm:grid-cols-[2fr_1fr_1fr]">
        <div className="col-span-full sm:col-span-1">
          <Link to="/" className="text-lg font-semibold text-accent no-underline">StudentHub ITS</Link>
          <p className="mt-2 max-w-[36ch]">Info event, beasiswa, seminar, lomba, dan prestasi mahasiswa ITS dalam satu tempat</p>
        </div>
        <nav className="flex flex-col gap-2" aria-label="Jelajahi">
          <h2 className="m-0 mb-1 text-[15px] text-fg">Jelajahi</h2>
          {CATEGORIES.map((c) => (
            <Link className={LINK} key={c.slug} to={`/kategori/${c.slug}`}>{c.label}</Link>
          ))}
          <Link className={LINK} to="/apresiasits">ApresiasITS</Link>
        </nav>
        <nav className="flex flex-col gap-2" aria-label="Akun">
          <h2 className="m-0 mb-1 text-[15px] text-fg">Akun</h2>
          {user ? (
            <>
              <Link className={LINK} to="/dashboard">Dashboard</Link>
              <Link className={LINK} to="/profil">Profil Saya</Link>
            </>
          ) : (
            <>
              <Link className={LINK} to={loginLink}>Login</Link>
              <Link className={LINK} to={registerLink}>Daftar</Link>
            </>
          )}
        </nav>
      </div>
      <p className="mt-8 border-t border-hairline pt-4 text-center text-[13px] text-fg-muted nav:text-left">&copy; {YEAR} StudentHub ITS</p>
    </footer>
  )
}
