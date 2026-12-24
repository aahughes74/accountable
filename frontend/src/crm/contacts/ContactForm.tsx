import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import Field from '../../components/Field'
import FormDialog from '../../components/FormDialog'
import FormUnavailable from '../../components/FormUnavailable'
import Combobox from '../../components/ui/Combobox'
import { input } from '../../components/ui/styles'
import { changed, save, useOrganizations } from '../records'
import { STATUSES } from '../status'
import type { Contact } from '../types'

const schema = z.object({
  name: z.string().trim().min(1, 'This is required'),
  email: z.union([z.literal(''), z.email('Enter an email address')]),
  phone: z.string().trim(),
  job_title: z.string().trim(),
  organization_id: z.number().nullable(),
  status: z.enum(['lead', 'qualified', 'customer']),
})

const valuesOf = (record?: Contact): z.infer<typeof schema> => ({
  name: record?.name ?? '',
  email: record?.email ?? '',
  phone: record?.phone ?? '',
  job_title: record?.job_title ?? '',
  organization_id: record?.organization_id ?? null,
  status: record?.status ?? 'lead',
})

export default function ContactForm({
  record,
  onClose,
}: {
  record?: Contact
  onClose: () => void
}) {
  const client = useQueryClient()
  const { data: organizations, isError, refetch } = useOrganizations()
  const values = valuesOf(record)
  const form = useForm({ resolver: zodResolver(schema), defaultValues: values })
  const { errors } = form.formState
  const title = record ? 'Edit contact' : 'Add contact'

  if (!organizations) {
    return (
      <FormUnavailable
        title={title}
        failed={isError}
        retry={() => void refetch()}
        onClose={onClose}
      />
    )
  }

  return (
    <FormDialog
      title={title}
      submitLabel={record ? 'Save changes' : 'Add contact'}
      form={form}
      onClose={onClose}
      onSubmit={(next) =>
        save(client, '/contacts', record?.id, record ? changed(values, next) : next)
      }
    >
      <Field id="contact-name" label="Name" required error={errors.name?.message}>
        <input id="contact-name" className={input} {...form.register('name')} />
      </Field>
      <div className="grid grid-cols-2 gap-3.5">
        <Field id="contact-email" label="Email" error={errors.email?.message}>
          <input id="contact-email" type="email" className={input} {...form.register('email')} />
        </Field>
        <Field id="contact-phone" label="Phone" error={errors.phone?.message}>
          <input id="contact-phone" className={input} {...form.register('phone')} />
        </Field>
        <Field id="contact-job" label="Job title" error={errors.job_title?.message}>
          <input id="contact-job" className={input} {...form.register('job_title')} />
        </Field>
        <Field id="contact-status" label="Status" required error={errors.status?.message}>
          <select id="contact-status" className={input} {...form.register('status')}>
            {STATUSES.map((status) => (
              <option key={status.value} value={status.value}>
                {status.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field id="contact-organization" label="Organization" error={errors.organization_id?.message}>
        <Controller
          control={form.control}
          name="organization_id"
          render={({ field }) => (
            <Combobox
              id="contact-organization"
              value={field.value}
              onChange={field.onChange}
              placeholder="Choose an organization"
              noneLabel="No organization"
              groups={[{ options: organizations.map((o) => ({ value: o.id, label: o.name })) }]}
            />
          )}
        />
      </Field>
    </FormDialog>
  )
}
