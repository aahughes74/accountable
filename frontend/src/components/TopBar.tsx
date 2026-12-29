import SearchBox from '../crm/search/SearchBox'
import UserMenu from './UserMenu'

export default function TopBar() {
  return (
    <header className="sticky top-0 z-10 flex h-[68px] items-center justify-between gap-4 bg-page px-[30px]">
      <SearchBox />
      <UserMenu />
    </header>
  )
}
