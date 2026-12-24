import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import Field from '../../components/Field'
import FormDialog from '../../components/FormDialog'
import { input } from '../../components/ui/styles'
import { localDateTime } from '../../lib/dates'
import { changed, save } from '../records'
import type { Activity } from '../types'
import { ACTIVITY_TYPES } from './types'

const schema = z.object({
  type: z.enum(['note', 'call', 'email']),
  description: z.string().trim().min(1, 'This is required'),
  happened_at: z
    .string()
    .min(1, 'This is required')
    .refine((text) => text <= localDateTime(new Date()), "This can't be in the future"),
  follow_up_date: z.string(),
  done: z.boolean(),
})

const valuesOf = (record?: Activity): z.infer<typeof schema> => ({
  type: record?.type ?? 'note',
  description: record?.description ?? '',
  happened_at: localDateTime(record ? new Date(record.at) : new Date()),
  follow_up_date: record?.follow_up_date ?? '',
  done: record?.done ?? false,
})

export type ActivityTarget = { contact_id: number } | { deal_id: number }

type Props = { record?: Activity; target?: ActivityTarget; onClose: () => void }

export default function ActivityForm({ record, target, onClose }: Props) {
  const client = useQueryClient()
  const values = valuesOf(record)
  const form = useForm({ resolver: zodResolver(schema), defaultValues: values })
  const { errors, defaultValues } = form.formState
  const followUp = useWatch({ control: form.control, name: 'follow_up_date' })

  return (
    <FormDialog
      title={record ? 'Edit activity' : 'Log activity'}
      submitLabel={record ? 'Save changes' : 'Log activity'}
      form={form}
      onClose={onClose}
      onSubmit={(next) => {
        // The time is sent only if it was changed: the input has no seconds, and "now" is the server's
        const edits: Record<string, unknown> = changed(
          { ...values, happened_at: defaultValues!.happened_at! },
          next,
        )
        const happened = edits.happened_at
          ? { happened_at: new Date(next.happened_at).toISOString() }
          : {}
        const follow_up_date = next.follow_up_date || null
        const body = record
          ? { ...edits, ...happened, ...('follow_up_date' in edits && { follow_up_date }) }
          : {
              ...target,
              type: next.type,
              description: next.description,
              follow_up_date,
              done: next.done,
              ...happened,
            }
        return save(client, '/activities', record?.id, body)
      }}
    >
      <div className="grid grid-cols-2 gap-3.5">
        <Field id="activity-type" label="Type" required>
          <select id="activity-type" className={input} {...form.register('type')}>
            {ACTIVITY_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
        </Field>
        <Field
          id="activity-when"
          label="When it happened"
          required
          error={errors.happened_at?.message}
        >
          <input
            id="activity-when"
            type="datetime-local"
            className={`${input} font-mono`}
            {...form.register('happened_at')}
          />
        </Field>
      </div>
      <Field
        id="activity-description"
        label="Description"
        required
        error={errors.description?.message}
      >
        <textarea
          id="activity-description"
          rows={4}
          className={input}
          {...form.register('description')}
        />
      </Field>
      <Field id="activity-follow-up" label="Follow-up date" error={errors.follow_up_date?.message}>
        <input
          id="activity-follow-up"
          type="date"
          className={`${input} font-mono`}
          {...form.register('follow_up_date')}
        />
      </Field>
      {followUp && (
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            className="size-[18px] accent-green-dark"
            {...form.register('done')}
          />
          Follow-up is done
        </label>
      )}
    </FormDialog>
  )
}
