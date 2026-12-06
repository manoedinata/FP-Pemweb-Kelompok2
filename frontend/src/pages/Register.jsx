import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { useAuth } from '../auth/AuthContext.jsx'
import { safeNext, withNext } from '../auth/redirect.js'
import FormField from '../components/FormField.jsx'
import Loading from '../components/Loading.jsx'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// same rules and wording as POST /api/auth/register, plus the confirmation field (client only)
function validate({ name, nrp, email, password, confirm }) {
  const errors = {}
  if (!name.trim()) errors.name = 'Nama wajib diisi'
  if (!nrp.trim()) errors.nrp = 'NRP wajib diisi'
  if (!EMAIL_RE.test(email.trim())) errors.email = 'Email tidak valid'
  if (password.length < 8) errors.password = 'Password minimal 8 karakter'
  if (confirm !== password) errors.confirm = 'Konfirmasi password tidak sama'
  return errors
}

export default function Register() {
  const { user, loading, register } = useAuth()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))

  const [form, setForm] = useState({ name: '', nrp: '', email: '', password: '', confirm: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (loading) return <Loading />
  // registering also logs the user in, so this doubles as the redirect after success
  if (user) return <Navigate to={next} replace />

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))

  async function handleSubmit(e) {
    e.preventDefault()
    setFormError('')
    const found = validate(form)
    setErrors(found)
    if (Object.keys(found).length) return

    setSubmitting(true)
    try {
      await register({
        name: form.name.trim(),
        nrp: form.nrp.trim(),
        email: form.email.trim(),
        password: form.password,
      })
    } catch (err) {
      setErrors(err.errors)
      // no field-level detail (e.g. server unreachable): show the message on top
      setFormError(Object.keys(err.errors).length ? '' : err.message)
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-sm">
      <h1>Daftar Akun</h1>
      <form
        onSubmit={handleSubmit}
        noValidate
        className="flex flex-col gap-4 rounded-card border border-hairline bg-surface p-6"
      >
        {formError && (
          <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
            {formError}
          </p>
        )}
        <FormField
          id="name"
          label="Nama lengkap"
          autoComplete="name"
          value={form.name}
          onChange={set('name')}
          error={errors.name}
        />
        <FormField
          id="nrp"
          label="NRP"
          inputMode="numeric"
          autoComplete="off"
          value={form.nrp}
          onChange={set('nrp')}
          error={errors.nrp}
        />
        <FormField
          id="email"
          label="Email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={set('email')}
          error={errors.email}
        />
        <FormField
          id="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={set('password')}
          error={errors.password}
        />
        <FormField
          id="confirm"
          label="Konfirmasi password"
          type="password"
          autoComplete="new-password"
          value={form.confirm}
          onChange={set('confirm')}
          error={errors.confirm}
        />
        <button type="submit" className="button w-full disabled:opacity-50" disabled={submitting}>
          {submitting ? 'Memproses...' : 'Daftar'}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-fg-secondary">
        Sudah punya akun? <Link to={withNext('/login', next)}>Login</Link>
      </p>
    </div>
  )
}
