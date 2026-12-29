import { useQueryClient } from '@tanstack/react-query'
import { ArrowRight, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Empty, Loading, LoadError } from '../../components/States'
import { button, link, panel } from '../../components/ui/styles'
import { dateTime, localDate, longDate } from '../../lib/dates'
import { useForms } from '../forms'
import { save, useTimeline } from '../records'
import { stageOf } from '../stages'
import type { Activity, TimelineEntry } from '../types'
import { ACTIVITY_TYPES, whoDid } from './types'

type Props = { kind: 'contacts' | 'deals'; id: number }

export default function Timeline({ kind, id }: Props) {
  const { data, isError, refetch } = useTimeline(kind, id)
  const forms = useForms()
  const log = () => forms.logActivity(kind === 'contacts' ? { contact_id: id } : { deal_id: id })
  const add = (
    <button type="button" className={button.main} onClick={log}>
      <Plus size={18} aria-hidden="true" />
      Log activity
    </button>
  )

  return (
    <section aria-label="Timeline" className={panel}>
      <header className="mb-3 flex items-center justify-between">
        <h2 className="text-base font-semibold">Timeline</h2>
        {!!data?.length && add}
      </header>
      {isError && !data ? (
        <LoadError what="The timeline" retry={() => void refetch()} />
      ) : !data ? (
        <Loading what="the timeline" rows={3} />
      ) : data.length === 0 ? (
        <Empty action={add}>No activity yet. Log your first note, call or email.</Empty>
      ) : (
        <ul className="grid gap-1">
          {data.map((entry) => (
            <Row key={`${entry.kind}-${entry.id}`} entry={entry} showDeal={kind === 'contacts'} />
          ))}
        </ul>
      )}
    </section>
  )
}

function Row({ entry, showDeal }: { entry: TimelineEntry; showDeal: boolean }) {
  const type =
    entry.kind === 'activity' ? ACTIVITY_TYPES.find((t) => t.value === entry.type)! : null
  const Icon = type?.icon ?? ArrowRight
  return (
    <li className="flex gap-3 rounded-xl py-2.5">
      <span className={`mt-0.5 ${type ? 'text-cerulean-text' : 'text-green-text'}`}>
        <Icon size={17} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-medium whitespace-pre-wrap">
          {entry.kind === 'activity'
            ? entry.description
            : `Moved from ${stageOf(entry.from_stage).name} to ${stageOf(entry.to_stage).name}`}
        </p>
        <p className="text-[13px] text-muted">
          {type && `${type.label}, `}
          <time className="font-mono text-xs" dateTime={entry.at}>
            {dateTime(entry.at)}
          </time>
          {' by '}
          {whoDid(entry)}
          {showDeal && entry.deal_id !== null && (
            <>
              {', '}
              <Link to={`/deals/${entry.deal_id}`} className={link}>
                {entry.deal_name}
              </Link>
            </>
          )}
        </p>
        {entry.kind === 'activity' && entry.follow_up_date && <FollowUp activity={entry} />}
      </div>
      {entry.kind === 'activity' && <Actions activity={entry} />}
    </li>
  )
}

function FollowUp({ activity }: { activity: Activity }) {
  const client = useQueryClient()
  // What was just clicked shows until it has been saved
  const [clicked, setClicked] = useState<boolean>()
  const overdue = !activity.done && activity.follow_up_date! < localDate()

  async function mark(done: boolean) {
    setClicked(done)
    try {
      await save(client, '/activities', activity.id, { done })
    } catch {
      toast.error('The follow-up could not be saved. Try again.')
    }
    setClicked(undefined)
  }

  return (
    <label className="mt-1 flex items-center gap-2 text-[13px]">
      <input
        type="checkbox"
        className="size-[18px] accent-green-dark"
        checked={clicked ?? activity.done}
        disabled={clicked !== undefined}
        onChange={(event) => void mark(event.target.checked)}
      />
      <span
        className={
          overdue ? 'rounded-md bg-raspberry-dark px-1.5 py-0.5 font-semibold text-white' : ''
        }
      >
        {activity.done ? 'Followed up' : overdue ? 'Overdue follow-up' : 'Follow up'}{' '}
        <span className="font-mono">{longDate(activity.follow_up_date!)}</span>
      </span>
    </label>
  )
}

function Actions({ activity }: { activity: Activity }) {
  const forms = useForms()
  const name = `${activity.type}: ${activity.description}`
  return (
    <span className="whitespace-nowrap">
      <button
        type="button"
        className={button.icon}
        aria-label={`Edit ${name}`}
        onClick={() => forms.editActivity(activity)}
      >
        <Pencil size={16} aria-hidden="true" />
      </button>
      <button
        type="button"
        className={button.icon}
        aria-label={`Delete ${name}`}
        onClick={() => forms.deleteActivity(activity)}
      >
        <Trash2 size={16} aria-hidden="true" />
      </button>
    </span>
  )
}
