import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import Field from '../../components/Field'
import FormDialog from '../../components/FormDialog'
import { input } from '../../components/ui/styles'
import { changed, save, useOrganizations } from '../records'
import type { Organization } from '../types'

/** "example.com" or a full http or https address. The backend checks again. */
const website = (value: string) =>
  value === '' || /^(https?:\/\/)?[^\s/:?#]+\.[^\s/:?#]+(:\d+)?([/?#]\S*)?$/i.test(value)

const schema = z.object({
  name: z.string().trim().min(1, 'This is required'),
  website: z.string().trim().refine(website, 'Enter a web address, such as example.com'),
  industry: z.string().trim(),
  notes: z.string().trim(),
})

export const industriesOf = (organizations: Organization[]) =>
  [...new Set(organizations.flatMap((organization) => organization.industry ?? []))].sort()

const valuesOf = (record?: Organization) => ({
  name: record?.name ?? '',
  website: record?.website ?? '',
  industry: record?.industry ?? '',
  notes: record?.notes ?? '',
})

export default function OrganizationForm({
  record,
  onClose,
}: {
  record?: Organization
  onClose: () => void
}) {
  const client = useQueryClient()
  const industries = industriesOf(useOrganizations().data ?? [])
  const values = valuesOf(record)
  const form = useForm({ resolver: zodResolver(schema), defaultValues: values })
  const { errors } = form.formState

  return (
    <FormDialog
      title={record ? 'Edit organization' : 'Add organization'}
      submitLabel={record ? 'Save changes' : 'Add organization'}
      form={form}
      onClose={onClose}
      onSubmit={(next) =>
        save(client, '/organizations', record?.id, record ? changed(values, next) : next)
      }
    >
      <Field id="organization-name" label="Name" required error={errors.name?.message}>
        <input id="organization-name" className={input} {...form.register('name')} />
      </Field>
      <Field id="organization-website" label="Website" error={errors.website?.message}>
        <input id="organization-website" className={input} {...form.register('website')} />
      </Field>
      <Field id="organization-industry" label="Industry" error={errors.industry?.message}>
        <input
          id="organization-industry"
          list="industries"
          autoComplete="off"
          className={input}
          {...form.register('industry')}
        />
        <datalist id="industries">
          {industries.map((industry) => (
            <option key={industry} value={industry} />
          ))}
        </datalist>
      </Field>
      <Field id="organization-notes" label="Notes" error={errors.notes?.message}>
        <textarea id="organization-notes" rows={4} className={input} {...form.register('notes')} />
      </Field>
    </FormDialog>
  )
}
