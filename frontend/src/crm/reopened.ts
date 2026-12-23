import { toast } from 'sonner'
import type { Forms } from './forms'

export function reopenedMessage(forms: Forms, deal: { id: number; name: string }) {
  toast(`${deal.name} is open again. Check its close date.`, {
    id: `reopened-${deal.id}`,
    duration: 15_000,
    action: { label: 'Edit deal', onClick: () => forms.editDeal(deal.id) },
  })
}
