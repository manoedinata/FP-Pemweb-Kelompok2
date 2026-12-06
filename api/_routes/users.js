import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { prisma } from '../_lib/prisma.js'
import { requireAuth } from '../_lib/auth.js'

const router = Router()

// public profile (Brief §4.6): no email, NRP or phone; only VERIFIED achievements and visible organizations
router.get('/users/:id', async (req, res) => {
  const id = Number(req.params.id)
  const user = Number.isInteger(id)
    ? await prisma.user.findFirst({
        where: { id, isActive: true },
        select: {
          id: true,
          name: true,
          photoUrl: true,
          department: true,
          batchYear: true,
          bio: true,
          memberships: {
            where: { organization: { isHidden: false } },
            orderBy: { joinedAt: 'asc' },
            select: { role: true, organization: { select: { id: true, name: true, slug: true, logoUrl: true } } },
          },
          achievements: {
            where: { status: 'VERIFIED' },
            orderBy: { date: 'desc' },
            select: { id: true, title: true, rank: true, level: true, photoUrl: true },
          },
        },
      })
    : null
  if (!user) return res.status(404).json({ error: 'Pengguna tidak ditemukan' })
  res.json({ user })
})

function isHttpUrl(value) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

const OLDEST_BATCH_YEAR = 1960
// digits with an optional leading +, ignoring spaces and hyphens: "0812-3456-7890", "+62 812 3456 7890"
const PHONE_RE = /^\+?\d{8,15}$/

// Every editable field is sent each time; empty optional fields become null.
// Only the fields listed here can change: nrp, email, role and isActive in the body are ignored on purpose.
function parseProfile(body) {
  const text = (key) => String(body?.[key] ?? '').trim()
  const batchYear = text('batchYear')
  const maxBatchYear = new Date().getFullYear() + 1
  const data = {
    name: text('name'),
    department: text('department') || null,
    batchYear: batchYear === '' ? null : Number(batchYear),
    phone: text('phone') || null,
    photoUrl: text('photoUrl') || null,
    bio: text('bio') || null,
  }

  const errors = {}
  if (!data.name) errors.name = 'Nama wajib diisi'
  else if (data.name.length > 100) errors.name = 'Nama maksimal 100 karakter'
  if (data.department?.length > 100) errors.department = 'Departemen maksimal 100 karakter'
  if (batchYear !== '' && !(/^\d{4}$/.test(batchYear) && data.batchYear >= OLDEST_BATCH_YEAR && data.batchYear <= maxBatchYear)) {
    errors.batchYear = `Angkatan harus berupa tahun antara ${OLDEST_BATCH_YEAR} dan ${maxBatchYear}`
  }
  if (data.phone && !PHONE_RE.test(data.phone.replace(/[\s-]/g, ''))) errors.phone = 'Nomor HP tidak valid'
  if (data.photoUrl && !isHttpUrl(data.photoUrl)) errors.photoUrl = 'URL foto harus diawali http:// atau https://'
  else if (data.photoUrl?.length > 500) errors.photoUrl = 'URL foto maksimal 500 karakter'
  if (data.bio?.length > 500) errors.bio = 'Bio maksimal 500 karakter'
  return { data, errors: Object.keys(errors).length ? errors : null }
}

// own profile (Brief §4.6); the response is the same user object as GET /auth/me
router.put('/me', requireAuth, async (req, res) => {
  const { data, errors } = parseProfile(req.body)
  if (errors) return res.status(400).json({ error: 'Data tidak valid', errors })
  const user = await prisma.user.update({ where: { id: req.user.id }, data })
  res.json({ user })
})

router.put('/me/password', requireAuth, async (req, res) => {
  const currentPassword = String(req.body?.currentPassword ?? '')
  const newPassword = String(req.body?.newPassword ?? '')

  const errors = {}
  if (!currentPassword) errors.currentPassword = 'Password lama wajib diisi'
  if (newPassword.length < 8) errors.newPassword = 'Password minimal 8 karakter'
  else if (currentPassword && newPassword === currentPassword) errors.newPassword = 'Password baru harus berbeda dari password lama'
  if (Object.keys(errors).length) return res.status(400).json({ error: 'Data tidak valid', errors })

  // req.user has no passwordHash (omitted globally), so ask for it explicitly like POST /auth/login does
  const { passwordHash } = await prisma.user.findUnique({ where: { id: req.user.id }, omit: { passwordHash: false } })
  if (!(await bcrypt.compare(currentPassword, passwordHash))) {
    return res.status(400).json({ error: 'Password lama salah', errors: { currentPassword: 'Password lama salah' } })
  }
  await prisma.user.update({ where: { id: req.user.id }, data: { passwordHash: await bcrypt.hash(newPassword, 10) } })
  res.status(204).end()
})

export default router
