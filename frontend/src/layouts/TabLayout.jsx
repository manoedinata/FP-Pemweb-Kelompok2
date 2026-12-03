import { NavLink, Outlet } from 'react-router'

// Shared by the Dashboard and Admin layouts: a title, a row of tab links and the tab content
export default function TabLayout({ title, tabs }) {
  return (
    <>
      <h1>{title}</h1>
      <nav className="mb-6 flex flex-wrap gap-x-2 border-b border-hairline">
        {tabs.map(([to, label]) => (
          <NavLink
            key={to}
            to={to}
            end={to === '.'}
            className="-mb-px border-b-2 border-transparent px-3 py-2 whitespace-nowrap text-fg-secondary no-underline transition-colors duration-150 ease-soft hover:text-fg aria-[current=page]:border-accent aria-[current=page]:font-medium aria-[current=page]:text-accent"
          >
            {label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </>
  )
}
