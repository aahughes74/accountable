import {
  Briefcase,
  Building2,
  LayoutDashboard,
  SquareKanban,
  User,
  type LucideIcon,
} from 'lucide-react'
import { NavLink } from 'react-router'

type Section = { path: string; name: string; icon: LucideIcon }

const sections: Section[] = [
  { path: '/', name: 'Dashboard', icon: LayoutDashboard },
  { path: '/organizations', name: 'Organizations', icon: Building2 },
  { path: '/contacts', name: 'Contacts', icon: User },
  { path: '/deals', name: 'Deals', icon: Briefcase },
  { path: '/pipeline', name: 'Pipeline', icon: SquareKanban },
]

function Logo() {
  return (
    <svg
      width="30"
      height="30"
      viewBox="0 0 30 30"
      role="img"
      aria-label="Accountable"
      className="mx-auto mb-[26px]"
    >
      <rect width="30" height="30" rx="9" className="fill-midnight" />
      <path
        d="M8 15.5l4.8 5L22 10"
        fill="none"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-green"
      />
    </svg>
  )
}

export default function Sidebar() {
  return (
    <aside className="sticky top-0 h-screen bg-white px-2 py-[22px]">
      <Logo />
      <nav aria-label="Sections" className="grid gap-2">
        {sections.map(({ path, name, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === '/'}
            className={({ isActive }) =>
              `grid justify-items-center gap-1 rounded-[14px] px-0.5 py-2.5 text-[12.5px] font-medium ${
                isActive ? 'bg-midnight text-white' : 'text-muted hover:bg-page'
              }`
            }
          >
            <Icon size={18} aria-hidden="true" />
            {name}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}
