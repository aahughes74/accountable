import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { shortDate } from '../../lib/dates'
import { money } from '../../lib/money'
import { Late } from '../labels'
import type { Deal } from '../types'

// Takes plain values, so that dragging redraws a card only when what it shows has changed
type FaceProps = {
  name: string
  organization: string | null
  value: number
  closeDate: string
  late: boolean
}

const Face = memo(function Face({ name, organization, value, closeDate, late }: FaceProps) {
  return (
    <>
      <h3 className="text-[14.5px] font-semibold">{name}</h3>
      <p className="text-[13px] text-muted">{organization ?? 'No organization'}</p>
      <div className="mt-[9px] flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1">
        <span className="font-mono text-[13px] font-semibold tracking-tight">{money(value)}</span>
        <span className="inline-flex items-center gap-1.5 text-xs text-muted">
          {late && <Late />}
          <span className="font-mono">{shortDate(closeDate)}</span>
        </span>
      </div>
    </>
  )
})

const face = (deal: Deal) => (
  <Face
    name={deal.name}
    organization={deal.organization_name}
    value={deal.value}
    closeDate={deal.close_date}
    late={deal.late}
  />
)

const CARD = 'rounded-xl p-3'

/** How far outside its column's view a card is already made ready for dragging */
const NEARBY = '250px 0px'

function useNearView() {
  const ref = useRef<HTMLLIElement>(null)
  const [near, setNear] = useState(false)
  const focused = useRef(false)
  useEffect(() => {
    const item = ref.current!
    const observer = new IntersectionObserver(
      ([entry]) => {
        // A card with the focus stays ready for dragging when it leaves the view
        focused.current = item.contains(document.activeElement)
        setNear(entry.isIntersecting || focused.current)
      },
      { root: item.parentElement, rootMargin: NEARBY },
    )
    observer.observe(item)
    return () => observer.disconnect()
  }, [])
  // Changing between the two kinds of card replaces the element, so the focus is handed on
  useLayoutEffect(() => {
    if (focused.current)
      (ref.current!.firstElementChild as HTMLElement).focus({ preventScroll: true })
  }, [near])
  return { ref, near }
}

type Open = (id: number) => void

function Sortable({ deal, onOpen }: { deal: Deal; onOpen: Open }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
  })
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes}
      {...listeners}
      // Both are among the attributes too; stated here so it is plain what takes the clicks
      role="button"
      tabIndex={0}
      onClick={() => onOpen(deal.id)}
      // Space picks a card up, and Enter opens it unless it is being carried
      onKeyDown={(event) => {
        listeners?.onKeyDown(event)
        if (event.key === 'Enter' && !isDragging) onOpen(deal.id)
      }}
      className={`${CARD} bg-panel cursor-grab touch-none select-none ${isDragging ? 'opacity-40' : ''}`}
    >
      {face(deal)}
    </div>
  )
}

/**
 * Dragging redraws every card that takes part in it, which is too slow with hundreds. Only cards
 * in or near view take part; the rest are plain cards that look the same.
 */
export const BoardCard = memo(function BoardCard({
  deal,
  held,
  onOpen,
}: {
  deal: Deal
  held: boolean
  onOpen: Open
}) {
  const { ref, near } = useNearView()
  return (
    <li ref={ref}>
      {near || held ? (
        <Sortable deal={deal} onOpen={onOpen} />
      ) : (
        <div
          role="button"
          tabIndex={0}
          className={`${CARD} bg-panel`}
          onClick={() => onOpen(deal.id)}
          onKeyDown={(event) => event.key === 'Enter' && onOpen(deal.id)}
        >
          {face(deal)}
        </div>
      )}
    </li>
  )
})

/** The card that follows the pointer. */
export function DraggedDealCard({ deal }: { deal: Deal }) {
  return (
    <div className={`${CARD} bg-popover cursor-grabbing shadow-lg shadow-midnight/15`}>
      {face(deal)}
    </div>
  )
}
