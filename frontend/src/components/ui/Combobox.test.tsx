import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { stubBrowser } from '../render.test-helpers'
import Combobox, { type OptionGroup } from './Combobox'

beforeEach(stubBrowser)
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const GROUPS: OptionGroup[] = [
  { heading: 'At Northwind', options: [{ value: 1, label: 'Ada Park', detail: 'Buyer' }] },
  { heading: 'Others', options: [{ value: 2, label: 'Ben Cole' }] },
]

function open(props: Partial<Parameters<typeof Combobox>[0]> = {}) {
  const onChange = vi.fn()
  render(
    <Combobox
      id="contact"
      value={null}
      groups={GROUPS}
      onChange={onChange}
      placeholder="Choose a contact"
      {...props}
    />,
  )
  const trigger = screen.getByRole('combobox')
  fireEvent.click(trigger)
  return { onChange, trigger }
}

const options = () => screen.queryAllByRole('option').map((option) => option.textContent)
const search = (text: string) =>
  fireEvent.change(screen.getByPlaceholderText('Search'), { target: { value: text } })

test('shows the placeholder until something is chosen, and marks an invalid field', () => {
  render(
    <Combobox
      id="contact"
      value={null}
      groups={GROUPS}
      onChange={() => {}}
      placeholder="Choose a contact"
      invalid
    />,
  )

  const trigger = screen.getByRole('combobox')
  expect(trigger.textContent).toBe('Choose a contact')
  expect(trigger.getAttribute('aria-invalid')).toBe('true')
  expect(trigger.getAttribute('aria-expanded')).toBe('false')
})

test('lists the groups with their details, and choosing one closes the list', () => {
  const { onChange } = open()
  expect(screen.getByText('At Northwind')).toBeTruthy()
  expect(options()).toEqual(['Ada ParkBuyer', 'Ben Cole'])

  fireEvent.click(screen.getByRole('option', { name: 'Ben Cole' }))

  expect(onChange).toHaveBeenCalledWith(2)
  expect(screen.queryByRole('option')).toBeNull()
})

test('typing narrows the list without minding case, and says when nothing matches', () => {
  open({ noneLabel: 'No contact' })
  expect(options()).toContain('No contact')

  search('  BEN ')
  expect(options()).toEqual(['Ben Cole'])
  expect(screen.queryByText('At Northwind')).toBeNull()

  search('zed')
  expect(options()).toEqual([])
  expect(screen.getByText('No matches')).toBeTruthy()
})

test('the chosen entry is named on the button and the field can be emptied', () => {
  const { onChange, trigger } = open({ value: 1, noneLabel: 'No contact' })
  expect(trigger.textContent).toBe('Ada Park')

  fireEvent.click(screen.getByRole('option', { name: 'No contact' }))

  expect(onChange).toHaveBeenCalledWith(null)
})

test('only 50 entries are drawn, and the rest are found by typing', () => {
  const many = Array.from({ length: 70 }, (_, value) => ({ value, label: `Person ${value}` }))
  open({ groups: [{ options: many.slice(0, 30) }, { options: many.slice(30) }] })

  expect(options()).toHaveLength(50)
  expect(screen.getByText('20 more. Type to narrow the list.')).toBeTruthy()

  search('Person 69')
  expect(options()).toEqual(['Person 69'])
  expect(screen.queryByText(/more\. Type/)).toBeNull()
})
