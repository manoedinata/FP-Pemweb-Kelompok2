// Run with: npm test -w api (no database needed: Prisma is stubbed with in-memory data)
import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import cookieParser from 'cookie-parser'
import jwt from 'jsonwebtoken'

process.env.JWT_SECRET = 'test-secret'
const { prisma } = await import('../_lib/prisma.js')
const { default: router } = await import('./members.js')

// user 1 owns organization 1, user 2 is a member, user 3 is outside, user 9 is the admin
const users = {
  1: { id: 1, email: 'owner@its.ac.id' }, 2: { id: 2, email: 'member@its.ac.id' },
  3: { id: 3, email: 'luar@its.ac.id' }, 4: { id: 4, email: 'nonaktif@its.ac.id', isActive: false },
  9: { id: 9, email: 'admin@its.ac.id', role: 'ADMIN' },
}
let members, invites
beforeEach(() => {
  members = [{ organizationId: 1, userId: 1, role: 'OWNER' }, { organizationId: 1, userId: 2, role: 'MEMBER' }]
  invites = []
})

const matches = (row, where) => Object.entries(where).every(([k, v]) => (v?.in ? v.in.includes(row[k]) : typeof v === 'object' ? true : row[k] === v))
const findMember = ({ organizationId, userId }) => members.find((m) => m.organizationId === organizationId && m.userId === userId) ?? null
prisma.user = {
  findUnique: async ({ where }) => {
    const u = where.id ? users[where.id] : Object.values(users).find((u) => u.email === where.email)
    return u && { role: 'STUDENT', isActive: true, ...u }
  },
}
prisma.organizationMember = {
  findUnique: async ({ where }) => findMember(where.organizationId_userId),
  findMany: async ({ where }) => members.filter((m) => matches(m, where)),
  count: async ({ where }) => members.filter((m) => matches(m, where)).length,
  upsert: async ({ where, create }) => findMember(where.organizationId_userId) ?? (members.push({ role: 'MEMBER', ...create }), create),
  delete: async ({ where }) => {
    members = members.filter((m) => m !== findMember(where.organizationId_userId))
  },
}
prisma.organizationInvite = {
  findUnique: async ({ where }) => invites.find((i) => i.id === where.id) ?? null,
  findFirst: async ({ where }) => invites.find((i) => matches(i, where)) ?? null,
  findMany: async ({ where }) => invites.filter((i) => matches(i, where)),
  create: async ({ data }) => {
    const i = { id: invites.length + 1, status: 'PENDING', ...data }
    invites.push(i)
    return i
  },
  updateMany: async ({ where, data }) => {
    const i = invites.find((i) => matches(i, where))
    if (i) Object.assign(i, data)
    return { count: i ? 1 : 0 }
  },
}
prisma.$queryRaw = async () => []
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
  const headers = { 'content-type': 'application/json' }
  if (userId) headers.cookie = `token=${jwt.sign({ sub: String(userId) }, 'test-secret')}`
  const res = await fetch(base + path, { method, headers, body: body && JSON.stringify(body) })
  return { status: res.status, body: res.status === 204 ? null : await res.json() }
}

test('only the OWNER invites, and only registered active students who are not members yet', async () => {
  assert.equal((await call('POST', '/organizations/1/invites', 2, { email: 'luar@its.ac.id' })).status, 403)
  assert.equal((await call('POST', '/organizations/1/invites', 1, { email: 'belum@its.ac.id' })).status, 404)
  assert.equal((await call('POST', '/organizations/1/invites', 1, { email: 'nonaktif@its.ac.id' })).status, 404)
  assert.equal((await call('POST', '/organizations/1/invites', 1, { email: 'admin@its.ac.id' })).status, 400)
  assert.equal((await call('POST', '/organizations/1/invites', 1, { email: 'member@its.ac.id' })).status, 409)
  const ok = await call('POST', '/organizations/1/invites', 1, { email: ' Luar@ITS.ac.id ' })
  assert.equal(ok.status, 201)
  assert.equal(ok.body.invite.userId, 3)
  assert.equal((await call('POST', '/organizations/1/invites', 1, { email: 'luar@its.ac.id' })).status, 409)
})

test('members list is for members only and includes pending invites', async () => {
  await call('POST', '/organizations/1/invites', 1, { email: 'luar@its.ac.id' })
  const list = await call('GET', '/organizations/1/members', 2)
  assert.equal(list.status, 200)
  assert.equal(list.body.members.length, 2)
  assert.equal(list.body.invites.length, 1)
  assert.equal((await call('GET', '/organizations/1/members', 3)).status, 403)
})

test('accept creates the membership once; decline and foreign invites', async () => {
  await call('POST', '/organizations/1/invites', 1, { email: 'luar@its.ac.id' })
  assert.equal((await call('POST', '/invites/1/accept', 2)).status, 404)
  const accepted = await call('POST', '/invites/1/accept', 3)
  assert.equal(accepted.status, 200)
  assert.equal(accepted.body.invite.status, 'ACCEPTED')
  assert.ok(findMember({ organizationId: 1, userId: 3 }))
  assert.equal((await call('POST', '/invites/1/accept', 3)).status, 409)
  assert.equal((await call('POST', '/invites/1/decline', 3)).status, 409)

  members = members.filter((m) => m.userId !== 3)
  await call('POST', '/organizations/1/invites', 1, { email: 'luar@its.ac.id' })
  assert.equal((await call('POST', '/invites/2/decline', 3)).status, 200)
  assert.equal(findMember({ organizationId: 1, userId: 3 }), null)
})

test('remove: owner removes anyone, member only leaves, last owner stays', async () => {
  members.push({ organizationId: 1, userId: 3, role: 'MEMBER' })
  assert.equal((await call('DELETE', '/organizations/1/members/3', 2)).status, 403)
  assert.equal((await call('DELETE', '/organizations/1/members/2', 2)).status, 204)
  assert.equal((await call('DELETE', '/organizations/1/members/3', 1)).status, 204)
  assert.equal((await call('DELETE', '/organizations/1/members/3', 1)).status, 404)
  const last = await call('DELETE', '/organizations/1/members/1', 1)
  assert.equal(last.status, 409)
  assert.match(last.body.error, /Owner terakhir/)

  members.push({ organizationId: 1, userId: 2, role: 'OWNER' })
  assert.equal((await call('DELETE', '/organizations/1/members/1', 1)).status, 204)
})
