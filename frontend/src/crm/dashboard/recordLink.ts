/** The page of the deal something belongs to, or else of its contact. */
export const recordLink = (entry: { deal_id: number | null; contact_id: number | null }) =>
  entry.deal_id !== null ? `/deals/${entry.deal_id}` : `/contacts/${entry.contact_id}`
