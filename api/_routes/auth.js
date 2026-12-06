import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { prisma } from '../_lib/prisma.js'
import { setAuthCookie, clearAuthCookie, requireAuth } from '../_lib/auth.js'

const router = Router()

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

router.post('/register', async (req, res) => {
  const name = String(req.body?.name ?? '').trim()
  const nrp = String(req.body?.nrp ?? '').trim()
  const email = String(req.body?.email ?? '').trim().toLowerCase()
  const password = String(req.body?.password ?? '')

  const errors = {}
  if (!name) errors.name = 'Nama wajib diisi'
  if (!nrp) errors.nrp = 'NRP wajib diisi'
  if (!EMAIL_RE.test(email)) errors.email = 'Email tidak valid'
  if (password.length < 8) errors.password = 'Password minimal 8 karakter'
  if (Object.keys(errors).length) return res.status(400).json({ error: 'Data tidak valid', errors })

  try {
    const user = await prisma.user.create({
      data: { name, nrp, email, passwordHash: await bcrypt.hash(password, 10) },
    })
    setAuthCookie(res, user.id)
    res.status(201).json({ user })
  } catch (err) {
    if (err.code === 'P2002') {
      // with driver adapters, Prisma reports the violated index name (e.g. "User_nrp_key") here
      const field = String(err.meta?.target ?? err.meta?.driverAdapterError?.cause?.constraint?.index ?? '')
      const errors = field.includes('nrp') ? { nrp: 'NRP sudah terdaftar' } : { email: 'Email sudah terdaftar' }
      return res.status(409).json({ error: Object.values(errors)[0], errors })
    }
    throw err
  }
})

router.post('/login', async (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase()
  const password = String(req.body?.password ?? '')

  const user = await prisma.user.findUnique({ where: { email }, omit: { passwordHash: false } })
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: 'Email atau password salah' })
  }
  if (!user.isActive) return res.status(403).json({ error: 'Akun dinonaktifkan' })

  const { passwordHash, ...safeUser } = user
  setAuthCookie(res, user.id)
  res.json({ user: safeUser })
})

router.post('/logout', (req, res) => {
  clearAuthCookie(res)
  res.status(204).end()
})

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user })
})

router.get('/users/:id', async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params.id },
      select: {
        id: true,
        name: true,
        avatarUrl: true,
        department: true, // sesuaikan jika nama kolom di schema.prisma berbeda
        batch: true,      // sesuaikan jika nama kolom di schema.prisma berbeda
        bio: true,
        memberships: {
          where: {
            organization: { isHidden: false },
          },
          select: {
            role: true,
            organization: {
              select: {
                id: true,
                name: true,
                slug: true,
                logoUrl: true,
              },
            },
          },
        },
        achievements: {
          where: { status: 'VERIFIED' },
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            title: true,
            category: true,
            level: true,
            year: true,
            description: true,
          },
        },
      },
    })

    if (!user) {
      return res.status(404).json({ error: 'Pengguna tidak ditemukan' })
    }

    res.json({ user })
  } catch (err) {
    next(err)
  }
})

export default router
