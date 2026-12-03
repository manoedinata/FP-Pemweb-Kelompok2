import { Outlet, useLocation } from 'react-router'
import Navbar from './Navbar.jsx'

export default function RootLayout() {
  const { pathname } = useLocation()
  return (
    <>
      {/* key remounts the navbar on navigation, closing the mobile menu and user dropdown */}
      <Navbar key={pathname} />
      <main className="container">
        <Outlet />
      </main>
      <footer className="footer">
        <p>StudentHub ITS</p>
      </footer>
    </>
  )
}
