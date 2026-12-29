import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core'
import { arrayMove } from '@dnd-kit/sortable'
import { Plus } from 'lucide-react'
import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import Page from '../../components/Page'
import { Loading, LoadError } from '../../components/States'
import { button } from '../../components/ui/styles'
import { money } from '../../lib/money'
import { applyMove, inColumn, type Move } from '../deals/moves'
import { reopens } from '../deals/form'
import { useDeals, useMoveDeal } from '../deals/queries'
import { useForms } from '../forms'
import { reopenedMessage } from '../reopened'
import { stageOf, STAGES } from '../stages'
import type { Deal } from '../types'
import Column from './Column'
import { DraggedDealCard } from './DealCard'
import { collisionDetection, keyboardCoordinates, stageHolding, type Columns } from './drag'
import { boardTotals } from './totals'

const columnsOf = (deals: Deal[]) =>
  Object.fromEntries(
    STAGES.map(({ id }) => [id, inColumn(deals, id).map((deal) => deal.id)]),
  ) as Columns

export default function Pipeline() {
  const { data, isError, refetch } = useDeals()

  if (!data) {
    return (
      <Page title="Pipeline">
        {isError ? (
          <LoadError what="The deals" retry={() => void refetch()} />
        ) : (
          <Loading what="deals" />
        )}
      </Page>
    )
  }
  // The window, less the top bar and the space under it
  return (
    <div className="-mb-7 flex h-[calc(100vh-76px)] flex-col">
      <Board data={data} />
    </div>
  )
}

function Board({ data }: { data: Deal[] }) {
  // A dropped card is drawn from here until the query has caught up, so it never jumps back
  const [dropped, setDropped] = useState<{ base: Deal[]; deals: Deal[] } | null>(null)
  const [activeId, setActiveId] = useState<number | null>(null)
  const [dragged, setDragged] = useState<Columns | null>(null)

  const deals = dropped?.base === data ? dropped.deals : data
  const byId = new Map(deals.map((deal) => [deal.id, deal]))
  const columns = dragged ?? columnsOf(deals)
  const { columns: totals, open, largest } = boardTotals(deals)

  // The keyboard sensor keeps the getter a drag started with, so the getter reads from a ref
  const latest = useRef(columns)
  useLayoutEffect(() => {
    latest.current = columns
  })
  const coordinates = useCallback<KeyboardCoordinateGetter>(
    (event, args) => keyboardCoordinates(() => latest.current)(event, args),
    [],
  )

  const sensors = useSensors(
    // A few pixels of movement, so that a click is not a drag
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: coordinates,
      keyboardCodes: { start: ['Space'], end: ['Space', 'Enter'], cancel: ['Escape'] },
    }),
  )

  const forms = useForms()
  const navigate = useNavigate()
  const openDeal = useCallback((id: number) => void navigate(`/deals/${id}`), [navigate])

  const move = useMoveDeal(
    ({ id }) =>
      toast.error(
        `${byId.get(id)?.name ?? 'The deal'} could not be moved. It is back where it was.`,
      ),
    ({ id, stage }) => {
      const before = byId.get(id)
      if (before && reopens(before.stage, stage)) reopenedMessage(forms, before)
    },
  )

  function stop() {
    setActiveId(null)
    setDragged(null)
  }

  /** Moves the card into another column while it is still being dragged. */
  function dragOver({ active, over }: DragOverEvent) {
    if (!over) return
    const id = active.id as number
    const from = stageHolding(columns, id)!
    const to = stageHolding(columns, over.id)!
    if (from === to) return

    let index = columns[to].indexOf(over.id as number)
    if (index === -1) index = columns[to].length
    else {
      const rect = active.rect.current.translated
      if (rect && rect.top + rect.height / 2 > over.rect.top + over.rect.height / 2) index += 1
    }
    setDragged({
      ...columns,
      [from]: columns[from].filter((other) => other !== id),
      [to]: columns[to].toSpliced(index, 0, id),
    })
  }

  function dragEnd({ active, over }: DragEndEvent) {
    stop()
    if (!over) return
    const id = active.id as number
    const stage = stageHolding(columns, id)!
    let order = columns[stage]
    const target = order.indexOf(over.id as number)
    if (target !== -1) order = arrayMove(order, order.indexOf(id), target)

    const card = byId.get(id)!
    if (card.stage === stage && columnsOf(deals)[stage].join() === order.join()) return
    const next: Move = { id, stage, beforeId: order[order.indexOf(id) + 1] ?? null }
    setDropped({ base: data, deals: applyMove(deals, next) })
    move(next)
  }

  // Read out to screen reader users
  const place = (id: string | number) => {
    const stage = stageHolding(latest.current, id)
    return stage ? stageOf(stage).name : ''
  }
  const name = (id: string | number) => byId.get(id as number)?.name
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${name(active.id)} in ${place(active.id)}.`,
    onDragOver: ({ active, over }) =>
      over ? `${name(active.id)} is over ${place(over.id)}.` : undefined,
    onDragEnd: ({ active, over }) =>
      over ? `Dropped ${name(active.id)} in ${place(over.id)}.` : undefined,
    onDragCancel: ({ active }) => `Move cancelled. ${name(active.id)} is back where it was.`,
  }

  return (
    <>
      <header className="mb-4 flex items-center justify-between">
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight">Pipeline</h1>
        <dl className="mr-8 ml-auto flex gap-[34px] text-right">
          {[
            ['Open value', open.value],
            ['Expected revenue', open.expected],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-[13px] text-muted">{label}</dt>
              <dd className="font-mono text-[19px] font-semibold tracking-tight">
                {money(value as number)}
              </dd>
            </div>
          ))}
        </dl>
        <button type="button" className={button.main} onClick={() => forms.addDeal()}>
          <Plus size={18} aria-hidden="true" />
          Add deal
        </button>
      </header>
      {data.length === 0 && <p className="mb-3 text-muted">No deals yet. Add your first deal.</p>}
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection(() => columns)}
        accessibility={{
          announcements,
          screenReaderInstructions: {
            draggable:
              'To pick up a deal, press space. Use the arrow keys to move it, space to drop it, or escape to cancel. Press enter to open the deal.',
          },
        }}
        onDragStart={({ active }) => {
          setActiveId(active.id as number)
          setDragged(columnsOf(deals))
        }}
        onDragOver={dragOver}
        onDragEnd={dragEnd}
        onDragCancel={stop}
      >
        <div className="grid min-h-0 flex-1 grid-cols-[repeat(6,minmax(172px,1fr))] grid-rows-[minmax(0,1fr)] gap-3.5">
          {totals.map((column) => (
            <Column
              key={column.stage.id}
              totals={column}
              largest={largest}
              ids={columns[column.stage.id]}
              deals={byId}
              activeId={activeId}
              onOpen={openDeal}
              onAdd={() => forms.addDeal(column.stage.id)}
            />
          ))}
        </div>
        {/* Lets the pointer through, so a card can be picked up again while it is still settling */}
        <DragOverlay style={{ pointerEvents: 'none' }}>
          {activeId !== null && <DraggedDealCard deal={byId.get(activeId)!} />}
        </DragOverlay>
      </DndContext>
    </>
  )
}
