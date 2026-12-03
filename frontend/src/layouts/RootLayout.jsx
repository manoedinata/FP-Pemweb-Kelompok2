import { Outlet, useLocation, useMatches } from 'react-router'
import Navbar from './Navbar.jsx'
import Footer from './Footer.jsx'

export default function RootLayout() {
  const { pathname } = useLocation()
  // browser tab title from the deepest route with handle.title(params), e.g. "Beasiswa · StudentHub ITS"
  const match = useMatches().findLast((m) => m.handle?.title)
  const pageTitle = match?.handle.title(match.params)
  return (
    <div className="flex min-h-screen flex-col">
      <title>{pageTitle ? `${pageTitle} · StudentHub ITS` : 'StudentHub ITS'}</title>
      {/* key remounts the navbar on navigation, closing the mobile menu and user dropdown */}
      <Navbar key={pathname} />
      {/* same width as the navbar and footer: 1rem gutters, 2rem and max 1280px from the nav breakpoint */}
      <main className="mx-auto w-full max-w-[calc(1280px+4rem)] flex-1 px-4 py-8 nav:px-8">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
