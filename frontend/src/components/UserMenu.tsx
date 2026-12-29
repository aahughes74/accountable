import { useQuery } from '@tanstack/react-query'
import { Check, LogOut } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { request } from '../api'
import { signOut } from '../lib/auth'
import { useTheme, type Choice } from '../lib/theme'

const THEMES: { value: Choice; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'System' },
]

const ITEM =
  'flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 data-highlighted:bg-page'

/** The first letters of the first and last words of a name, or the first letter of an email. */
function initials({ name, email }: { name: string; email: string }) {
  const words = name === email ? [email] : name.trim().split(/\s+/)
  const ends = words.length > 1 ? [words[0], words.at(-1)!] : words
  return ends.map((word) => word.charAt(0).toUpperCase()).join('')
}

/** The signed-in person's initials, with the theme and signing out behind them (A11, A12). */
export default function UserMenu() {
  const { choice, choose } = useTheme()
  const { data: me } = useQuery({
    queryKey: ['me'],
    queryFn: () => request<{ name: string; email: string }>('/me'),
  })

  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger
        aria-label="User menu"
        className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-selected font-semibold text-on-selected"
      >
        {me && initials(me)}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-30 min-w-[220px] rounded-2xl bg-raised p-2 shadow-xl shadow-shadow"
        >
          {me && (
            <DropdownMenu.Label className="px-2.5 py-2">
              <p className="font-semibold">{me.name}</p>
              {me.email !== me.name && <p className="text-[13px] text-muted">{me.email}</p>}
            </DropdownMenu.Label>
          )}
          <DropdownMenu.RadioGroup
            aria-label="Theme"
            value={choice}
            onValueChange={(value) => choose(value as Choice)}
            className="mt-1"
          >
            <p aria-hidden="true" className="px-2.5 py-1 text-xs font-semibold text-muted">
              Theme
            </p>
            {THEMES.map(({ value, label }) => (
              <DropdownMenu.RadioItem key={value} value={value} className={ITEM}>
                {label}
                <DropdownMenu.ItemIndicator>
                  <Check size={15} aria-hidden="true" />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
          <DropdownMenu.Item className={`${ITEM} mt-2`} onSelect={() => void signOut()}>
            Sign out
            <LogOut size={15} aria-hidden="true" />
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
