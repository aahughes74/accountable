import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import Field from './Field'
import FormUnavailable from './FormUnavailable'
import Page from './Page'
import Sidebar from './Sidebar'
import { Empty, LoadError, Loading } from './States'

afterEach(cleanup)

test('loading says what is loading, with one placeholder to a row', () => {
  render(
    <>
      <Loading what="deals" />
      <Loading what="contacts" rows={3} />
    </>,
  )

  expect(screen.getByRole('status', { name: 'Loading deals' }).children).toHaveLength(6)
  expect(screen.getByRole('status', { name: 'Loading contacts' }).children).toHaveLength(3)
})

test('a load error says what failed and can be tried again', () => {
  const retry = vi.fn()
  render(<LoadError what="The deals" retry={retry} />)

  expect(screen.getByRole('alert').textContent).toContain('The deals could not be loaded.')
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(retry).toHaveBeenCalledOnce()
})

test('an empty state shows its line and its action', () => {
  render(<Empty action={<button type="button">Add deal</button>}>No deals yet.</Empty>)

  expect(screen.getByText('No deals yet.')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Add deal' })).toBeTruthy()
})

test('a form stands in as loading, or as an error that can be retried and closed', () => {
  const retry = vi.fn()
  const onClose = vi.fn()
  const { rerender } = render(
    <FormUnavailable title="Edit deal" failed={false} retry={retry} onClose={onClose} />,
  )
  expect(screen.getByRole('dialog', { name: 'Edit deal' })).toBeTruthy()
  expect(screen.getByRole('status', { name: 'Loading the form' })).toBeTruthy()

  rerender(<FormUnavailable title="Edit deal" failed retry={retry} onClose={onClose} />)
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
  expect(retry).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(onClose).toHaveBeenCalledOnce()
})

test('a field labels its input, marks it required and shows its hint and error', () => {
  const { rerender } = render(
    <Field id="name" label="Name" required hint="As on the invoice" error="Enter a name">
      <input id="name" />
    </Field>,
  )
  expect(screen.getByLabelText('Name')).toBe(screen.getByRole('textbox'))
  expect(screen.getByText('*')).toBeTruthy()
  expect(screen.getByText('As on the invoice')).toBeTruthy()
  expect(screen.getByRole('alert').textContent).toBe('Enter a name')

  rerender(
    <Field id="name" label="Name">
      <input id="name" />
    </Field>,
  )
  expect(screen.queryByText('*')).toBeNull()
  expect(screen.queryByRole('alert')).toBeNull()
})

test('a page has its title above its content', () => {
  render(<Page title="Pipeline">Board</Page>)

  expect(screen.getByRole('heading', { level: 1, name: 'Pipeline' })).toBeTruthy()
  expect(screen.getByText('Board')).toBeTruthy()
})

test('the sidebar links the five sections and marks only the current one', () => {
  render(
    <MemoryRouter initialEntries={['/deals/4']}>
      <Sidebar />
    </MemoryRouter>,
  )

  expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
    '/',
    '/organizations',
    '/contacts',
    '/deals',
    '/pipeline',
  ])
  const current = screen.getAllByRole('link').filter((link) => link.ariaCurrent === 'page')
  expect(current.map((link) => link.textContent)).toEqual(['Deals'])
  expect(screen.getByRole('img', { name: 'Accountable' })).toBeTruthy()
})
