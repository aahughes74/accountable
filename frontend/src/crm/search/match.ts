/** How many results each group shows (S4) */
export const SHOWN = 5

/**
 * The records whose name contains the text, in any case (S2): names that start with it first, then
 * in name order. `more` is how many there are beyond the ones shown.
 */
export function match<T extends { id: number; name: string }>(records: T[], text: string) {
  const wanted = text.trim().toLowerCase()
  if (!wanted) return { shown: [], more: 0 }
  const starts = (record: T) => Number(record.name.toLowerCase().startsWith(wanted))
  const found = records
    .filter((record) => record.name.toLowerCase().includes(wanted))
    .sort((a, b) => starts(b) - starts(a) || a.name.localeCompare(b.name) || a.id - b.id)
  return { shown: found.slice(0, SHOWN), more: Math.max(0, found.length - SHOWN) }
}
