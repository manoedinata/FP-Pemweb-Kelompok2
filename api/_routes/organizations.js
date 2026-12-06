import { Router } from 'express'
import { prisma } from '../_lib/prisma.js'
import { requireAuth, requireOrgMember } from '../_lib/auth.js'

const router = Router()

const activitySummary = {
  select: { id: true, title: true, category: true, posterUrl: true, summary: true, startDate: true, endDate: true },
}

function isHttpUrl(value) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

// Shared by create and edit: every field is sent each time, empty optional fields become null
function parseOrganization(body) {
  const text = (key) => String(body?.[key] ?? '').trim()
  const data = {
    name: text('name'),
    description: text('description') || null,
    logoUrl: text('logoUrl') || null,
    contact: text('contact') || null,
  }
  const errors = {}
  if (!data.name) errors.name = 'Nama wajib diisi'
  else if (data.name.length > 100) errors.name = 'Nama maksimal 100 karakter'
  if (data.description?.length > 2000) errors.description = 'Deskripsi maksimal 2000 karakter'
  if (data.logoUrl && !isHttpUrl(data.logoUrl)) errors.logoUrl = 'URL logo harus diawali http:// atau https://'
  if (data.contact?.length > 200) errors.contact = 'Kontak maksimal 200 karakter'
  return { data, errors: Object.keys(errors).length ? errors : null }
}

// "Himpunan Mahasiswa Teknik Informatika" -> "himpunan-mahasiswa-teknik-informatika"
export function slugify(name) {
  const slug = name.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-+|-+$/g, '')
  return slug || 'penyelenggara'
}

async function freeSlug(name) {
  const base = slugify(name)
  const taken = new Set((await prisma.organization.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } })).map((o) => o.slug))
  let slug = base
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`
  return slug
}

router.post('/organizations', requireAuth, async (req, res) => {
  // Admin is a moderation account, not a student (Brief §2)
  if (req.user.role === 'ADMIN') return res.status(403).json({ error: 'Akun Admin tidak bisa membuat Penyelenggara' })
  const { data, errors } = parseOrganization(req.body)
  if (errors) return res.status(400).json({ error: 'Data tidak valid', errors })

  // two orgs with the same name created at once can pick the same free slug; retry on the unique violation
  for (let attempt = 0; ; attempt++) {
    try {
      const organization = await prisma.organization.create({
        data: { ...data, slug: await freeSlug(data.name), members: { create: { userId: req.user.id, role: 'OWNER' } } },
      })
      return res.status(201).json({ organization })
    } catch (err) {
      if (err.code !== 'P2002' || attempt === 2) throw err
    }
  }
})

// the slug stays the same when the name changes, so shared links keep working
router.put('/organizations/:id', requireOrgMember('OWNER'), async (req, res) => {
  const { data, errors } = parseOrganization(req.body)
  if (errors) return res.status(400).json({ error: 'Data tidak valid', errors })
  const organization = await prisma.organization.update({ where: { id: Number(req.params.id) }, data })
  res.json({ organization })
})

// public list for the organization filter on the category page
router.get('/organizations', async (req, res) => {
  const organizations = await prisma.organization.findMany({
    where: { isHidden: false },
    select: { id: true, name: true, slug: true, logoUrl: true },
    orderBy: { name: 'asc' },
  })
  res.json({ organizations })
})

router.get('/organizations/:slug', async (req, res) => {
  const organization = await prisma.organization.findUnique({
    where: { slug: req.params.slug },
    include: { activities: { where: { isHidden: false }, orderBy: { startDate: 'desc' }, ...activitySummary } },
  })
  if (!organization || organization.isHidden) return res.status(404).json({ error: 'Penyelenggara tidak ditemukan' })
  res.json({ organization })
})

router.get('/me/organizations', requireAuth, async (req, res) => {
  const memberships = await prisma.organizationMember.findMany({
    where: { userId: req.user.id },
    include: { organization: { include: { _count: { select: { activities: true, members: true } } } } },
    orderBy: { joinedAt: 'asc' },
  })
  // isHidden is kept so the dashboard can tell members their organization was taken down
  res.json({ organizations: memberships.map(({ organization, role }) => ({ ...organization, role })) })
})

// dashboard view for members: works for hidden organizations too, and lists hidden activities with their flag
// (by id under /me, because /organizations/:id would clash with the public /organizations/:slug)
router.get('/me/organizations/:id', requireOrgMember(), async (req, res) => {
  const organization = await prisma.organization.findUnique({
    where: { id: Number(req.params.id) },
    include: {
      activities: {
        orderBy: { startDate: 'desc' },
        select: {
          ...activitySummary.select, isHidden: true,
          registrationEnabled: true, registrationClosed: true, registrationDeadline: true, quota: true,
        },
      },
      _count: { select: { members: true } },
    },
  })
  res.json({ organization: { ...organization, role: req.membership.role } })
})

export default router
