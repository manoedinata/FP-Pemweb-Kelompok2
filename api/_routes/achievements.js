import { Router } from 'express'
import { prisma } from '../_lib/prisma.js'
import { requireAuth } from '../_lib/auth.js'

const router = Router()

const LEVELS = ['DEPARTMENT', 'INSTITUTE', 'REGIONAL', 'NATIONAL', 'INTERNATIONAL']
// public pages only ever show VERIFIED achievements of active accounts (Brief §4.4)
const PUBLIC = { status: 'VERIFIED', user: { isActive: true } }
const publicUser = { select: { id: true, name: true, department: true, photoUrl: true } }
// verifier and rejection fields are internal to the moderation flow
const internal = { rejectionReason: true, verifiedById: true }

function isHttpUrl(value) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

// Shared by submit and edit: every field is sent each time, empty optional fields become null
export function parseAchievement(body) {
  const text = (key) => String(body?.[key] ?? '').trim()
  const data = {
    title: text('title'),
    competitionName: text('competitionName'),
    competitionOrganizer: text('competitionOrganizer'),
    level: text('level'),
    rank: text('rank'),
    date: text('date') ? new Date(text('date')) : null,
    description: text('description') || null,
    photoUrl: text('photoUrl') || null,
    certificateUrl: text('certificateUrl'),
  }
  const errors = {}
  const required = (key, label, max) => {
    if (!data[key]) errors[key] = `${label} wajib diisi`
    else if (data[key].length > max) errors[key] = `${label} maksimal ${max} karakter`
  }
  required('title', 'Judul', 150)
  required('competitionName', 'Nama lomba', 150)
  required('competitionOrganizer', 'Penyelenggara lomba', 150)
  required('rank', 'Peringkat', 50)
  if (!LEVELS.includes(data.level)) errors.level = `Pilih salah satu: ${LEVELS.join(', ')}`
  if (!data.date) errors.date = 'Tanggal wajib diisi'
  else if (Number.isNaN(data.date.getTime())) errors.date = 'Tanggal tidak valid'
  else if (data.date > new Date()) errors.date = 'Tanggal tidak boleh di masa depan'
  if (data.description?.length > 2000) errors.description = 'Deskripsi maksimal 2000 karakter'
  if (data.photoUrl && !isHttpUrl(data.photoUrl)) errors.photoUrl = 'URL foto harus diawali http:// atau https://'
  if (!data.certificateUrl) errors.certificateUrl = 'Link sertifikat wajib diisi'
  else if (!isHttpUrl(data.certificateUrl)) errors.certificateUrl = 'Link sertifikat harus diawali http:// atau https://'
  return { data, errors: Object.keys(errors).length ? errors : null }
}

router.post('/achievements', requireAuth, async (req, res) => {
  // Admin is a moderation account, not a student (Brief §2)
  if (req.user.role === 'ADMIN') return res.status(403).json({ error: 'Akun Admin tidak bisa mengajukan prestasi' })
  const { data, errors } = parseAchievement(req.body)
  if (errors) return res.status(400).json({ error: 'Data tidak valid', errors })
  const achievement = await prisma.achievement.create({ data: { ...data, userId: req.user.id } })
  res.status(201).json({ achievement })
})

// editing sends the achievement back to the verification queue
router.put('/achievements/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id)
  const existing = Number.isInteger(id) ? await prisma.achievement.findUnique({ where: { id } }) : null
  if (!existing || existing.userId !== req.user.id) return res.status(404).json({ error: 'Prestasi tidak ditemukan' })
  const { data, errors } = parseAchievement(req.body)
  if (errors) return res.status(400).json({ error: 'Data tidak valid', errors })

  // the status check in the where clause also covers an admin verifying it at the same moment
  const { count } = await prisma.achievement.updateMany({
    where: { id, status: { in: ['PENDING', 'REJECTED'] } },
    data: { ...data, status: 'PENDING', rejectionReason: null, reviewedAt: null, verifiedById: null },
  })
  if (!count) return res.status(409).json({ error: 'Prestasi yang sudah terverifikasi tidak bisa diubah' })
  res.json({ achievement: await prisma.achievement.findUnique({ where: { id } }) })
})

router.get('/me/achievements', requireAuth, async (req, res) => {
  const achievements = await prisma.achievement.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'desc' } })
  res.json({ achievements })
})

// ?level=NATIONAL&year=2026&q=gemastik&page=1&limit=12
router.get('/achievements', async (req, res) => {
  const { level, year, q } = req.query
  const errors = {}
  if (level !== undefined && !LEVELS.includes(level)) errors.level = `Pilih salah satu: ${LEVELS.join(', ')}`
  if (year !== undefined && !/^\d{4}$/.test(year)) errors.year = 'Tahun harus 4 digit'
  if (Object.keys(errors).length) return res.status(400).json({ error: 'Filter tidak valid', errors })

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
  const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 12))
  const keyword = typeof q === 'string' ? q.trim() : ''
  const where = {
    ...PUBLIC,
    ...(level && { level }),
    ...(year && { date: { gte: new Date(Date.UTC(year, 0, 1)), lt: new Date(Date.UTC(Number(year) + 1, 0, 1)) } }),
    ...(keyword && {
      OR: [
        { title: { contains: keyword, mode: 'insensitive' } },
        { competitionName: { contains: keyword, mode: 'insensitive' } },
        { user: { name: { contains: keyword, mode: 'insensitive' } } },
      ],
    }),
  }
  const [total, items] = await Promise.all([
    prisma.achievement.count({ where }),
    prisma.achievement.findMany({
      where,
      include: { user: publicUser },
      omit: internal,
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
  ])
  res.json({ items, pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } })
})

router.get('/achievements/:id', async (req, res) => {
  const id = Number(req.params.id)
  const achievement = Number.isInteger(id)
    ? await prisma.achievement.findFirst({ where: { id, ...PUBLIC }, include: { user: publicUser }, omit: internal })
    : null
  if (!achievement) return res.status(404).json({ error: 'Prestasi tidak ditemukan' })
  res.json({ achievement })
})

export default router
