import { Command } from 'cmdk'
import { Search } from 'lucide-react'
import { useState, type FocusEvent, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'
import { button } from '../../components/ui/styles'
import { useDeals } from '../deals/queries'
import { useContacts, useOrganizations, type Kind } from '../records'
import { match } from './match'

const NOTE = 'px-2.5 py-2 text-muted'

/** Finds any organization, contact or deal by name, from every page (S1 to S7). */
export default function SearchBox() {
  const [text, setText] = useState('')
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  const showing = open && text.trim() !== ''

  function choose(address: string) {
    setText('')
    setOpen(false)
    void navigate(address)
  }

  function leave(event: FocusEvent) {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
  }

  function keys(event: KeyboardEvent) {
    if (event.key === 'Escape') setOpen(false)
  }

  return (
    <Command
      shouldFilter={false}
      label="Search all records"
      className="relative w-[380px]"
      onBlur={leave}
      onFocus={() => setOpen(true)}
      onKeyDown={keys}
    >
      <div className="flex items-center gap-2 rounded-xl bg-panel px-3 text-muted focus-within:outline-3 focus-within:outline-cerulean">
        <Search size={16} aria-hidden="true" />
        <Command.Input
          className="w-full bg-transparent py-2.5 text-ink outline-none placeholder:text-muted"
          placeholder="Search all records"
          aria-expanded={showing}
          value={text}
          onValueChange={(value) => {
            setText(value)
            setOpen(true)
          }}
        />
      </div>
      {showing && <Results text={text} choose={choose} />}
    </Command>
  )
}

/** Drawn only while there is something to look for, so that the lists aren't loaded before then. */
function Results({ text, choose }: { text: string; choose: (address: string) => void }) {
  const organizations = useOrganizations()
  const contacts = useContacts()
  const deals = useDeals()
  const lists = [organizations, contacts, deals]

  const groups: { heading: string; kind: Kind; found: ReturnType<typeof match<Result>> }[] = [
    {
      heading: 'Organizations',
      kind: 'organizations',
      found: match<Result>(organizations.data ?? [], text),
    },
    { heading: 'Contacts', kind: 'contacts', found: match<Result>(contacts.data ?? [], text) },
    { heading: 'Deals', kind: 'deals', found: match<Result>(deals.data ?? [], text) },
  ]
  const failed = lists.filter((list) => list.isError && !list.data)
  const loading = lists.some((list) => !list.data)

  return (
    <div
      // Keeps the focus in the box when the list is clicked
      onMouseDown={(event) => event.preventDefault()}
      role="presentation"
      className="absolute top-full right-0 left-0 z-20 mt-1.5 max-h-[70vh] overflow-y-auto rounded-2xl bg-raised p-2 shadow-xl shadow-shadow"
    >
      {failed.length > 0 ? (
        <div role="alert" className="grid justify-items-start gap-2 px-2.5 py-2">
          <p>The records could not be loaded. Check that the app is still running.</p>
          <button
            type="button"
            className={button.quiet}
            // Or the list would take Enter as choosing a result
            onKeyDown={(event) => event.key === 'Enter' && event.stopPropagation()}
            onClick={() => failed.forEach((list) => void list.refetch())}
          >
            Try again
          </button>
        </div>
      ) : loading ? (
        <p role="status" className={NOTE}>
          Loading records
        </p>
      ) : (
        <Command.List>
          {groups.every((group) => !group.found.shown.length) && (
            <p className={NOTE}>No records match your search</p>
          )}
          {groups.map(
            ({ heading, kind, found }) =>
              found.shown.length > 0 && (
                <Command.Group
                  key={kind}
                  heading={heading}
                  className="**:[[cmdk-group-heading]]:px-2.5 **:[[cmdk-group-heading]]:py-1 **:[[cmdk-group-heading]]:text-xs **:[[cmdk-group-heading]]:font-semibold **:[[cmdk-group-heading]]:text-muted"
                >
                  {found.shown.map((record) => (
                    <Command.Item
                      key={record.id}
                      value={`${kind}-${record.id}`}
                      onSelect={() => choose(`/${kind}/${record.id}`)}
                      className="flex cursor-pointer items-baseline justify-between gap-3 rounded-lg px-2.5 py-2 data-[selected=true]:bg-page"
                    >
                      <span className="font-medium">{record.name}</span>
                      {record.organization_name && (
                        <span className="text-[13px] text-muted">{record.organization_name}</span>
                      )}
                    </Command.Item>
                  ))}
                  {found.more > 0 && (
                    <p className="px-2.5 py-1 text-[13px] text-muted">
                      {found.more} more. Type more to narrow the list.
                    </p>
                  )}
                </Command.Group>
              ),
          )}
        </Command.List>
      )}
    </div>
  )
}

type Result = { id: number; name: string; organization_name?: string | null }
