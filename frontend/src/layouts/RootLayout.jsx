import { Outlet, useLocation, useMatches } from 'react-router'
import Navbar from './Navbar.jsx'
import Footer from './Footer.jsx'

export default function RootLayout() {
  const { pathname } = useLocation()
  // browser tab title from the deepest route with handle.title(params), e.g. "Beasiswa · StudentHub ITS"
  const match = useMatches().findLast((m) => m.handle?.title)
  const pageTitle = match?.handle.title(match.params)
  return (
    <>
      <title>{pageTitle ? `${pageTitle} · StudentHub ITS` : 'StudentHub ITS'}</title>
      {/* key remounts the navbar on navigation, closing the mobile menu and user dropdown */}
      <Navbar key={pathname} />
      <main className="container">
        <Outlet />
      </main>
      <Footer />
    </>
  )
}
