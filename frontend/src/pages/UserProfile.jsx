import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../lib/api.js'
import AchievementCard from '../components/AchievementCard.jsx'
import EmptyState from '../components/EmptyState.jsx'
import Loading from '../components/Loading.jsx'

const AVATAR = 'size-24 shrink-0 rounded-full border border-hairline object-cover'

export default function UserProfile() {
  const { id } = useParams()
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    async function load() {
      setLoading(true)
      setNotFound(false)
      setError('')
      try {
        // unknown or deactivated accounts come back as 404 from the API
        const data = await api(`/users/${encodeURIComponent(id)}`)
        if (active) setUser(data.user)
      } catch (err) {
        if (!active) return
        if (err.status === 404) setNotFound(true)
        else setError(err.message)
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [id])

  if (loading) return <Loading />

  if (notFound) {
    return (
      <div className="flex flex-col gap-4">
        <EmptyState title="Pengguna tidak ditemukan">
          Profil yang kamu cari tidak tersedia atau akunnya sudah dinonaktifkan.
        </EmptyState>
        <Link to="/">Kembali ke Beranda</Link>
      </div>
    )
  }

  if (error) {
    return (
      <p role="alert" className="rounded-control bg-danger-soft px-3 py-2 text-sm text-danger">
        {error}
      </p>
    )
  }

  const meta = [user.department, user.batchYear && `Angkatan ${user.batchYear}`].filter(Boolean).join(' · ')
  // achievement cards show the owner's name; here it is always this user
  const achievements = user.achievements.map((a) => ({ ...a, user: { name: user.name } }))

  return (
    <section className="flex flex-col gap-8">
      <header className="flex flex-col items-start gap-6 border-b border-hairline pb-6 sm:flex-row">
        {user.photoUrl ? (
          <img src={user.photoUrl} alt="" className={AVATAR} />
        ) : (
          <span className={`${AVATAR} inline-flex items-center justify-center bg-accent text-2xl font-medium text-white`} aria-hidden="true">
            {user.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()}
          </span>
        )}
        <div className="flex flex-col gap-2">
          <h1 className="m-0">{user.name}</h1>
          {meta && <p className="m-0 text-fg-secondary">{meta}</p>}
          {user.bio && <p className="m-0 max-w-[70ch]">{user.bio}</p>}
        </div>
      </header>

      <div className="flex flex-col gap-4">
        <h2 className="m-0">Penyelenggara</h2>
        {user.memberships.length === 0 ? (
          <EmptyState title="Belum tergabung dalam Penyelenggara" />
        ) : (
          <ul className="m-0 flex list-none flex-wrap gap-3 p-0">
            {user.memberships.map(({ organization: org, role }) => (
              <li key={org.id}>
                <Link
                  to={`/penyelenggara/${org.slug}`}
                  className="flex items-center gap-2 rounded-control border border-border bg-surface px-3 py-2 text-fg no-underline transition-colors duration-150 ease-soft hover:bg-raised hover:text-fg"
                >
                  {org.logoUrl && <img src={org.logoUrl} alt="" className="size-6 rounded-full object-cover" />}
                  <span className="font-medium">{org.name}</span>
                  {role === 'OWNER' && <span className="text-xs text-fg-muted">Pemilik</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-col gap-4">
        <h2 className="m-0">Prestasi</h2>
        {achievements.length === 0 ? (
          <EmptyState title="Belum ada prestasi terverifikasi" />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {achievements.map((achievement) => (
              <AchievementCard key={achievement.id} achievement={achievement} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
