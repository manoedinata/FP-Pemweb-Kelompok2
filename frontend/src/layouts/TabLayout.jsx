import { NavLink, Outlet } from 'react-router'

// Shared by the Dashboard and Admin layouts: a title, a row of tab links and the tab content
export default function TabLayout({ title, tabs }) {
  return (
    <>
      <h1>{title}</h1>
      <nav className="tabs">
        {tabs.map(([to, label]) => (
          <NavLink key={to} to={to} end={to === '.'}>{label}</NavLink>
        ))}
      </nav>
      <Outlet />
    </>
  )
}
