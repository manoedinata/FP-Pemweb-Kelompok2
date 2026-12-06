import { useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { useAuth } from '../auth/AuthContext.jsx'
import { safeNext, withNext } from '../auth/redirect.js'
import FormField from '../components/FormField.jsx'
import Loading from '../components/Loading.jsx'

function validate({ email, password }) {
  const errors = {}
  if (!email.trim()) errors.email = 'Email wajib diisi'
  if (!password) errors.password = 'Password wajib diisi'
  return errors
}

export default function Login() {
  const { user, loading, login } = useAuth()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))

  const [form, setForm] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (loading) return <Loading />
  // already logged in (or just logged in): go back to where the visitor came from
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
      await login(form.email.trim(), form.password)
      // user is now set; the redirect above takes over
    } catch (err) {
      setFormError(err.message)
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto w-full max-w-sm">
      <h1>Login</h1>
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
          autoComplete="current-password"
          value={form.password}
          onChange={set('password')}
          error={errors.password}
        />
        <button type="submit" className="button w-full disabled:opacity-50" disabled={submitting}>
          {submitting ? 'Memproses...' : 'Login'}
        </button>
      </form>
      <p className="mt-4 text-center text-sm text-fg-secondary">
        Belum punya akun? <Link to={withNext('/register', next)}>Daftar</Link>
      </p>
    </div>
  )
}
