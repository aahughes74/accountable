import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { Plus } from 'lucide-react'
import { money } from '../../lib/money'
import type { Deal } from '../types'
import { BoardCard } from './DealCard'
import { columnId } from './drag'
import type { boardTotals } from './totals'

const BAR_HEIGHT = 104

type Props = {
  totals: ReturnType<typeof boardTotals>['columns'][number]
  largest: number
  ids: number[]
  deals: Map<number, Deal>
  activeId: number | null
  onOpen: (id: number) => void
  onAdd: () => void
}

export default function Column({ totals, largest, ids, deals, activeId, onOpen, onAdd }: Props) {
  const { stage, count, value, expected } = totals
  const { setNodeRef } = useDroppable({ id: columnId(stage.id) })
  // Won and Lost get a thin strip, so that they don't dwarf the open stages
  const height = stage.open ? Math.max((value / largest) * BAR_HEIGHT, 4) : 8

  return (
    <section ref={setNodeRef} aria-label={stage.name} className="flex min-h-0 flex-col">
      <div
        className="mb-3 flex items-end"
        style={{ height: BAR_HEIGHT }}
        title={`${stage.name}: ${money(value)}, expected ${money(expected)}`}
      >
        <div className="relative w-full overflow-hidden rounded" style={{ height }}>
          <div className={`absolute inset-0 ${stage.color} ${stage.open ? 'opacity-35' : ''}`} />
          {stage.open && value > 0 && (
            <div
              className={`absolute inset-x-0 bottom-0 ${stage.color}`}
              style={{ height: `${(expected / value) * 100}%` }}
            />
          )}
        </div>
      </div>
      <header className="leading-snug">
        <h2 className="flex items-center gap-[7px] font-semibold">
          {stage.name}
          <span className="font-mono text-[13px] font-medium text-muted">{count}</span>
          <button
            type="button"
            aria-label={`Add deal to ${stage.name}`}
            className="ml-auto rounded-lg bg-white p-1"
            onClick={onAdd}
          >
            <Plus size={16} aria-hidden="true" />
          </button>
        </h2>
        <strong className="font-mono text-base font-semibold tracking-tight">{money(value)}</strong>
        <p className="text-[13px] text-muted">
          Expected <span className="font-mono">{money(expected)}</span>
        </p>
      </header>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul className="mt-3 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pb-5 [scrollbar-width:none]">
          {ids.map((id) => (
            <BoardCard key={id} deal={deals.get(id)!} held={id === activeId} onOpen={onOpen} />
          ))}
        </ul>
      </SortableContext>
    </section>
  )
}
