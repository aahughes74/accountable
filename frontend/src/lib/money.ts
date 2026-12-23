const full = new Intl.NumberFormat('en-US')
const short = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

/** Money always shows its currency: US$48,500 */
export const money = (dollars: number) => `US$${full.format(dollars)}`

/** For tight spaces: US$48.5K */
export const shortMoney = (dollars: number) => `US$${short.format(dollars)}`
