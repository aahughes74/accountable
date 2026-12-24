import { screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import { draw, fail, fakeApi, press, tidy } from './app.test-helpers'
import { DeleteRecord } from './DeleteDialog'

afterEach(tidy)

const button = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Delete deal' })

function open() {
  const onClose = vi.fn()
  const onDeleted = vi.fn()
  draw(
    <DeleteRecord kind="deals" id={1} name="Big order" onClose={onClose} onDeleted={onDeleted} />,
  )
  return { onClose, onDeleted }
}

test('nothing can be deleted until the linked records are checked', async () => {
  fakeApi({ 'GET /deals/1/delete-preview': fail(500) })
  open()

  expect(button().disabled).toBe(true)
  expect(screen.getByText('Checking what is linked to it')).toBeTruthy()
  expect(await screen.findByText(/The linked records could not be checked/)).toBeTruthy()
  expect(button().disabled).toBe(true)
})

test('a failed delete keeps the dialog open, and can be tried again', async () => {
  const api = fakeApi({
    'GET /deals/1/delete-preview': { activities_kept: 1, activities_deleted: 0 },
    'DELETE /deals/1': fail(500),
  })
  const { onClose, onDeleted } = open()
  expect(await screen.findByText(/1 activity also linked to a contact/)).toBeTruthy()

  press('Delete deal')
  expect((await screen.findByRole('alert')).textContent).toBe('Not deleted. Try again.')
  expect(onClose).not.toHaveBeenCalled()
  expect(button().disabled).toBe(false)

  api.routes['DELETE /deals/1'] = null
  press('Delete deal')
  await waitFor(() => expect(onDeleted).toHaveBeenCalledOnce())
  expect(onClose).toHaveBeenCalledOnce()
})

test('cancelling deletes nothing', async () => {
  const api = fakeApi({})
  const { onClose } = open()

  press('Cancel')

  expect(onClose).toHaveBeenCalledOnce()
  expect(api.calls.every((call) => call.route.startsWith('GET'))).toBe(true)
})
