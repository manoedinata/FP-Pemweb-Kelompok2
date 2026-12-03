// Run with: npm test -w api (no database needed: Prisma is stubbed with in-memory data)
import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import cookieParser from 'cookie-parser'
import jwt from 'jsonwebtoken'

process.env.JWT_SECRET = 'test-secret'
const { prisma } = await import('../_lib/prisma.js')
const { default: router } = await import('./registrations.js')

const DAY = 24 * 60 * 60 * 1000
let activities, registrations

beforeEach(() => {
  const open = { registrationEnabled: true, registrationClosed: false, registrationDeadline: null, quota: null, isHidden: false, organization: { isHidden: false } }
  activities = {
    1: { ...open },
    2: { ...open, quota: 1 },
    3: { ...open, registrationDeadline: new Date(Date.now() - DAY) },
    4: { ...open, registrationEnabled: false },
    5: { ...open, registrationClosed: true },
    6: { ...open, organization: { isHidden: true } },
  }
  registrations = []
})

const matches = (r, where) => Object.entries(where).every(([k, v]) => (v?.in ? v.in.includes(r[k]) : r[k] === v))
prisma.user = { findUnique: async ({ where }) => ({ id: where.id, role: where.id === 9 ? 'ADMIN' : 'STUDENT', isActive: true }) }
prisma.activity = { findUnique: async ({ where }) => activities[where.id] ?? null }
prisma.registration = {
  findUnique: async ({ where }) => {
    if (where.id) return registrations.find((r) => r.id === where.id) ?? null
    const { activityId, userId } = where.activityId_userId
    return registrations.find((r) => r.activityId === activityId && r.userId === userId) ?? null
  },
  count: async ({ where }) => registrations.filter((r) => matches(r, where)).length,
  create: async ({ data }) => {
    const r = { id: registrations.length + 1, status: 'PENDING', ...data }
    registrations.push(r)
    return r
  },
  update: async ({ where, data }) => Object.assign(registrations.find((r) => r.id === where.id), data),
  updateMany: async ({ where, data }) => {
    const hit = registrations.filter((r) => matches(r, where))
    hit.forEach((r) => Object.assign(r, data))
    return { count: hit.length }
  },
  findMany: async ({ where }) => registrations.filter((r) => matches(r, where)),
}
prisma.$queryRaw = async (strings, id) => (activities[id] ? [{ id }] : [])
prisma.$transaction = async (fn) => fn(prisma)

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
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', cookie: `token=${jwt.sign({ sub: String(userId) }, 'test-secret')}` },
    body: body && JSON.stringify(body),
  })
  return { status: res.status, body: await res.json() }
}
const register = (activityId, userId = 1) => call('POST', `/activities/${activityId}/registrations`, userId, { note: 'Siap ikut' })

test('register once per activity, again only after cancelling', async () => {
  const first = await register(1)
  assert.equal(first.status, 201)
  assert.equal(first.body.registration.note, 'Siap ikut')
  assert.equal((await register(1)).status, 409)

  assert.equal((await call('DELETE', `/registrations/${first.body.registration.id}`, 1)).status, 200)
  const again = await register(1)
  assert.equal(again.status, 201)
  assert.equal(again.body.registration.id, first.body.registration.id)
  assert.equal(again.body.registration.status, 'PENDING')
})

test('closed registrations are refused: deadline, internal off, closed by organizer', async () => {
  assert.equal((await register(3)).status, 409)
  assert.equal((await register(4)).status, 409)
  assert.equal((await register(5)).status, 409)
})

test('admin accounts cannot register', async () => {
  assert.equal((await register(1, 9)).status, 403)
  assert.equal(registrations.length, 0)
})

test('hidden or missing activities are 404', async () => {
  assert.equal((await register(6)).status, 404)
  assert.equal((await register(999)).status, 404)
  assert.equal((await register('abc')).status, 404)
})

test('quota counts PENDING and ACCEPTED, not cancelled or rejected', async () => {
  assert.equal((await register(2, 1)).status, 201)
  assert.equal((await register(2, 2)).status, 409)
  registrations[0].status = 'REJECTED'
  assert.equal((await register(2, 2)).status, 201)
})

test('cancel only your own PENDING registration', async () => {
  const { body } = await register(1)
  const id = body.registration.id
  assert.equal((await call('DELETE', `/registrations/${id}`, 2)).status, 404)
  registrations[0].status = 'ACCEPTED'
  assert.equal((await call('DELETE', `/registrations/${id}`, 1)).status, 409)
})

test('my registrations filter by status and reject unknown statuses', async () => {
  await register(1)
  await register(2)
  registrations[1].status = 'ACCEPTED'
  assert.equal((await call('GET', '/me/registrations', 1)).body.registrations.length, 2)
  assert.deepEqual((await call('GET', '/me/registrations?status=ACCEPTED', 1)).body.registrations.map((r) => r.activityId), [2])
  assert.equal((await call('GET', '/me/registrations', 2)).body.registrations.length, 0)
  assert.equal((await call('GET', '/me/registrations?status=nope', 1)).status, 400)
})
