import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useRef, useState } from 'react'
import { afterEach, expect, test } from 'vitest'
import { settle } from '../render.test-helpers'
import Modal, { Opener } from './Modal'

afterEach(cleanup)

function Page({ opener, forget }: { opener?: HTMLElement; forget?: boolean }) {
  const [open, setOpen] = useState(false)
  const [gone, setGone] = useState(false)
  const ref = useRef<Element>(opener ?? null)
  return (
    <Opener.Provider value={ref}>
      <main tabIndex={-1}>
        {!gone && (
          <button type="button" onClick={() => setOpen(true)}>
            Open
          </button>
        )}
        <button type="button">Other</button>
        {open && (
          <Modal title="Edit deal" narrow onClose={() => setOpen(false)}>
            <button type="button" onClick={() => setGone(!!forget)}>
              Inside
            </button>
          </Modal>
        )}
      </main>
    </Opener.Provider>
  )
}

async function openAndClose(inside = false) {
  const opener = screen.getByRole('button', { name: 'Open' })
  opener.focus()
  fireEvent.click(opener)
  await settle()
  if (inside) fireEvent.click(screen.getByRole('button', { name: 'Inside' }))
  fireEvent.keyDown(screen.getByRole('dialog', { name: 'Edit deal' }), { key: 'Escape' })
  await settle()
  expect(screen.queryByRole('dialog')).toBeNull()
}

test('closing returns the focus to what had it before', async () => {
  render(<Page />)

  await openAndClose()

  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Open' }))
})

test('when that is gone, the focus goes to the given opener', async () => {
  const opener = document.body.appendChild(document.createElement('button'))
  render(<Page opener={opener} forget />)

  await openAndClose(true)

  expect(document.activeElement).toBe(opener)
  opener.remove()
})

test('with no opener left, the focus goes to the page', async () => {
  render(<Page forget />)

  await openAndClose(true)

  expect(document.activeElement).toBe(screen.getByRole('main'))
})
