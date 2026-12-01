import jwt from 'jsonwebtoken'
import { prisma } from './prisma.js'

const COOKIE = 'token'
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

function secret() {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not set')
  return process.env.JWT_SECRET
}

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  path: '/',
}

export function setAuthCookie(res, userId) {
  const token = jwt.sign({ sub: String(userId) }, secret(), { expiresIn: MAX_AGE_MS / 1000 })
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: MAX_AGE_MS })
}

export function clearAuthCookie(res) {
  res.clearCookie(COOKIE, cookieOptions)
}

// Loads the user fresh from the DB on every request, so deactivated accounts lose access immediately
export async function requireAuth(req, res, next) {
  let userId
  try {
    userId = Number(jwt.verify(req.cookies?.[COOKIE], secret()).sub)
  } catch {
    return res.status(401).json({ error: 'Silakan login terlebih dahulu' })
  }
  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (!user || !user.isActive) {
    clearAuthCookie(res)
    return res.status(401).json({ error: 'Silakan login terlebih dahulu' })
  }
  req.user = user
  // return so async callbacks from requireAdmin/requireOrgMember propagate errors to their .catch
  return next()
}

export function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (req.user.role !== 'ADMIN') return res.status(403).json({ error: 'Khusus admin' })
    next()
  }).catch(next)
}

// Organization id comes from req.params.id (routes like /api/organizations/:id/...).
// role = 'OWNER' restricts to owners; omitted = any member. Sets req.membership.
export function requireOrgMember(role) {
  return (req, res, next) => {
    requireAuth(req, res, async () => {
      const organizationId = Number(req.params.id)
      if (!Number.isInteger(organizationId)) return res.status(404).json({ error: 'Penyelenggara tidak ditemukan' })
      const membership = await prisma.organizationMember.findUnique({
        where: { organizationId_userId: { organizationId, userId: req.user.id } },
      })
      if (!membership || (role && membership.role !== role)) {
        return res.status(403).json({ error: 'Kamu tidak punya akses ke Penyelenggara ini' })
      }
      req.membership = membership
      next()
    }).catch(next)
  }
}
