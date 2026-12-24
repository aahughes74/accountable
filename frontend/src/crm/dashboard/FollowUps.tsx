import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { Clock } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { dueText } from '../../lib/dates'
import { save } from '../records'
import type { FollowUp } from '../types'
import { recordLink } from './recordLink'

async function mark(client: QueryClient, id: number, done: boolean) {
  try {
    await save(client, '/activities', id, { done })
    return true
  } catch {
    toast.error('The follow-up could not be saved. Try again.')
    return false
  }
}

function Row({ followUp }: { followUp: FollowUp }) {
  const client = useQueryClient()
  const [ticked, setTicked] = useState(false)
  const who = [followUp.contact_name ?? followUp.deal_name, followUp.organization_name]
    .filter(Boolean)
    .join(', ')

  async function done() {
    setTicked(true)
    // The row goes once it is saved, so Undo must not depend on it
    if (await mark(client, followUp.id, true)) {
      toast('Follow-up marked done', {
        duration: 10_000,
        action: { label: 'Undo', onClick: () => void mark(client, followUp.id, false) },
      })
    } else {
      setTicked(false)
    }
  }

  return (
    <li className="flex items-center gap-3 py-2.5">
      <input
        type="checkbox"
        className="size-[18px] flex-none cursor-pointer accent-green-dark"
        aria-label={`Mark done: ${followUp.description}`}
        checked={ticked}
        disabled={ticked}
        onChange={() => void done()}
      />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{followUp.description}</p>
        <Link to={recordLink(followUp)} className="block text-[13px] text-mist hover:underline">
          {who}
        </Link>
      </div>
      <span
        className={`inline-flex items-center gap-[5px] font-mono text-xs whitespace-nowrap ${followUp.overdue ? 'rounded-[7px] bg-raspberry-dark py-[3px] pr-2 pl-1.5 text-white' : 'text-mist'}`}
      >
        {followUp.overdue && <Clock size={13} aria-hidden="true" />}
        {dueText(followUp.follow_up_date!)}
      </span>
    </li>
  )
}

export default function FollowUps({
  followUps,
  overdue,
}: {
  followUps: FollowUp[]
  overdue: number
}) {
  return (
    // Takes the height of the charts beside it, and a longer list scrolls inside
    <div className="relative min-h-[420px]">
      <section
        aria-label="Follow-ups"
        className="absolute inset-x-0 top-0 flex max-h-full flex-col rounded-3xl bg-midnight px-6 pt-6 pb-3.5 text-white"
      >
        <h2 className="mb-2 flex justify-between text-base font-semibold">
          Follow-ups <span>{overdue} overdue</span>
        </h2>
        {followUps.length === 0 ? (
          <p className="pb-2.5 text-mist">No follow-ups left.</p>
        ) : (
          <ul className="min-h-0 overflow-y-auto [scrollbar-color:var(--color-muted)_transparent] [scrollbar-width:thin]">
            {followUps.map((followUp) => (
              <Row key={followUp.id} followUp={followUp} />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
