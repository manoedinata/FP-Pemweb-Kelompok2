import { Router } from 'express'
import { prisma } from '../_lib/prisma.js'
import { requireAdmin } from '../_lib/auth.js'

const router = Router()

const PAGE_SIZE = 20

// what an admin may see of an account: no password hash, no phone, no bio
const userSelect = {
  id: true,
  name: true,
  nrp: true,
  email: true,
  role: true,
  isActive: true,
  department: true,
  batchYear: true,
  createdAt: true,
}

// GET /api/admin/users?q=&status=active|inactive&page= (Brief §4.5, Pengguna)
router.get('/admin/users', requireAdmin, async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : ''
  const status = typeof req.query.status === 'string' ? req.query.status : ''
  if (status && !['active', 'inactive'].includes(status)) {
    return res.status(400).json({ error: 'Status tidak valid', errors: { status: 'Status harus active atau inactive' } })
  }

  const where = {}
  if (status) where.isActive = status === 'active'
  if (q) {
    where.OR = [
      { name: { contains: q, mode: 'insensitive' } },
      { email: { contains: q, mode: 'insensitive' } },
      { nrp: { contains: q, mode: 'insensitive' } },
    ]
  }

  const total = await prisma.user.count({ where })
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const page = Math.min(Math.max(1, Math.floor(Number(req.query.page)) || 1), totalPages)
  const items = await prisma.user.findMany({
    where,
    select: userSelect,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
  })

  res.json({ items, pagination: { page, limit: PAGE_SIZE, total, totalPages } })
})

// PATCH /api/admin/users/:id { isActive } — deactivate or reactivate an account.
// requireAuth reads the user from the database on every request, so a deactivated account loses access at once
// and login answers 403 until it is reactivated.
router.patch('/admin/users/:id', requireAdmin, async (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) return res.status(404).json({ error: 'Pengguna tidak ditemukan' })

  if (typeof req.body?.isActive !== 'boolean') {
    return res.status(400).json({ error: 'Data tidak valid', errors: { isActive: 'isActive harus bernilai true atau false' } })
  }

  const target = await prisma.user.findUnique({ where: { id }, select: { id: true, role: true } })
  if (!target) return res.status(404).json({ error: 'Pengguna tidak ditemukan' })
  // Admin accounts are seeded and cannot be registered again, so locking one out (yourself included) has no way back
  if (target.role === 'ADMIN') return res.status(403).json({ error: 'Akun Admin tidak bisa diubah' })

  const user = await prisma.user.update({ where: { id }, data: { isActive: req.body.isActive }, select: userSelect })
  res.json({ user })
})

export default router
