import { expect, test, vi } from 'vitest'
import {
  collisionDetection,
  columnId,
  keyboardCoordinates,
  stageHolding,
  type Columns,
} from './drag'

const board: Columns = {
  new: [1, 2, 3],
  qualified: [4, 5],
  proposal: [],
  negotiation: [],
  won: [],
  lost: [],
}

const rect = (left: number, top: number, width = 100, height = 50) => ({
  left,
  top,
  width,
  height,
  right: left + width,
  bottom: top + height,
})

/** New, Qualified and Proposal side by side, with the cards of the first two */
const rects = new Map<string | number, ReturnType<typeof rect>>([
  [columnId('new'), rect(0, 0, 100, 600)],
  [columnId('qualified'), rect(110, 0, 100, 600)],
  [columnId('proposal'), rect(220, 0, 100, 600)],
  [1, rect(0, 100)],
  [2, rect(0, 160)],
  [3, rect(0, 220)],
  [4, rect(110, 100)],
  [5, rect(110, 160)],
])

test('a column is found by its own id or by a card in it', () => {
  expect(stageHolding(board, columnId('won'))).toBe('won')
  expect(stageHolding(board, 4)).toBe('qualified')
  expect(stageHolding(board, 99)).toBeUndefined()
})

type Args = Parameters<ReturnType<typeof collisionDetection>>[0]

function over(pointer: { x: number; y: number } | null, card = rect(0, 100), known = rects) {
  const detect = collisionDetection(() => board)
  return detect({
    pointerCoordinates: pointer,
    collisionRect: card,
    droppableRects: known,
    droppableContainers: [...known.keys()].map((id) => ({
      id,
      rect: { current: known.get(id) },
    })),
  } as unknown as Args).map((collision) => collision.id)
}

test('the pointer picks the column, then the nearest card in it', () => {
  expect(over({ x: 150, y: 170 }, rect(110, 160))[0]).toBe(5)
  expect(over({ x: 40, y: 100 }, rect(0, 100))[0]).toBe(1)
})

test('an empty column is the target itself, even from beyond the board', () => {
  expect(over({ x: 270, y: 10 })).toEqual([columnId('proposal')])
  expect(over({ x: 900, y: 10 })).toEqual([columnId('proposal')])
})

test('without a pointer, the middle of the card picks the column', () => {
  expect(over(null, rect(110, 100))[0]).toBe(4)
})

test('with no column drawn there is no target', () => {
  expect(over({ x: 0, y: 0 }, rect(0, 0), new Map())).toEqual([])
})

type Getter = ReturnType<typeof keyboardCoordinates>

function press(
  code: string,
  active: number | null,
  options: { over?: number; card?: ReturnType<typeof rect> | null; known?: typeof rects } = {},
) {
  const preventDefault = vi.fn()
  const event = { code, preventDefault } as unknown as KeyboardEvent
  const context = {
    active: active === null ? null : { id: active },
    over: options.over === undefined ? null : { id: options.over },
    droppableRects: options.known ?? rects,
    collisionRect: options.card === undefined ? rects.get(active ?? 1) : options.card,
  }
  const to = keyboardCoordinates(() => board)(event, {
    context,
  } as unknown as Parameters<Getter>[1])
  return { to, prevented: preventDefault.mock.calls.length > 0 }
}

test('other keys, and arrows with nothing picked up, are left alone', () => {
  expect(press('KeyA', 1)).toEqual({ to: undefined, prevented: false })
  expect(press('ArrowDown', null)).toEqual({ to: undefined, prevented: false })
})

test('up and down move one place from where the card is now', () => {
  expect(press('ArrowDown', 1).to).toEqual({ x: 0, y: 160 })
  expect(press('ArrowDown', 1, { over: 2 }).to).toEqual({ x: 0, y: 220 })
  expect(press('ArrowUp', 2).to).toEqual({ x: 0, y: 100 })
})

test('there is nowhere to go above the top or below the bottom', () => {
  expect(press('ArrowUp', 1)).toEqual({ to: undefined, prevented: true })
  expect(press('ArrowDown', 3).to).toBeUndefined()
})

test('left and right land beside the card at the nearest height', () => {
  expect(press('ArrowRight', 2).to).toEqual({ x: 110, y: 160 })
  expect(press('ArrowLeft', 4).to).toEqual({ x: 0, y: 100 })
})

test('from below the last card, it lands at the bottom of the next column', () => {
  expect(press('ArrowRight', 3, { card: rect(0, 400) }).to).toEqual({ x: 110, y: 210 })
})

test('an empty column is entered at its corner', () => {
  expect(press('ArrowRight', 4).to).toEqual({ x: 220, y: 0 })
})

test('it stays put at the edge of the board, or without a place on screen', () => {
  expect(press('ArrowLeft', 1).to).toBeUndefined()
  expect(press('ArrowRight', 1, { card: null }).to).toBeUndefined()
  expect(press('ArrowRight', 4, { known: new Map() }).to).toBeUndefined()
})
