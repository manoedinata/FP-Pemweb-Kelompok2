// Run with: npm test -w api (no database needed: Prisma is stubbed with in-memory data)
import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import cookieParser from 'cookie-parser'
import jwt from 'jsonwebtoken'

process.env.JWT_SECRET = 'test-secret'
const { prisma } = await import('../_lib/prisma.js')
const { default: router } = await import('./activityManagement.js')

let activities, registrations
// user 1 is a member of organization 1, user 2 of nothing
const members = [{ organizationId: 1, userId: 1, role: 'MEMBER' }]

beforeEach(() => {
  activities = []
  registrations = []
})

const withDetail = (a) => a && { ...a, organization: { id: a.organizationId }, _count: { registrations: 0 } }
prisma.user = { findUnique: async ({ where }) => ({ id: where.id, role: 'STUDENT', isActive: true }) }
prisma.organizationMember = {
  findUnique: async ({ where }) => {
    const { organizationId, userId } = where.organizationId_userId
    return members.find((m) => m.organizationId === organizationId && m.userId === userId) ?? null
  },
}
prisma.activity = {
  findUnique: async ({ where }) => activities.find((a) => a.id === where.id) ?? null,
  create: async ({ data }) => {
    const a = { id: activities.length + 1, isHidden: false, ...data }
    activities.push(a)
    return withDetail(a)
  },
  update: async ({ where, data }) => withDetail(Object.assign(activities.find((a) => a.id === where.id), data)),
  delete: async ({ where }) => {
    activities = activities.filter((a) => a.id !== where.id)
  },
}
prisma.registration = {
  count: async ({ where }) => registrations.filter((r) => r.activityId === where.activityId && (!where.status || where.status.in.includes(r.status))).length,
}

const app = express()
app.use(express.json())
app.use(cookieParser())
app.use(router)

let server, base
before(() => new Promise((resolve) => {
  server = app.listen(0, () => {
    base = `http://127.0.0.1:${server.address().port}`
    resolve()
  })
}))
after(() => server.close())

async function call(method, path, userId, body) {
  const headers = { 'content-type': 'application/json' }
  if (userId) headers.cookie = `token=${jwt.sign({ sub: String(userId) }, 'test-secret')}`
  const res = await fetch(base + path, { method, headers, body: body && JSON.stringify(body) })
  return { status: res.status, body: res.status === 204 ? null : await res.json() }
}

const valid = {
  title: 'Seminar AI', category: 'SEMINAR', summary: 'Ringkas', description: 'Lengkap',
  startDate: '2027-01-10T09:00:00.000Z', endDate: '2027-01-10T12:00:00.000Z',
  registrationEnabled: true, registrationDeadline: '2027-01-05T23:59:00.000Z', quota: 50,
}

test('member creates an activity in the GET /activities/:id shape', async () => {
  const res = await call('POST', '/organizations/1/activities', 1, valid)
  assert.equal(res.status, 201)
  assert.equal(res.body.activity.organizationId, 1)
  assert.equal(res.body.activity.createdById, 1)
  assert.equal(res.body.activity.activeRegistrationsCount, 0)
  assert.equal(res.body.activity.posterUrl, null)
})

test('non-members 403, guests 401', async () => {
  assert.equal((await call('POST', '/organizations/1/activities', 2, valid)).status, 403)
  assert.equal((await call('POST', '/organizations/1/activities', null, valid)).status, 401)
  await call('POST', '/organizations/1/activities', 1, valid)
  assert.equal((await call('PUT', '/activities/1', 2, valid)).status, 403)
  assert.equal((await call('DELETE', '/activities/1', 2)).status, 403)
  assert.equal((await call('PUT', '/activities/99', 1, valid)).status, 404)
})

test('validates URLs, dates and quota', async () => {
  const bad = await call('POST', '/organizations/1/activities', 1, {
    ...valid, category: 'X', externalUrl: 'javascript:alert(1)', posterUrl: 'ftp://x',
    endDate: '2027-01-09T00:00:00.000Z', registrationDeadline: '2027-01-11T00:00:00.000Z', quota: 0,
  })
  assert.equal(bad.status, 400)
  assert.deepEqual(Object.keys(bad.body.errors).sort(), ['category', 'endDate', 'externalUrl', 'posterUrl', 'quota', 'registrationDeadline'])
  const missing = await call('POST', '/organizations/1/activities', 1, { ...valid, startDate: 'kemarin', title: '' })
  assert.deepEqual(Object.keys(missing.body.errors).sort(), ['startDate', 'title'])
  assert.equal(activities.length, 0)
})

test('edit cannot lower quota below active registrations', async () => {
  await call('POST', '/organizations/1/activities', 1, valid)
  registrations.push({ activityId: 1, status: 'ACCEPTED' }, { activityId: 1, status: 'PENDING' }, { activityId: 1, status: 'CANCELLED' })
  assert.equal((await call('PUT', '/activities/1', 1, { ...valid, quota: 1 })).status, 400)
  const ok = await call('PUT', '/activities/1', 1, { ...valid, quota: 2, registrationClosed: true })
  assert.equal(ok.status, 200)
  assert.equal(ok.body.activity.registrationClosed, true)
})

test('delete: 409 once anyone registered (even cancelled), 204 otherwise', async () => {
  await call('POST', '/organizations/1/activities', 1, valid)
  await call('POST', '/organizations/1/activities', 1, valid)
  registrations.push({ activityId: 1, status: 'CANCELLED' })
  const blocked = await call('DELETE', '/activities/1', 1)
  assert.equal(blocked.status, 409)
  assert.match(blocked.body.error, /Tutup pendaftarannya/)
  assert.equal((await call('DELETE', '/activities/2', 1)).status, 204)
  assert.deepEqual(activities.map((a) => a.id), [1])
})
