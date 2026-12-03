import { Router } from 'express'
import { prisma } from '../_lib/prisma.js'
import { requireAuth } from '../_lib/auth.js'

const router = Router()

const STATUSES = ['PENDING', 'ACCEPTED', 'REJECTED', 'COMPLETED', 'CANCELLED']
// registrations that take a quota seat (Brief §6)
const ACTIVE = ['PENDING', 'ACCEPTED']

const activitySummary = {
  select: {
    id: true, title: true, category: true, posterUrl: true, startDate: true, endDate: true, location: true,
    organization: { select: { id: true, name: true, slug: true } },
  },
}

router.post('/activities/:id/registrations', requireAuth, async (req, res) => {
  // Admin is a moderation account, not a student (Brief §2); the frontend hides the button, this is the backstop
  if (req.user.role === 'ADMIN') return res.status(403).json({ error: 'Akun Admin tidak bisa mendaftar kegiatan' })
  const activityId = Number(req.params.id)
  if (!Number.isInteger(activityId)) return res.status(404).json({ error: 'Kegiatan tidak ditemukan' })
  const note = String(req.body?.note ?? '').trim() || null
  if (note && note.length > 1000) {
    return res.status(400).json({ error: 'Data tidak valid', errors: { note: 'Catatan maksimal 1000 karakter' } })
  }

  const result = await prisma.$transaction(async (tx) => {
    // lock the activity row so two registrations for the last seat cannot both pass the quota check
    const [activity] = await tx.$queryRaw`SELECT id FROM "Activity" WHERE id = ${activityId} FOR UPDATE`
    if (!activity) return [404, { error: 'Kegiatan tidak ditemukan' }]

    const a = await tx.activity.findUnique({ where: { id: activityId }, include: { organization: { select: { isHidden: true } } } })
    if (a.isHidden || a.organization.isHidden) return [404, { error: 'Kegiatan tidak ditemukan' }]
    if (!a.registrationEnabled) return [409, { error: 'Kegiatan ini tidak membuka pendaftaran internal' }]
    if (a.registrationClosed) return [409, { error: 'Pendaftaran sudah ditutup' }]
    if (a.registrationDeadline && a.registrationDeadline < new Date()) return [409, { error: 'Pendaftaran sudah melewati deadline' }]

    const existing = await tx.registration.findUnique({ where: { activityId_userId: { activityId, userId: req.user.id } } })
    if (existing && existing.status !== 'CANCELLED') return [409, { error: 'Kamu sudah terdaftar di kegiatan ini' }]

    if (a.quota !== null) {
      const taken = await tx.registration.count({ where: { activityId, status: { in: ACTIVE } } })
      if (taken >= a.quota) return [409, { error: 'Kuota pendaftaran sudah penuh' }]
    }

    // re-registering after a cancel reuses the row, since (activityId, userId) is unique
    const registration = existing
      ? await tx.registration.update({ where: { id: existing.id }, data: { status: 'PENDING', note, organizerNote: null, createdAt: new Date() } })
      : await tx.registration.create({ data: { activityId, userId: req.user.id, note } })
    return [201, { registration }]
  })

  res.status(result[0]).json(result[1])
})

router.delete('/registrations/:id', requireAuth, async (req, res) => {
  const id = Number(req.params.id)
  const registration = Number.isInteger(id) ? await prisma.registration.findUnique({ where: { id } }) : null
  if (!registration || registration.userId !== req.user.id) return res.status(404).json({ error: 'Pendaftaran tidak ditemukan' })

  // only a PENDING registration can be cancelled; the status check in the where clause also covers a concurrent PATCH
  const { count } = await prisma.registration.updateMany({ where: { id, status: 'PENDING' }, data: { status: 'CANCELLED' } })
  if (!count) return res.status(409).json({ error: 'Pendaftaran hanya bisa dibatalkan saat status masih Menunggu' })
  res.json({ registration: { ...registration, status: 'CANCELLED' } })
})

router.get('/me/registrations', requireAuth, async (req, res) => {
  const { status } = req.query
  if (status !== undefined && !STATUSES.includes(status)) {
    return res.status(400).json({ error: 'Status tidak valid', errors: { status: `Pilih salah satu: ${STATUSES.join(', ')}` } })
  }
  const registrations = await prisma.registration.findMany({
    where: { userId: req.user.id, ...(status && { status }) },
    include: { activity: activitySummary },
    orderBy: { createdAt: 'desc' },
  })
  res.json({ registrations })
})

export default router
