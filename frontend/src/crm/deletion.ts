// What a delete message says will happen to the linked records.
export type Preview =
  | { kind: 'organizations'; contacts: number; deals: number }
  | { kind: 'contacts'; deals: number; activities_kept: number; activities_deleted: number }
  | { kind: 'deals'; activities_kept: number; activities_deleted: number }

const count = (number: number, one: string, many = `${one}s`) =>
  `${number} ${number === 1 ? one : many}`
const will = (number: number) => (number === 1 ? 'Its' : 'Their')

function activities(kept: number, deleted: number, keptBecause: string): string[] {
  const sentences = []
  if (kept) {
    sentences.push(
      `${count(kept, 'activity', 'activities')} also linked to a ${keptBecause} will be kept.`,
    )
  }
  if (deleted) sentences.push(`${count(deleted, 'activity', 'activities')} will be deleted.`)
  return sentences
}

export function consequences(preview: Preview): string {
  if (preview.kind === 'organizations') {
    const { contacts, deals } = preview
    const linked = [contacts && count(contacts, 'contact'), deals && count(deals, 'deal')].filter(
      Boolean,
    )
    if (linked.length === 0) return 'It has no contacts or deals.'
    return `${will(contacts + deals)} ${linked.join(' and ')} will be kept, with no organization.`
  }
  if (preview.kind === 'contacts') {
    const sentences = activities(preview.activities_kept, preview.activities_deleted, 'deal')
    if (preview.deals) {
      sentences.unshift(`${count(preview.deals, 'deal')} will be kept, with no main contact.`)
    }
    return sentences.join(' ') || 'It has no deals or activities.'
  }
  const sentences = activities(preview.activities_kept, preview.activities_deleted, 'contact')
  sentences.push(
    'Its stage history will be deleted, and it will no longer count in the dashboard figures.',
  )
  return sentences.join(' ')
}
