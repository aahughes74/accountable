// How dragging finds its place on the board, by mouse and by keyboard.
import {
  closestCenter,
  KeyboardCode,
  type CollisionDetection,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core'
import { STAGES } from '../stages'
import type { Stage } from '../types'

/** The card ids in each column, top first. */
export type Columns = Record<Stage, number[]>

/** Columns are drop targets too, so that a card can go into an empty one. */
export const columnId = (stage: Stage) => `column:${stage}`

export function stageHolding(columns: Columns, id: string | number): Stage | undefined {
  return STAGES.find(
    (stage) => columnId(stage.id) === id || columns[stage.id].includes(id as number),
  )?.id
}

/** Picks the column from the left-to-right position first, then the nearest card inside it. */
export const collisionDetection =
  (columns: () => Columns): CollisionDetection =>
  (args) => {
    const x = args.pointerCoordinates?.x ?? args.collisionRect.left + args.collisionRect.width / 2
    let nearest: { stage: Stage; distance: number } | undefined
    for (const { id } of STAGES) {
      const rect = args.droppableRects.get(columnId(id))
      if (!rect) continue
      const distance = Math.max(rect.left - x, 0, x - rect.right)
      if (!nearest || distance < nearest.distance) nearest = { stage: id, distance }
    }
    if (!nearest) return []

    const ids = columns()[nearest.stage]
    const cards = args.droppableContainers.filter((container) =>
      ids.includes(container.id as number),
    )
    if (cards.length === 0) return [{ id: columnId(nearest.stage) }]
    return closestCenter({ ...args, droppableContainers: cards })
  }

/** Arrow keys move a picked up card one place up or down, or one column left or right. */
export const keyboardCoordinates =
  (columns: () => Columns): KeyboardCoordinateGetter =>
  (event, { context: { active, over, droppableRects, collisionRect } }) => {
    const sideways = { [KeyboardCode.Left]: -1, [KeyboardCode.Right]: 1 }[event.code]
    const vertical = { [KeyboardCode.Up]: -1, [KeyboardCode.Down]: 1 }[event.code]
    if (!active || (sideways === undefined && vertical === undefined)) return
    event.preventDefault()

    const board = columns()
    const from = stageHolding(board, active.id)!
    if (vertical !== undefined) {
      const current = board[from].indexOf((over?.id ?? active.id) as number)
      const rect = droppableRects.get(board[from][current + vertical])
      return rect && { x: rect.left, y: rect.top }
    }

    const stage = STAGES[STAGES.findIndex((s) => s.id === from) + sideways!]?.id
    if (!stage || !collisionRect) return
    // Only cards near their column's view have a place on screen
    const rects = board[stage].flatMap((id) => droppableRects.get(id) ?? [])
    const column = droppableRects.get(columnId(stage))
    if (rects.length === 0) return column && { x: column.left, y: column.top }

    const last = rects[rects.length - 1]
    if (collisionRect.top >= last.bottom) return { x: last.left, y: last.bottom }
    const gap = (rect: { top: number }) => Math.abs(rect.top - collisionRect.top)
    const beside = rects.reduce((best, rect) => (gap(rect) < gap(best) ? rect : best))
    return { x: beside.left, y: beside.top }
  }
