// Lets any screen open a form or a delete message over itself. FormsProvider draws them.
import { createContext, useContext } from 'react'
import type { ActivityTarget } from './activities/ActivityForm'
import type { Kind } from './records'
import type { Activity, Contact, Organization, Stage } from './types'

export type Forms = {
  organization: (record?: Organization) => void
  contact: (record?: Contact) => void
  addDeal: (stage?: Stage) => void
  editDeal: (id: number) => void
  logActivity: (target: ActivityTarget) => void
  editActivity: (activity: Activity) => void
  deleteActivity: (activity: Activity) => void
  deleteRecord: (kind: Kind, record: { id: number; name: string }, onDeleted?: () => void) => void
}

export const FormsContext = createContext<Forms | null>(null)

export const useForms = () => useContext(FormsContext)!

