import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { whenText } from '../../lib/dates'
import { ACTIVITY_TYPES, whoDid } from '../activities/types'
import { stageOf } from '../stages'
import type { TimelineEntry } from '../types'
import { recordLink } from './recordLink'

function Row({ entry }: { entry: TimelineEntry }) {
  const type =
    entry.kind === 'activity' ? ACTIVITY_TYPES.find((t) => t.value === entry.type)! : null
  const Icon = type?.icon ?? ArrowRight
  return (
    <li className="flex items-center gap-3 py-2.5">
      <span className={type ? 'text-cerulean' : 'text-green-text'}>
        <Icon size={15} aria-hidden="true" />
        <span className="sr-only">{type?.label ?? 'Stage change'}</span>
      </span>
      <div className="min-w-0 flex-1">
        <p
          className="truncate font-medium"
          title={entry.kind === 'activity' ? entry.description : undefined}
        >
          {entry.kind === 'activity'
            ? entry.description
            : `Moved from ${stageOf(entry.from_stage).name} to ${stageOf(entry.to_stage).name}`}
        </p>
        <p className="truncate text-[13px] text-muted">
          <Link to={recordLink(entry)} className="hover:underline">
            {entry.deal_name ?? entry.contact_name}
          </Link>
          {' by '}
          {whoDid(entry)}
        </p>
      </div>
      <time className="font-mono text-xs whitespace-nowrap text-muted" dateTime={entry.at}>
        {whenText(entry.at)}
      </time>
    </li>
  )
}

export default function RecentActivity({ entries }: { entries: TimelineEntry[] }) {
  return (
    <section aria-label="Recent activity" className="mt-[30px]">
      <h2 className="mb-3 text-base font-semibold">Recent activity</h2>
      {entries.length === 0 ? (
        <p className="text-muted">
          No activity yet. Notes, calls, emails and stage changes show here.
        </p>
      ) : (
        // Newest first down the left column, then down the right
        <ul className="grid grid-flow-col grid-cols-2 grid-rows-[repeat(5,auto)] gap-x-12">
          {entries.map((entry) => (
            <Row key={`${entry.kind}-${entry.id}`} entry={entry} />
          ))}
        </ul>
      )}
    </section>
  )
}
