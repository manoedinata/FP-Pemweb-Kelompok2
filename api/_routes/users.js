import { Router } from 'express'
import { prisma } from '../_lib/prisma.js'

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

export default router
