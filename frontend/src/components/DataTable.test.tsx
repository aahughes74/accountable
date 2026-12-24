import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { contactColumns } from '../crm/contacts/columns'
import { dealColumns } from '../crm/deals/columns'
import { STATUSES } from '../crm/status'
import { contact, deal } from '../crm/testDeals'
import type { Contact } from '../crm/types'
import DataTable, { type Column } from './DataTable'

afterEach(cleanup)

function Address() {
  return <output>{useLocation().search}</output>
}

function open<T extends { id: number; name: string }>(
  rows: T[],
  columns: Column<T>[],
  address = '/',
) {
  const nothing = () => {}
  render(
    <MemoryRouter initialEntries={[address]} useTransitions={false}>
      <DataTable
        plural="contacts"
        singular="contact"
        rows={rows}
        columns={columns}
        firstSort={columns[0].id}
        onAdd={nothing}
        onEdit={nothing}
        onDelete={nothing}
        filter={{
          label: 'Status',
          options: STATUSES,
          of: (row) => (row as unknown as Contact).status,
        }}
      />
      <Address />
    </MemoryRouter>,
  )
}

/** The first cell of each row, top first */
const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell')[0].textContent)
const heading = (name: string) => within(screen.getByRole('table')).getByRole('button', { name })
const search = (text: string) =>
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: text } })

const PEOPLE = [
  contact({ id: 1, name: 'bea', job_title: 'Buyer', status: 'customer' }),
  contact({ id: 2, name: 'Al', job_title: null }),
  contact({ id: 3, name: 'Cy', job_title: 'Accountant' }),
]

test('sorting turns around when clicked again, ignores case and keeps blanks last', () => {
  open(PEOPLE, contactColumns)
  expect(names()).toEqual(['Al', 'bea', 'Cy'])

  fireEvent.click(heading('Job title'))
  expect(names()).toEqual(['Cy', 'bea', 'Al'])
  fireEvent.click(heading('Job title'))
  expect(names()).toEqual(['bea', 'Cy', 'Al'])
  expect(screen.getByRole('status').textContent).toBe('?sort=job&dir=desc')
})

test('search matches any text column, and works with the status filter and its counts', () => {
  open(PEOPLE, contactColumns)

  search('BUY')
  expect(names()).toEqual(['bea'])
  expect(screen.getByRole('button', { name: 'All 1' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Lead 0' })).toBeTruthy()

  search('')
  fireEvent.click(screen.getByRole('button', { name: 'Lead 2' }))
  expect(names()).toEqual(['Al', 'Cy'])

  search('nobody')
  expect(screen.getByText('No contacts match your search')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))
  expect(names()).toHaveLength(3)
})

test('stages sort in pipeline order', () => {
  const stages = ['won', 'negotiation', 'new', 'lost', 'proposal', 'qualified'] as const
  open(
    stages.map((stage, id) => deal({ id, stage, name: stage })),
    dealColumns,
    '/?sort=stage',
  )

  expect(names()).toEqual(['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'])
})

test('there are 25 rows to a page, and the web address restores the page', () => {
  const rows = Array.from({ length: 30 }, (_, id) => contact({ id, name: `Person ${100 + id}` }))
  open(rows, contactColumns, '/?page=2')

  expect(names()).toEqual(['Person 125', 'Person 126', 'Person 127', 'Person 128', 'Person 129'])
  fireEvent.click(screen.getByRole('button', { name: 'Previous' }))
  expect(names()).toHaveLength(25)
})

test('a sort that names no column falls back to the first one', () => {
  open(PEOPLE, contactColumns, '/?sort=junk')

  expect(names()).toEqual(['Al', 'bea', 'Cy'])
  expect(screen.getByRole('columnheader', { name: 'Name' }).getAttribute('aria-sort')).toBe(
    'ascending',
  )
})

test('each row can be edited or deleted, and Next turns the page', () => {
  const rows = Array.from({ length: 26 }, (_, id) => contact({ id, name: `Person ${100 + id}` }))
  const onEdit = vi.fn()
  const onDelete = vi.fn()
  const onAdd = vi.fn()
  render(
    <MemoryRouter useTransitions={false}>
      <DataTable
        plural="contacts"
        singular="contact"
        rows={rows}
        columns={contactColumns}
        firstSort="name"
        onAdd={onAdd}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    </MemoryRouter>,
  )

  fireEvent.click(screen.getByRole('button', { name: 'Add contact' }))
  expect(onAdd).toHaveBeenCalledOnce()
  fireEvent.click(screen.getByRole('button', { name: 'Edit Person 100' }))
  expect(onEdit).toHaveBeenCalledWith(rows[0])
  fireEvent.click(screen.getByRole('button', { name: 'Delete Person 101' }))
  expect(onDelete).toHaveBeenCalledWith(rows[1])

  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  expect(names()).toEqual(['Person 125'])
})
