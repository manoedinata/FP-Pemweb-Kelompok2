import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth/AuthContext.jsx'
import FormField from '../components/FormField.jsx'
import { FIELD, LABEL } from '../components/formClasses.js'
import { api } from '../lib/api.js'

const OLDEST_BATCH_YEAR = 1960
const BIO_MAX = 500
const CARD = 'flex flex-col gap-4 rounded-card border border-hairline bg-surface p-6'
const ALERT = 'm-0 rounded-control bg-danger-soft px-3 py-2 text-sm text-danger'
const SUCCESS = 'm-0 rounded-control bg-success-soft px-3 py-2 text-sm text-success'

function isHttpUrl(value) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

const fromUser = (user) => ({
  name: user.name ?? '',
  department: user.department ?? '',
  batchYear: user.batchYear == null ? '' : String(user.batchYear),
  phone: user.phone ?? '',
  photoUrl: user.photoUrl ?? '',
  bio: user.bio ?? '',
})

// same rules and wording as parseProfile in api/_routes/users.js
function validateProfile({ name, department, batchYear, phone, photoUrl, bio }) {
  const errors = {}
  const maxYear = new Date().getFullYear() + 1
  if (!name.trim()) errors.name = 'Nama wajib diisi'
  else if (name.trim().length > 100) errors.name = 'Nama maksimal 100 karakter'
  if (department.trim().length > 100) errors.department = 'Departemen maksimal 100 karakter'
  const year = batchYear.trim()
  if (year && !(/^\d{4}$/.test(year) && Number(year) >= OLDEST_BATCH_YEAR && Number(year) <= maxYear)) {
    errors.batchYear = `Angkatan harus berupa tahun antara ${OLDEST_BATCH_YEAR} dan ${maxYear}`
  }
  if (phone.trim() && !/^\+?\d{8,15}$/.test(phone.trim().replace(/[\s-]/g, ''))) errors.phone = 'Nomor HP tidak valid'
  const url = photoUrl.trim()
  if (url && !isHttpUrl(url)) errors.photoUrl = 'URL foto harus diawali http:// atau https://'
  else if (url.length > 500) errors.photoUrl = 'URL foto maksimal 500 karakter'
  if (bio.trim().length > BIO_MAX) errors.bio = `Bio maksimal ${BIO_MAX} karakter`
  return errors
}

// same rules and wording as PUT /api/me/password, plus the confirmation field (client only)
function validatePassword({ currentPassword, newPassword, confirm }) {
  const errors = {}
  if (!currentPassword) errors.currentPassword = 'Password lama wajib diisi'
  if (newPassword.length < 8) errors.newPassword = 'Password minimal 8 karakter'
  else if (currentPassword && newPassword === currentPassword) errors.newPassword = 'Password baru harus berbeda dari password lama'
  if (confirm !== newPassword) errors.confirm = 'Konfirmasi password tidak sama'
  return errors
}

function ProfileForm({ user, onSaved }) {
  const [form, setForm] = useState(() => fromUser(user))
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saved, setSaved] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const set = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }))
    setSaved(false)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setFormError('')
    setSaved(false)
    const found = validateProfile(form)
    setErrors(found)
    if (Object.keys(found).length) return

    setSubmitting(true)
    try {
      const data = await api('/me', { method: 'PUT', body: form })
      onSaved(data.user)
      setForm(fromUser(data.user)) // show what the server stored (trimmed)
      setSaved(true)
    } catch (err) {
      setErrors(err.errors ?? {})
      // no field-level detail (e.g. server unreachable): show the message on top
      setFormError(Object.keys(err.errors ?? {}).length ? '' : err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className={CARD}>
      <h2 className="m-0">Data diri</h2>
      <p className="m-0 text-fg-secondary">
        Data ini mengisi form pendaftaran kegiatan secara otomatis. Email, NRP, dan nomor HP tidak tampil di{' '}
        <Link to={`/u/${user.id}`}>profil publikmu</Link>.
      </p>

      <dl className="m-0 grid grid-cols-3 gap-x-4 gap-y-1 rounded-control bg-raised p-3 text-sm">
        <dt className="text-fg-secondary">NRP</dt>
        <dd className="col-span-2 m-0 font-medium text-fg">{user.nrp}</dd>
        <dt className="text-fg-secondary">Email</dt>
        <dd className="col-span-2 m-0 font-medium break-all text-fg">{user.email}</dd>
        <dd className="col-span-3 m-0 mt-1 text-[13px] text-fg-muted">NRP dan email tidak bisa diubah</dd>
      </dl>

      {formError && <p role="alert" className={ALERT}>{formError}</p>}
      {saved && <p role="status" className={SUCCESS}>Perubahan disimpan</p>}

      <FormField id="profile-name" label="Nama lengkap" autoComplete="name" value={form.name} onChange={set('name')} error={errors.name} maxLength={100} />
      <FormField id="profile-department" label="Departemen" value={form.department} onChange={set('department')} error={errors.department} maxLength={100} />
      <FormField id="profile-batch" label="Angkatan" inputMode="numeric" placeholder="2025" value={form.batchYear} onChange={set('batchYear')} error={errors.batchYear} maxLength={4} />
      <FormField id="profile-phone" label="No. HP" type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} error={errors.phone} maxLength={20} />
      <FormField id="profile-photo" label="URL foto" type="url" placeholder="https://..." value={form.photoUrl} onChange={set('photoUrl')} error={errors.photoUrl} />
      <div>
        <label htmlFor="profile-bio" className={LABEL}>Bio</label>
        <textarea
          id="profile-bio"
          rows={4}
          className={`${errors.bio ? FIELD.replace('border-border', 'border-danger') : FIELD} h-auto py-2`}
          value={form.bio}
          onChange={set('bio')}
          aria-invalid={errors.bio ? true : undefined}
          aria-describedby="profile-bio-note"
        />
        <p id="profile-bio-note" className={`mt-1 text-[13px] tabular-nums ${errors.bio ? 'text-danger' : 'text-fg-muted'}`}>
          {errors.bio ?? `${form.bio.length}/${BIO_MAX}`}
        </p>
      </div>

      <div className="flex justify-end">
        <button type="submit" className="button disabled:opacity-50" disabled={submitting}>
          {submitting ? 'Menyimpan...' : 'Simpan perubahan'}
        </button>
      </div>
    </form>
  )
}

const EMPTY_PASSWORDS = { currentPassword: '', newPassword: '', confirm: '' }

function PasswordForm() {
  const [form, setForm] = useState(EMPTY_PASSWORDS)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [changed, setChanged] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const set = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }))
    setChanged(false)
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setFormError('')
    setChanged(false)
    const found = validatePassword(form)
    setErrors(found)
    if (Object.keys(found).length) return

    setSubmitting(true)
    try {
      await api('/me/password', { method: 'PUT', body: { currentPassword: form.currentPassword, newPassword: form.newPassword } })
      setForm(EMPTY_PASSWORDS)
      setChanged(true)
    } catch (err) {
      setErrors(err.errors ?? {})
      setFormError(Object.keys(err.errors ?? {}).length ? '' : err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className={CARD}>
      <h2 className="m-0">Ganti password</h2>
      {formError && <p role="alert" className={ALERT}>{formError}</p>}
      {changed && <p role="status" className={SUCCESS}>Password diganti</p>}
      <FormField id="current-password" label="Password lama" type="password" autoComplete="current-password" value={form.currentPassword} onChange={set('currentPassword')} error={errors.currentPassword} />
      <FormField id="new-password" label="Password baru" type="password" autoComplete="new-password" value={form.newPassword} onChange={set('newPassword')} error={errors.newPassword} />
      <FormField id="confirm-password" label="Konfirmasi password baru" type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} error={errors.confirm} />
      <div className="flex justify-end">
        <button type="submit" className="button disabled:opacity-50" disabled={submitting}>
          {submitting ? 'Menyimpan...' : 'Ganti password'}
        </button>
      </div>
    </form>
  )
}

export default function MyProfile() {
  const { user, setUser } = useAuth()

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6">
      <h1 className="m-0">Profil Saya</h1>
      <ProfileForm user={user} onSaved={setUser} />
      <PasswordForm />
    </div>
  )
}
