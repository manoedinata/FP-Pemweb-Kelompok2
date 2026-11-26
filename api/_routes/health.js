import { Router } from 'express'
import { prisma } from '../_lib/prisma.js'

const router = Router()

router.get('/', (req, res) => {
  res.json({ ok: true })
})

// Checks that the database connection works
router.get('/db', async (req, res) => {
  await prisma.$queryRaw`SELECT 1`
  res.json({ ok: true })
})

export default router
