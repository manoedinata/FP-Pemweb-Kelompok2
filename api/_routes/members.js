import { Router } from 'express'
import { prisma } from '../_lib/prisma.js'
import { requireAuth, requireOrgMember } from '../_lib/auth.js'

const router = Router()

const userSummary = { select: { id: true, name: true, nrp: true, email: true, photoUrl: true } }

router.get('/organizations/:id/members', requireOrgMember(), async (req, res) => {
  const organizationId = Number(req.params.id)
  const [members, invites] = await Promise.all([
    prisma.organizationMember.findMany({ where: { organizationId }, include: { user: userSummary }, orderBy: { joinedAt: 'asc' } }),
    prisma.organizationInvite.findMany({
      where: { organizationId, status: 'PENDING' },
      include: { user: userSummary, invitedBy: { select: { id: true, name: true } } },
      orderBy: { createdAt: 'asc' },
    }),
  ])
  res.json({ members, invites })
})

router.post('/organizations/:id/invites', requireOrgMember('OWNER'), async (req, res) => {
  const organizationId = Number(req.params.id)
  const email = String(req.body?.email ?? '').trim().toLowerCase()
  if (!email) return res.status(400).json({ error: 'Data tidak valid', errors: { email: 'Email wajib diisi' } })

  const user = await prisma.user.findUnique({ where: { email } })
  const fail = (status, message) => res.status(status).json({ error: message, errors: { email: message } })
  // inactive accounts look unregistered, so a deactivated user cannot be pulled back in
  if (!user || !user.isActive) return fail(404, 'Email belum terdaftar. Minta temanmu membuat akun dulu.')
  if (user.role === 'ADMIN') return fail(400, 'Akun Admin tidak bisa menjadi anggota Penyelenggara')

  const member = await prisma.organizationMember.findUnique({ where: { organizationId_userId: { organizationId, userId: user.id } } })
  if (member) return fail(409, 'Pengguna ini sudah menjadi anggota')
  const pending = await prisma.organizationInvite.findFirst({ where: { organizationId, userId: user.id, status: 'PENDING' } })
  if (pending) return fail(409, 'Pengguna ini sudah punya undangan yang belum dijawab')

  const invite = await prisma.organizationInvite.create({
    data: { organizationId, userId: user.id, invitedById: req.user.id },
    include: { user: userSummary, invitedBy: { select: { id: true, name: true } } },
  })
  res.status(201).json({ invite })
})

router.get('/me/invites', requireAuth, async (req, res) => {
  const invites = await prisma.organizationInvite.findMany({
    where: { userId: req.user.id, status: 'PENDING', organization: { isHidden: false } },
    include: {
      organization: { select: { id: true, name: true, slug: true, logoUrl: true } },
      invitedBy: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
  })
  res.json({ invites })
})

// Answers a PENDING invite of the logged-in user; accepting also creates the membership
async function respond(req, res, status) {
  const id = Number(req.params.id)
  const invite = Number.isInteger(id) ? await prisma.organizationInvite.findUnique({ where: { id } }) : null
  if (!invite || invite.userId !== req.user.id) return res.status(404).json({ error: 'Undangan tidak ditemukan' })

  const respondedAt = new Date()
  const answered = await prisma.$transaction(async (tx) => {
    // the status check in the where clause stops a double click from answering twice
    const { count } = await tx.organizationInvite.updateMany({ where: { id, status: 'PENDING' }, data: { status, respondedAt } })
    if (count && status === 'ACCEPTED') {
      await tx.organizationMember.upsert({
        where: { organizationId_userId: { organizationId: invite.organizationId, userId: req.user.id } },
        create: { organizationId: invite.organizationId, userId: req.user.id },
        update: {},
      })
    }
    return count
  })
  if (!answered) return res.status(409).json({ error: 'Undangan ini sudah dijawab' })
  res.json({ invite: { ...invite, status, respondedAt } })
}

router.post('/invites/:id/accept', requireAuth, (req, res) => respond(req, res, 'ACCEPTED'))
router.post('/invites/:id/decline', requireAuth, (req, res) => respond(req, res, 'DECLINED'))

// OWNER removes anyone, a member removes only themselves (leaving)
router.delete('/organizations/:id/members/:userId', requireOrgMember(), async (req, res) => {
  const organizationId = Number(req.params.id)
  const userId = Number(req.params.userId)
  if (req.membership.role !== 'OWNER' && userId !== req.user.id) {
    return res.status(403).json({ error: 'Hanya owner yang bisa mengeluarkan anggota' })
  }

  const result = await prisma.$transaction(async (tx) => {
    // lock the organization row so two owners leaving at once cannot both pass the last-owner check
    await tx.$queryRaw`SELECT id FROM "Organization" WHERE id = ${organizationId} FOR UPDATE`
    const target = Number.isInteger(userId)
      ? await tx.organizationMember.findUnique({ where: { organizationId_userId: { organizationId, userId } } })
      : null
    if (!target) return [404, { error: 'Anggota tidak ditemukan' }]
    if (target.role === 'OWNER' && (await tx.organizationMember.count({ where: { organizationId, role: 'OWNER' } })) === 1) {
      return [409, { error: 'Owner terakhir tidak bisa keluar atau dikeluarkan' }]
    }
    await tx.organizationMember.delete({ where: { organizationId_userId: { organizationId, userId } } })
    return [204]
  })

  if (result[0] === 204) return res.status(204).end()
  res.status(result[0]).json(result[1])
})

export default router
