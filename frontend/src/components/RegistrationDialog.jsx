import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../lib/api.js'
import { FIELD, LABEL, SECONDARY_BUTTON } from './formClasses.js'

const NOTE_MAX = 1000

function RegistrationForm({ activity, user, onClose, onRegistered, onConflict }) {
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const profile = [
    ['Nama', user.name],
    ['NRP', user.nrp],
    ['Departemen', user.department],
    ['Angkatan', user.batchYear],
    ['No. HP', user.phone],
  ]
  const incomplete = !user.department || !user.batchYear || !user.phone

  async function handleSubmit(e) {
    e.preventDefault()
    setFormError('')
    setErrors({})
    setSubmitting(true)
    try {
      const data = await api(`/activities/${activity.id}/registrations`, { method: 'POST', body: { note: note.trim() } })
      onRegistered(data.registration)
    } catch (err) {
      setErrors(err.errors ?? {})
      // no field-level detail (e.g. quota full or already registered): show the message on top
      setFormError(Object.keys(err.errors ?? {}).length ? '' : err.message)
      // the server's answer is newer than this page; let the button catch up with it
      if (err.status === 409) onConflict()
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4 p-6">
      <div>
        <h2 id="registration-title" className="m-0">Daftar kegiatan</h2>
        <p className="m-0 mt-1 text-fg-secondary">{activity.title}</p>
      </div>

      {formError && (
        <p role="alert" className="m-0 rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
          {formError}
        </p>
      )}

      <div>
        <dl className="m-0 grid grid-cols-3 gap-x-4 gap-y-1 rounded-control bg-raised p-3 text-sm">
          {profile.map(([label, value]) => (
            <div key={label} className="col-span-3 grid grid-cols-3 gap-x-4">
              <dt className="text-fg-secondary">{label}</dt>
              <dd className="col-span-2 m-0 font-medium text-fg">
                {value || <span className="font-normal text-fg-muted">Belum diisi</span>}
              </dd>
            </div>
          ))}
        </dl>
        <p className="m-0 mt-2 text-[13px] text-fg-muted">
          Data diri diambil dari profilmu.{' '}
          {incomplete && <Link to="/profil">Lengkapi di profil</Link>}
        </p>
      </div>

      <div>
        <label htmlFor="registration-note" className={LABEL}>Catatan atau motivasi (opsional)</label>
        <textarea
          id="registration-note"
          rows={4}
          maxLength={NOTE_MAX}
          autoFocus
          className={`${errors.note ? FIELD.replace('border-border', 'border-danger') : FIELD} h-auto py-2`}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          aria-invalid={errors.note ? true : undefined}
          aria-describedby={errors.note ? 'registration-note-error' : undefined}
        />
        {errors.note && <p id="registration-note-error" className="mt-1 text-[13px] text-danger">{errors.note}</p>}
      </div>

      <div className="flex justify-end gap-2">
        <button type="button" className={SECONDARY_BUTTON} onClick={onClose} disabled={submitting}>Batal</button>
        <button type="submit" className="button disabled:opacity-50" disabled={submitting}>
          {submitting ? 'Mengirim...' : 'Kirim pendaftaran'}
        </button>
      </div>
    </form>
  )
}

// Modal built on the native <dialog>: focus trap, Esc and backdrop come from the browser.
// The form is mounted only while open, so it starts empty every time.
export default function RegistrationDialog({ open, onClose, ...formProps }) {
  const ref = useRef(null)

  useEffect(() => {
    const dialog = ref.current
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby="registration-title"
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-auto w-11/12 max-w-md rounded-card border border-hairline bg-surface p-0 text-fg shadow-float backdrop:bg-fg/40 open:animate-menu-in motion-reduce:animate-none"
    >
      {open && <RegistrationForm {...formProps} onClose={onClose} />}
    </dialog>
  )
}
