import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { useForm } from 'react-hook-form'
import { afterEach, expect, test, vi } from 'vitest'
import { ApiError } from '../api'
import FormDialog from './FormDialog'

afterEach(cleanup)

type Values = { name: string }

function Harness(props: { onSubmit: (values: Values) => Promise<unknown>; onClose: () => void }) {
  const form = useForm<Values>({ defaultValues: { name: '' } })
  return (
    <FormDialog title="Add organization" submitLabel="Save changes" form={form} {...props}>
      <input aria-label="Name" {...form.register('name')} />
      <span data-testid="error">{form.formState.errors.name?.message}</span>
    </FormDialog>
  )
}

function open(onSubmit: (values: Values) => Promise<unknown> = () => Promise.resolve()) {
  const onClose = vi.fn()
  render(<Harness onSubmit={onSubmit} onClose={onClose} />)
  return { onClose }
}

const type = (text: string) =>
  fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: text } })
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

test('a saved form sends what was entered and closes', async () => {
  const onSubmit = vi.fn().mockResolvedValue(undefined)
  const { onClose } = open(onSubmit)

  type('Northwind')
  press('Save changes')

  await vi.waitFor(() => expect(onClose).toHaveBeenCalledOnce())
  expect(onSubmit).toHaveBeenCalledWith({ name: 'Northwind' })
})

test('a refused save stays open and puts the message on the field and the form', async () => {
  const { onClose } = open(() => Promise.reject(new ApiError(422, { name: 'Name is too long' })))

  type('Northwind')
  press('Save changes')

  expect((await screen.findByRole('alert')).textContent).toBe('Not saved. Name is too long')
  expect(screen.getByTestId('error').textContent).toBe('Name is too long')
  expect(onClose).not.toHaveBeenCalled()
})

test('any other failure says the server did not answer, and keeps what was entered', async () => {
  for (const error of [new ApiError(500), new TypeError('offline')]) {
    const { onClose } = open(() => Promise.reject(error))
    type('Northwind')
    press('Save changes')

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Not saved. The server did not answer properly. Try again.',
    )
    expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('Northwind')
    expect(onClose).not.toHaveBeenCalled()
    cleanup()
  }
})

test('the button is disabled while the save is under way', async () => {
  let finish = () => {}
  open(() => new Promise<void>((done) => (finish = done)))

  press('Save changes')

  const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Save changes' })
  await vi.waitFor(() => expect(button.disabled).toBe(true))
  finish()
})

test('an unchanged form closes straight away', () => {
  const { onClose } = open()

  press('Cancel')

  expect(onClose).toHaveBeenCalledOnce()
})

test('closing with changes asks first, and they can be kept or discarded', () => {
  const { onClose } = open()
  type('Northwind')

  press('Cancel')
  const question = screen.getByRole('dialog', { name: 'Discard your changes?' })
  fireEvent.click(within(question).getByRole('button', { name: 'Keep editing' }))
  expect(screen.queryByRole('dialog', { name: 'Discard your changes?' })).toBeNull()

  press('Close')
  fireEvent.keyDown(screen.getByRole('dialog', { name: 'Discard your changes?' }), {
    key: 'Escape',
  })
  expect(screen.queryByRole('dialog', { name: 'Discard your changes?' })).toBeNull()
  expect(onClose).not.toHaveBeenCalled()

  press('Cancel')
  press('Discard changes')
  expect(onClose).toHaveBeenCalledOnce()
})
