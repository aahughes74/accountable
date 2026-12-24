import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { Controller, useForm, useWatch, type UseFormReturn } from 'react-hook-form'
import { z } from 'zod'
import Field from '../../components/Field'
import FormDialog from '../../components/FormDialog'
import FormUnavailable from '../../components/FormUnavailable'
import Combobox from '../../components/ui/Combobox'
import Modal from '../../components/ui/Modal'
import { button, input } from '../../components/ui/styles'
import { localDate } from '../../lib/dates'
import { save, useContacts, useOrganizations } from '../records'
import { STAGES, stageOf } from '../stages'
import type { Deal, Stage } from '../types'
import { afterStageChange, contactGroups, dealBody, dealValues, type DealValues } from './form'

const whole = (most: number, message: string) =>
  z.string().refine((text) => /^\d+$/.test(text.trim()) && Number(text) <= most, message)

/** `needsOrganization` is false only for a deal whose organization has been deleted. */
const schema = (needsOrganization: boolean) =>
  z
    .object({
      name: z.string().trim().min(1, 'This is required'),
      organization_id: z
        .number()
        .nullable()
        .refine((id) => !needsOrganization || id !== null, 'This is required'),
      contact_id: z.number().nullable(),
      stage: z.enum(['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost']),
      value: whole(1_000_000_000_000, 'Enter a whole number of US dollars, 0 or more'),
      probability: whole(100, 'Enter a whole number from 0 to 100'),
      close_date: z.string().min(1, 'This is required'),
    })
    .refine((deal) => stageOf(deal.stage).open || deal.close_date <= localDate(), {
      path: ['close_date'],
      message: "A closed deal's close date can't be in the future",
    })

type StageFieldsProps = {
  form: UseFormReturn<DealValues>
  record?: Deal
  today: string
}

/** The stage, and the figures that follow from it. */
function StageFields({ form, record, today }: StageFieldsProps) {
  const { errors } = form.formState
  const chosenStage = useWatch({ control: form.control, name: 'stage' })

  function chooseStage(next: Stage) {
    const shown = afterStageChange(form.getValues(), next, record, today)
    form.setValue('stage', next, { shouldDirty: true })
    form.setValue('probability', shown.probability, { shouldDirty: true })
    form.setValue('close_date', shown.close_date, { shouldDirty: true })
    form.clearErrors(['probability', 'close_date'])
  }

  const closed = !stageOf(chosenStage).open

  return (
    <div className="grid grid-cols-2 gap-3.5">
      <Field id="deal-stage" label="Stage" required>
        <select
          id="deal-stage"
          className={input}
          value={chosenStage}
          onChange={(event) => chooseStage(event.target.value as Stage)}
        >
          {STAGES.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.name}
            </option>
          ))}
        </select>
      </Field>
      <Field id="deal-value" label="Value in US dollars" required error={errors.value?.message}>
        <input
          id="deal-value"
          inputMode="numeric"
          className={`${input} font-mono`}
          {...form.register('value')}
        />
      </Field>
      <Field
        id="deal-probability"
        label="Probability (%)"
        required
        error={errors.probability?.message}
        hint={
          closed
            ? `Always ${stageOf(chosenStage).probability}% for ${stageOf(chosenStage).name}`
            : undefined
        }
      >
        <input
          id="deal-probability"
          inputMode="numeric"
          readOnly={closed}
          className={`${input} font-mono read-only:opacity-60`}
          {...form.register('probability')}
        />
      </Field>
      <Field id="deal-close" label="Close date" required error={errors.close_date?.message}>
        <input
          id="deal-close"
          type="date"
          max={closed ? today : undefined}
          className={`${input} font-mono`}
          {...form.register('close_date')}
        />
      </Field>
    </div>
  )
}

type Props = {
  record?: Deal
  /** The column a new deal was added from */
  stage?: Stage
  onSaved?: (saved: Deal) => void
  onClose: () => void
}

export default function DealForm({ record, stage = 'new', onSaved, onClose }: Props) {
  const client = useQueryClient()
  const organizationList = useOrganizations()
  const contactList = useContacts()
  const organizations = organizationList.data
  const contacts = contactList.data
  const today = localDate()
  const form = useForm<DealValues>({
    resolver: zodResolver(schema(!record || record.organization_id !== null)),
    defaultValues: dealValues(record, stage, today),
  })
  const { errors } = form.formState
  const organizationId = useWatch({ control: form.control, name: 'organization_id' })
  const title = record ? 'Edit deal' : 'Add deal'

  if (!record && organizations?.length === 0) {
    return (
      <Modal title={title} narrow onClose={onClose}>
        <p className="mb-5">Every deal belongs to an organization. Add an organization first.</p>
        <div className="flex justify-end">
          <button type="button" className={button.quiet} onClick={onClose}>
            Close
          </button>
        </div>
      </Modal>
    )
  }
  if (!organizations || !contacts) {
    const lists = [organizationList, contactList]
    return (
      <FormUnavailable
        title={title}
        failed={lists.some((list) => list.isError)}
        retry={() => lists.forEach((list) => void list.refetch())}
        onClose={onClose}
      />
    )
  }

  return (
    <FormDialog
      title={title}
      submitLabel={record ? 'Save changes' : 'Add deal'}
      form={form}
      onClose={onClose}
      onSubmit={async (values) => {
        const saved = await save<Deal>(client, '/deals', record?.id, dealBody(values, record))
        onSaved?.(saved)
      }}
    >
      <Field id="deal-name" label="Name" required error={errors.name?.message}>
        <input id="deal-name" className={input} {...form.register('name')} />
      </Field>
      <Field
        id="deal-organization"
        label="Organization"
        required
        error={errors.organization_id?.message}
      >
        <Controller
          control={form.control}
          name="organization_id"
          render={({ field }) => (
            <Combobox
              id="deal-organization"
              value={field.value}
              onChange={field.onChange}
              placeholder="Choose an organization"
              invalid={!!errors.organization_id}
              groups={[{ options: organizations.map((o) => ({ value: o.id, label: o.name })) }]}
            />
          )}
        />
      </Field>
      <Field id="deal-contact" label="Main contact" error={errors.contact_id?.message}>
        <Controller
          control={form.control}
          name="contact_id"
          render={({ field }) => (
            <Combobox
              id="deal-contact"
              value={field.value}
              onChange={field.onChange}
              placeholder="Choose a contact"
              noneLabel="No main contact"
              groups={contactGroups(contacts, organizationId)}
            />
          )}
        />
      </Field>
      <StageFields form={form} record={record} today={today} />
    </FormDialog>
  )
}
