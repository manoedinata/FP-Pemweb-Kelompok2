import { Router } from 'express'
import { prisma } from '../_lib/prisma.js'
import { requireAuth } from '../_lib/auth.js'

const router = Router()

// same shape as the items of GET /activities, so ActivityCard can render them as they are
const activityInclude = {
  organization: { select: { id: true, name: true, slug: true, logoUrl: true } },
  _count: { select: { registrations: { where: { status: { in: ['PENDING', 'ACCEPTED'] } } } } },
}

// Brief §6: hidden activities and activities of hidden organizations are not shown publicly
const visible = { isHidden: false, organization: { isHidden: false } }

const parseId = (value) => {
  const id = Number(value)
  return Number.isInteger(id) ? id : null
}

// Saving twice is not an error, so a double click or a second tab ends in the same state
router.post('/activities/:id/bookmark', requireAuth, async (req, res) => {
  // Admin is a moderation account, not a student (Brief §2)
  if (req.user.role === 'ADMIN') return res.status(403).json({ error: 'Akun Admin tidak bisa menyimpan kegiatan' })
  const activityId = parseId(req.params.id)
  const activity = activityId === null ? null : await prisma.activity.findUnique({
    where: { id: activityId },
    select: { isHidden: true, organization: { select: { isHidden: true } } },
  })
  if (!activity || activity.isHidden || activity.organization.isHidden) {
    return res.status(404).json({ error: 'Kegiatan tidak ditemukan' })
  }

  try {
    const bookmark = await prisma.bookmark.upsert({
      where: { activityId_userId: { activityId, userId: req.user.id } },
      update: {},
      create: { activityId, userId: req.user.id },
    })
    res.status(201).json({ bookmark })
  } catch (err) {
    // the activity was deleted between the check above and the insert
    if (err.code === 'P2003') return res.status(404).json({ error: 'Kegiatan tidak ditemukan' })
    throw err
  }
})

// Also fine when it was not saved, and when the activity has been hidden since: a user can always clean up
router.delete('/activities/:id/bookmark', requireAuth, async (req, res) => {
  const activityId = parseId(req.params.id)
  if (activityId === null) return res.status(404).json({ error: 'Kegiatan tidak ditemukan' })
  await prisma.bookmark.deleteMany({ where: { activityId, userId: req.user.id } })
  res.status(204).end()
})

router.get('/me/bookmarks', requireAuth, async (req, res) => {
  const rows = await prisma.bookmark.findMany({
    where: { userId: req.user.id, activity: visible },
    orderBy: { createdAt: 'desc' },
    include: { activity: { include: activityInclude } },
  })
  res.json({
    bookmarks: rows.map(({ activityId, createdAt, activity }) => ({
      activityId,
      createdAt,
      activity: { ...activity, activeRegistrationsCount: activity._count.registrations },
    })),
  })
})

export default router
