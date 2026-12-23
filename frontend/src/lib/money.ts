const full = new Intl.NumberFormat('en-US')
const compact = (digits: number) =>
  new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: digits })
const thousands = compact(1)
const millions = compact(2)

/** Money always shows its currency: US$48,500 */
export const money = (dollars: number) => `US$${full.format(dollars)}`

/** For tight spaces: US$48.5K or US$1.65M */
export const shortMoney = (dollars: number) =>
  `US$${(dollars < 1_000_000 ? thousands : millions).format(dollars)}`
