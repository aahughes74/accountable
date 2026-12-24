import { Command } from 'cmdk'
import { Check, ChevronDown } from 'lucide-react'
import { Popover } from 'radix-ui'
import { useState } from 'react'
import { input } from './styles'

export type Option = { value: number; label: string; detail?: string | null }
export type OptionGroup = { heading?: string; options: Option[] }

type Props = {
  id: string
  value: number | null
  groups: OptionGroup[]
  onChange: (value: number | null) => void
  placeholder: string
  /** The entry that empties the field. Left out when the field can't be emptied. */
  noneLabel?: string
  invalid?: boolean
}

/** Hundreds of entries are slow to draw, so the rest are found by typing. */
const SHOWN = 50

const ITEM =
  'flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 data-[selected=true]:bg-highlight'

/** The matching entries to draw, group by group, and how many more there are. */
function matching(groups: OptionGroup[], wanted: string) {
  const shown: OptionGroup[] = []
  let room = SHOWN
  let hidden = 0
  for (const group of groups) {
    const matches = group.options.filter((option) => option.label.toLowerCase().includes(wanted))
    const options = matches.slice(0, room)
    room -= options.length
    hidden += matches.length - options.length
    shown.push({ ...group, options })
  }
  return { shown, hidden }
}

/** A searchable picker. */
export default function Combobox({
  id,
  value,
  groups,
  onChange,
  placeholder,
  noneLabel,
  invalid,
}: Props) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const chosen = groups.flatMap((group) => group.options).find((option) => option.value === value)

  const wanted = search.trim().toLowerCase()
  const { shown, hidden } = matching(groups, wanted)

  function pick(next: number | null) {
    onChange(next)
    setOpen(false)
    setSearch('')
  }

  return (
    <Popover.Root open={open} onOpenChange={setOpen} modal>
      <Popover.Trigger
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-invalid={invalid || undefined}
        className={`${input} flex items-center justify-between gap-2 text-left`}
      >
        <span className={chosen ? '' : 'text-muted'}>{chosen?.label ?? placeholder}</span>
        <ChevronDown size={16} aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={4}
          className="z-[60] w-(--radix-popover-trigger-width) rounded-2xl bg-popover p-2 shadow-lg shadow-midnight/25"
        >
          <Command shouldFilter={false} label={placeholder}>
            <Command.Input
              className={input}
              placeholder="Search"
              value={search}
              onValueChange={setSearch}
            />
            <Command.List className="mt-2 max-h-60 overflow-y-auto">
              <Command.Empty className="px-2.5 py-2 text-muted">No matches</Command.Empty>
              {noneLabel && !wanted && (
                <Command.Item
                  value="none"
                  onSelect={() => pick(null)}
                  className={`${ITEM} text-muted`}
                >
                  {noneLabel}
                </Command.Item>
              )}
              {shown.map(
                (group, index) =>
                  group.options.length > 0 && (
                    <Command.Group
                      key={index}
                      heading={group.heading}
                      className="**:[[cmdk-group-heading]]:px-2.5 **:[[cmdk-group-heading]]:py-1 **:[[cmdk-group-heading]]:text-xs **:[[cmdk-group-heading]]:text-muted"
                    >
                      {group.options.map((option) => (
                        <Command.Item
                          key={option.value}
                          value={String(option.value)}
                          onSelect={() => pick(option.value)}
                          className={ITEM}
                        >
                          <span>
                            {option.label}
                            {option.detail && (
                              <span className="ml-2 text-[13px] text-muted">{option.detail}</span>
                            )}
                          </span>
                          {option.value === value && <Check size={15} aria-hidden="true" />}
                        </Command.Item>
                      ))}
                    </Command.Group>
                  ),
              )}
              {hidden > 0 && (
                <p className="px-2.5 py-2 text-[13px] text-muted">
                  {hidden} more. Type to narrow the list.
                </p>
              )}
            </Command.List>
          </Command>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
