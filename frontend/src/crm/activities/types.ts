import { Mail, Phone, StickyNote } from 'lucide-react'
import type { TimelineEntry } from '../types'

/** The name of whoever logged the activity or changed the stage */
export const whoDid = (entry: TimelineEntry) =>
  entry.kind === 'activity' ? entry.created_by : entry.changed_by

export const ACTIVITY_TYPES = [
  { value: 'note', label: 'Note', icon: StickyNote },
  { value: 'call', label: 'Call', icon: Phone },
  { value: 'email', label: 'Email', icon: Mail },
] as const
