import { useEffect, useState } from 'react'
import { api } from '../lib/api.js'
import Loading from '../components/Loading.jsx'
import { AuthContext } from './authContext.js'


export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api('/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
  }, [])

  async function login(email, password) {
    const data = await api('/auth/login', { method: 'POST', body: { email, password } })
    setUser(data.user)
    return data.user
  }

  async function register(fields) {
    const data = await api('/auth/register', { method: 'POST', body: fields })
    setUser(data.user)
    return data.user
  }

  async function logout() {
    await api('/auth/logout', { method: 'POST' })
    setUser(null)
  }

  return (
    <AuthContext value={{ user, loading, login, register, logout, setUser }}>
      {/* nothing renders until /auth/me answers, so the navbar never shows Login to someone already logged in */}
      {loading ? (
        <div className="flex min-h-screen items-center justify-center">
          <Loading />
        </div>
      ) : (
        children
      )}
    </AuthContext>
  )
}
