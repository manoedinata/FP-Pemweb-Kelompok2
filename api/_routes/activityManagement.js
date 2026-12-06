import { Router } from 'express'
import { prisma } from '../_lib/prisma.js'
import { requireAuth, requireOrgMember } from '../_lib/auth.js'
import { activityDetailInclude, toActivityDetail } from './activities.js'

const router = Router()

const CATEGORIES = ['EVENT', 'SCHOLARSHIP', 'SEMINAR', 'COMPETITION']
// registrations that take a quota seat (Brief §6)
const ACTIVE = ['PENDING', 'ACCEPTED']

function isHttpUrl(value) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

// Shared by create and edit: every field is sent each time, empty optional fields become null.
// Dates are ISO strings; isHidden is not editable here (only Admin moderation sets it).
export function parseActivity(body) {
  const text = (key) => String(body?.[key] ?? '').trim()
  const date = (key) => {
    const value = text(key)
    if (!value) return null
    const d = new Date(value)
    return Number.isNaN(d.getTime()) ? 'invalid' : d
  }
  const errors = {}
  const data = {
    title: text('title'),
    category: text('category'),
    posterUrl: text('posterUrl') || null,
    summary: text('summary'),
    description: text('description'),
    requirements: text('requirements') || null,
    startDate: date('startDate'),
    endDate: date('endDate'),
    location: text('location') || null,
    registrationEnabled: body?.registrationEnabled === true,
    registrationClosed: body?.registrationClosed === true,
    registrationDeadline: date('registrationDeadline'),
    quota: null,
    externalUrl: text('externalUrl') || null,
    contactPerson: text('contactPerson') || null,
  }

  if (!data.title) errors.title = 'Judul wajib diisi'
  else if (data.title.length > 150) errors.title = 'Judul maksimal 150 karakter'
  if (!CATEGORIES.includes(data.category)) errors.category = `Pilih salah satu: ${CATEGORIES.join(', ')}`
  if (data.posterUrl && !isHttpUrl(data.posterUrl)) errors.posterUrl = 'URL poster harus diawali http:// atau https://'
  if (!data.summary) errors.summary = 'Ringkasan wajib diisi'
  else if (data.summary.length > 300) errors.summary = 'Ringkasan maksimal 300 karakter'
  if (!data.description) errors.description = 'Deskripsi wajib diisi'
  else if (data.description.length > 10000) errors.description = 'Deskripsi maksimal 10000 karakter'
  if (data.requirements?.length > 5000) errors.requirements = 'Persyaratan maksimal 5000 karakter'
  if (data.location?.length > 300) errors.location = 'Lokasi maksimal 300 karakter'
  if (data.externalUrl && !isHttpUrl(data.externalUrl)) errors.externalUrl = 'Tautan eksternal harus diawali http:// atau https://'
  if (data.contactPerson?.length > 200) errors.contactPerson = 'Narahubung maksimal 200 karakter'

  if (!data.startDate) errors.startDate = 'Tanggal mulai wajib diisi'
  else if (data.startDate === 'invalid') errors.startDate = 'Tanggal mulai tidak valid'
  if (data.endDate === 'invalid') errors.endDate = 'Tanggal selesai tidak valid'
  if (data.registrationDeadline === 'invalid') errors.registrationDeadline = 'Deadline tidak valid'
  const validStart = data.startDate instanceof Date
  if (validStart && data.endDate instanceof Date && data.endDate < data.startDate) {
    errors.endDate = 'Tanggal selesai tidak boleh sebelum tanggal mulai'
  }
  if (validStart && data.registrationDeadline instanceof Date && data.registrationDeadline > data.startDate) {
    errors.registrationDeadline = 'Deadline pendaftaran tidak boleh setelah tanggal mulai'
  }

  const quota = body?.quota
  if (quota !== undefined && quota !== null && quota !== '') {
    const n = Number(quota)
    if (!Number.isInteger(n) || n < 1) errors.quota = 'Kuota harus bilangan bulat minimal 1, atau kosong untuk tanpa batas'
    else data.quota = n
  }

  return { data, errors: Object.keys(errors).length ? errors : null }
}

// Loads the activity from req.params.id and checks the user is a member of its organization
const requireActivityMember = [
  requireAuth,
  async (req, res, next) => {
    const id = Number(req.params.id)
    const activity = Number.isInteger(id) ? await prisma.activity.findUnique({ where: { id } }) : null
    if (!activity) return res.status(404).json({ error: 'Kegiatan tidak ditemukan' })
    const membership = await prisma.organizationMember.findUnique({
      where: { organizationId_userId: { organizationId: activity.organizationId, userId: req.user.id } },
    })
    if (!membership) return res.status(403).json({ error: 'Kamu tidak punya akses ke kegiatan ini' })
    req.activity = activity
    next()
  },
]

router.post('/organizations/:id/activities', requireOrgMember(), async (req, res) => {
  const { data, errors } = parseActivity(req.body)
  if (errors) return res.status(400).json({ error: 'Data tidak valid', errors })
  const activity = await prisma.activity.create({
    data: { ...data, organizationId: Number(req.params.id), createdById: req.user.id },
    include: activityDetailInclude,
  })
  res.status(201).json({ activity: toActivityDetail(activity) })
})

router.put('/activities/:id', requireActivityMember, async (req, res) => {
  const { data, errors } = parseActivity(req.body)
  if (errors) return res.status(400).json({ error: 'Data tidak valid', errors })
  if (data.quota !== null) {
    const taken = await prisma.registration.count({ where: { activityId: req.activity.id, status: { in: ACTIVE } } })
    if (data.quota < taken) {
      return res.status(400).json({ error: 'Data tidak valid', errors: { quota: `Kuota tidak boleh kurang dari ${taken} pendaftar aktif` } })
    }
  }
  const activity = await prisma.activity.update({ where: { id: req.activity.id }, data, include: activityDetailInclude })
  res.json({ activity: toActivityDetail(activity) })
})

const HAS_REGISTRANTS = 'Kegiatan yang sudah punya pendaftar tidak bisa dihapus. Tutup pendaftarannya saja.'

router.delete('/activities/:id', requireActivityMember, async (req, res) => {
  // any registration counts, cancelled ones too: the FK is onDelete: Restrict
  if (await prisma.registration.count({ where: { activityId: req.activity.id } })) {
    return res.status(409).json({ error: HAS_REGISTRANTS })
  }
  try {
    await prisma.activity.delete({ where: { id: req.activity.id } })
  } catch (err) {
    // a registration slipped in after the count: the FK refuses the delete
    if (err.code === 'P2003') return res.status(409).json({ error: HAS_REGISTRANTS })
    throw err
  }
  res.status(204).end()
})

export default router
