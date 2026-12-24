// Card moves: how a move changes the list of deals, and the queue that saves moves.
import type { QueryClient } from '@tanstack/react-query'
import { localDate } from '../../lib/dates'
import { stageOf } from '../stages'
import type { Deal, Stage } from '../types'

export const dealsKey = ['deals']

/** A card dropped above `beforeId`, or at the bottom of the column when that is null. */
export type Move = { id: number; stage: Stage; beforeId: number | null }

export const inColumn = (deals: Deal[], stage: Stage) =>
  deals
    .filter((deal) => deal.stage === stage)
    .sort((a, b) => a.position - b.position || a.id - b.id)

/** The deals as the backend will have them after the move. */
export function applyMove(deals: Deal[], move: Move, today = localDate()): Deal[] {
  const moved = deals.find((deal) => deal.id === move.id)
  if (!moved) return deals

  const column = inColumn(deals, move.stage).filter((deal) => deal.id !== move.id)
  const before = column.findIndex((deal) => deal.id === move.beforeId)

  let card = moved
  if (moved.stage !== move.stage) {
    const { open, probability } = stageOf(move.stage)
    const close_date = open ? moved.close_date : today
    card = {
      ...moved,
      stage: move.stage,
      probability,
      close_date,
      late: open && close_date < today,
    }
  }
  column.splice(before === -1 ? column.length : before, 0, card)

  const changed = new Map<number, Deal>()
  const renumber = (cards: Deal[]) =>
    cards.forEach((deal, position) => changed.set(deal.id, { ...deal, position }))
  if (moved.stage !== move.stage) {
    renumber(inColumn(deals, moved.stage).filter((deal) => deal.id !== move.id))
  }
  renumber(column)
  return deals.map((deal) => changed.get(deal.id) ?? deal)
}

/**
 * Shows each move at once and saves them one at a time, in order. What is shown is always the
 * last saved deals with the unsaved moves on top, so a failed move can be taken back without
 * asking the server.
 */
function createMoveQueue(client: QueryClient) {
  let saved: Deal[] = []
  let waiting: Move[] = []
  let chain = Promise.resolve()
  const show = () =>
    client.setQueryData(
      dealsKey,
      waiting.reduce((deals, move) => applyMove(deals, move), saved),
    )

  return {
    /** Resolves once every move has been sent. */
    idle: () => chain,

    add(move: Move, send: (move: Move) => Promise<unknown>, onFail: (move: Move) => void) {
      // A refresh that is under way would put the card back
      void client.cancelQueries({ queryKey: dealsKey })
      if (waiting.length === 0) saved = client.getQueryData<Deal[]>(dealsKey) ?? []
      waiting.push(move)
      show()

      chain = chain.then(async () => {
        try {
          await send(move)
          saved = applyMove(saved, move)
        } catch {
          onFail(move)
        }
        waiting = waiting.slice(1)
        show()
        // Everything that depends on the deals is out of date, not only the board
        if (waiting.length === 0) void client.invalidateQueries()
      })
    },
  }
}

const queues = new WeakMap<QueryClient, ReturnType<typeof createMoveQueue>>()

export function moveQueue(client: QueryClient) {
  let queue = queues.get(client)
  if (!queue) {
    queue = createMoveQueue(client)
    queues.set(client, queue)
  }
  return queue
}
