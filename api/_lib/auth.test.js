// Run with: npm test -w api (no database needed: Prisma lookups are stubbed)
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import cookieParser from 'cookie-parser'
import jwt from 'jsonwebtoken'

process.env.JWT_SECRET = 'test-secret'
const { prisma } = await import('./prisma.js')
const { requireAuth, requireAdmin, requireOrgMember } = await import('./auth.js')

const users = {
  1: { id: 1, role: 'STUDENT', isActive: true },
  2: { id: 2, role: 'ADMIN', isActive: true },
  3: { id: 3, role: 'STUDENT', isActive: false },
}
// user 1 owns organization 10 and is a plain member of organization 20
const memberships = { '10:1': { role: 'OWNER' }, '20:1': { role: 'MEMBER' } }

// Prisma model delegates are plain writable properties on the client, so swap them for stubs
prisma.user = { findUnique: async ({ where }) => users[where.id] ?? null }
prisma.organizationMember = {
  findUnique: async ({ where }) => {
    const { organizationId, userId } = where.organizationId_userId
    if (organizationId === 99) throw new Error('database down')
    return memberships[`${organizationId}:${userId}`] ?? null
  },
}

const app = express()
app.use(cookieParser())
const ok = (req, res) => res.json({ ok: true })
app.get('/me', requireAuth, ok)
app.get('/admin', requireAdmin, ok)
app.get('/organizations/:id/member', requireOrgMember(), ok)
app.get('/organizations/:id/owner', requireOrgMember('OWNER'), ok)
app.use((err, req, res, next) => res.status(500).json({ error: err.message }))

let server, base
before(() => new Promise((resolve) => {
  server = app.listen(0, () => {
    base = `http://127.0.0.1:${server.address().port}`
    resolve()
  })
}))
after(() => server.close())

async function status(path, userId) {
  const headers = userId ? { cookie: `token=${jwt.sign({ sub: String(userId) }, 'test-secret')}` } : {}
  return (await fetch(base + path, { headers })).status
}

test('requireAuth: no cookie, unknown user or deactivated user is 401', async () => {
  assert.equal(await status('/me'), 401)
  assert.equal(await status('/me', 404), 401)
  assert.equal(await status('/me', 3), 401)
  assert.equal(await status('/me', 1), 200)
})

test('requireAdmin: only ADMIN passes', async () => {
  assert.equal(await status('/admin'), 401)
  assert.equal(await status('/admin', 1), 403)
  assert.equal(await status('/admin', 2), 200)
})

test('requireOrgMember: members pass, OWNER routes need the owner role', async () => {
  assert.equal(await status('/organizations/10/member', 1), 200)
  assert.equal(await status('/organizations/20/member', 1), 200)
  assert.equal(await status('/organizations/20/owner', 1), 403)
  assert.equal(await status('/organizations/10/owner', 1), 200)
  assert.equal(await status('/organizations/10/member', 2), 403)
  assert.equal(await status('/organizations/abc/member', 1), 404)
})

test('async errors reach the error handler instead of hanging the request', async () => {
  assert.equal(await status('/organizations/99/member', 1), 500)
})
