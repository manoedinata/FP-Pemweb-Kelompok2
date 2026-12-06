import { useLocation } from 'react-router'

// Only same-site paths are allowed as a post-login target, so /login?next= cannot be used as an open redirect
export function safeNext(raw) {
  if (typeof raw !== 'string') return '/'
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return '/'
  if ([...raw].some((ch) => ch.charCodeAt(0) < 32)) return '/' // tabs/newlines get stripped by browsers: "/\t/evil.com" would become "//evil.com"
  if (/^\/(login|register)(?:[/?#]|$)/.test(raw)) return '/'
  return raw
}

// withNext('/register', '/kegiatan/3') -> '/register?next=%2Fkegiatan%2F3' (keeps the target when switching Login <-> Daftar)
export function withNext(path, next) {
  return next === '/' ? path : `${path}?next=${encodeURIComponent(next)}`
}

// Login/Daftar link that brings the visitor back to the current page; on /login or /register it keeps their ?next=
export function useAuthLink(path) {
  const { pathname, search } = useLocation()
  const onAuthPage = /^\/(login|register)\/?$/.test(pathname)
  return withNext(path, safeNext(onAuthPage ? new URLSearchParams(search).get('next') : pathname + search))
}
