import {
  Briefcase,
  Building2,
  LayoutDashboard,
  SquareKanban,
  User,
  type LucideIcon,
} from 'lucide-react'
import { NavLink } from 'react-router'
import Logo from './Logo'

type Section = { path: string; name: string; icon: LucideIcon }

const sections: Section[] = [
  { path: '/', name: 'Dashboard', icon: LayoutDashboard },
  { path: '/organizations', name: 'Organizations', icon: Building2 },
  { path: '/contacts', name: 'Contacts', icon: User },
  { path: '/deals', name: 'Deals', icon: Briefcase },
  { path: '/pipeline', name: 'Pipeline', icon: SquareKanban },
]

const ITEM =
  'grid justify-items-center gap-1 rounded-[14px] px-0.5 py-2.5 text-[12.5px] font-medium'

export default function Sidebar() {
  return (
    <aside className="sticky top-0 h-screen bg-panel px-2 py-[22px]">
      <Logo className="mx-auto mb-[26px]" />
      <nav aria-label="Sections" className="grid gap-2">
        {sections.map(({ path, name, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === '/'}
            className={({ isActive }) =>
              `${ITEM} ${isActive ? 'bg-selected text-on-selected' : 'text-muted hover:bg-page'}`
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
