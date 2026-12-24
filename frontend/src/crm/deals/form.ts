// What the deal form does when its stage changes (D2 to D6), and what it sends.
import { addDays } from '../../lib/dates'
import { changed } from '../records'
import { stageOf } from '../stages'
import type { Contact, Deal, Stage } from '../types'
import type { OptionGroup } from '../../components/ui/Combobox'

export type DealValues = {
  name: string
  organization_id: number | null
  contact_id: number | null
  stage: Stage
  value: string
  probability: string
  close_date: string
}

export function dealValues(deal: Deal | undefined, stage: Stage, today: string): DealValues {
  if (deal) {
    const { name, organization_id, contact_id, value, probability, close_date } = deal
    return {
      name,
      organization_id,
      contact_id,
      stage: deal.stage,
      value: String(value),
      probability: String(probability),
      close_date,
    }
  }
  const { open, probability } = stageOf(stage)
  return {
    name: '',
    organization_id: null,
    contact_id: null,
    stage,
    value: '',
    probability: String(probability),
    close_date: open ? addDays(today, 30) : today,
  }
}

/** The probability and close date to show once another stage is chosen. */
export function afterStageChange(
  current: DealValues,
  stage: Stage,
  saved: Deal | undefined,
  today: string,
): Pick<DealValues, 'probability' | 'close_date'> {
  // Back to the saved stage: nothing about it changes after all
  if (saved?.stage === stage) {
    return { probability: String(saved.probability), close_date: saved.close_date }
  }
  const { open, probability } = stageOf(stage)
  let close_date = today
  if (open) {
    // A date that only came from closing the deal is not an expected close date
    close_date = stageOf(current.stage).open
      ? current.close_date
      : (saved?.close_date ?? addDays(today, 30))
  }
  return { probability: String(probability), close_date }
}

function body(values: DealValues) {
  return {
    ...values,
    name: values.name.trim(),
    value: Number(values.value),
    probability: Number(values.probability),
  }
}

/** A new deal sends everything. An edit sends what changed, and with a new stage both figures. */
export function dealBody(values: DealValues, saved: Deal | undefined) {
  const next = body(values)
  if (!saved) return next
  const before = body(dealValues(saved, saved.stage, ''))
  const edits = changed(before, next)
  if (edits.stage !== undefined) {
    return { ...edits, probability: next.probability, close_date: next.close_date }
  }
  return edits
}

/** A reopened deal keeps its close date, which the user should check (D6). */
export const reopens = (from: Stage, to: Stage) => !stageOf(from).open && stageOf(to).open

/** The chosen organization's contacts come first, and any other contact can still be picked (R4). */
export function contactGroups(contacts: Contact[], organizationId: number | null): OptionGroup[] {
  const option = (contact: Contact) => ({
    value: contact.id,
    label: contact.name,
    detail: contact.organization_name,
  })
  const theirs = contacts.filter(
    (c) => organizationId !== null && c.organization_id === organizationId,
  )
  if (theirs.length === 0) return [{ options: contacts.map(option) }]
  return [
    { heading: 'At this organization', options: theirs.map(option) },
    { heading: 'Other contacts', options: contacts.filter((c) => !theirs.includes(c)).map(option) },
  ]
}
