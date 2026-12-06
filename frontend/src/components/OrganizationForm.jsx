import { useState } from 'react'
import FormField from './FormField.jsx'
import { FIELD, LABEL, SECONDARY_BUTTON } from './formClasses.js'

const EMPTY = { name: '', description: '', logoUrl: '', contact: '' }

function isHttpUrl(value) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

// same rules and wording as parseOrganization in api/_routes/organizations.js
function validate({ name, logoUrl }) {
  const errors = {}
  if (!name.trim()) errors.name = 'Nama wajib diisi'
  if (logoUrl.trim() && !isHttpUrl(logoUrl.trim())) errors.logoUrl = 'URL logo harus diawali http:// atau https://'
  return errors
}

// Create and edit form for a Penyelenggara profile.
// onSubmit(fields) returns a promise; an ApiError it throws is shown on the form (field errors under each field).
export default function OrganizationForm({ initial, submitLabel, onSubmit, onCancel }) {
  const [form, setForm] = useState(() => ({ ...EMPTY, ...Object.fromEntries(Object.entries(initial ?? {}).filter(([k, v]) => k in EMPTY && v != null)) }))
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))

  async function handleSubmit(e) {
    e.preventDefault()
    setFormError('')
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length) return

    setSubmitting(true)
    try {
      await onSubmit(Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()])))
    } catch (err) {
      setErrors(err.errors ?? {})
      // no field-level detail (e.g. 403 or server unreachable): show the message on top
      setFormError(Object.keys(err.errors ?? {}).length ? '' : err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4 rounded-card border border-hairline bg-surface p-6">
      {formError && (
        <p role="alert" className="m-0 rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
          {formError}
        </p>
      )}
      <FormField id="org-name" label="Nama" value={form.name} onChange={set('name')} error={errors.name} maxLength={100} />
      <div>
        <label htmlFor="org-description" className={LABEL}>Deskripsi</label>
        <textarea
          id="org-description"
          rows={4}
          maxLength={2000}
          className={`${errors.description ? FIELD.replace('border-border', 'border-danger') : FIELD} h-auto py-2`}
          value={form.description}
          onChange={set('description')}
          aria-invalid={errors.description ? true : undefined}
          aria-describedby={errors.description ? 'org-description-error' : undefined}
        />
        {errors.description && <p id="org-description-error" className="mt-1 text-[13px] text-danger">{errors.description}</p>}
      </div>
      <FormField id="org-logo" label="URL logo" type="url" placeholder="https://..." value={form.logoUrl} onChange={set('logoUrl')} error={errors.logoUrl} />
      <FormField id="org-contact" label="Kontak" placeholder="Email, Instagram atau narahubung" value={form.contact} onChange={set('contact')} error={errors.contact} maxLength={200} />
      <div className="flex justify-end gap-2">
        {onCancel && (
          <button type="button" className={SECONDARY_BUTTON} onClick={onCancel}>Batal</button>
        )}
        <button type="submit" className="button disabled:opacity-50" disabled={submitting}>
          {submitting ? 'Menyimpan...' : submitLabel}
        </button>
      </div>
    </form>
  )
}
