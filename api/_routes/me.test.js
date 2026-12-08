// Run with: npm test -w api (no database needed: Prisma is stubbed with in-memory data)
import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import cookieParser from 'cookie-parser'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'

process.env.JWT_SECRET = 'test-secret'
const { prisma } = await import('../_lib/prisma.js')
const { default: router } = await import('./users.js')

const OLD_PASSWORD = 'password-lama'
const oldHash = await bcrypt.hash(OLD_PASSWORD, 4)
let stored, updates

beforeEach(() => {
  stored = { id: 1, name: 'Andi', nrp: '5027251001', email: 'andi@student.its.ac.id', role: 'STUDENT', isActive: true, passwordHash: oldHash }
  updates = []
})

// same contract as the real client: passwordHash is omitted unless the query opts in
const without = (user) => { const { passwordHash, ...rest } = user; return rest }
prisma.user = {
  findUnique: async ({ where, omit }) => (where.id === 1 ? (omit?.passwordHash === false ? stored : without(stored)) : null),
  update: async ({ where, data }) => {
    updates.push({ where, data })
    Object.assign(stored, data)
    return without(stored)
  },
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

async function put(path, body, { login = true } = {}) {
  const res = await fetch(base + path, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...(login && { Cookie: `token=${jwt.sign({ sub: '1' }, 'test-secret')}` }) },
    body: JSON.stringify(body),
  })
  return { status: res.status, body: res.status === 204 ? null : await res.json() }
}

const VALID = { name: 'Andi Pratama', department: 'Teknik Informatika', batchYear: 2025, phone: '0812-3456-7890', photoUrl: 'https://example.com/andi.png', bio: 'Mahasiswa' }

test('both endpoints need a login', async () => {
  assert.equal((await put('/me', VALID, { login: false })).status, 401)
  assert.equal((await put('/me/password', { currentPassword: OLD_PASSWORD, newPassword: 'password-baru' }, { login: false })).status, 401)
  assert.equal(updates.length, 0)
})

test('PUT /me saves the editable fields for the logged in user only', async () => {
  const res = await put('/me', VALID)
  assert.equal(res.status, 200)
  assert.deepEqual(updates, [{ where: { id: 1 }, data: { ...VALID } }])
  assert.equal(res.body.user.name, 'Andi Pratama')
  assert.equal(res.body.user.passwordHash, undefined)
})

test('PUT /me trims text, turns empty optional fields into null and accepts a numeric string year', async () => {
  const res = await put('/me', { name: '  Andi  ', department: '  ', batchYear: '2024', phone: '', photoUrl: '', bio: '' })
  assert.equal(res.status, 200)
  assert.deepEqual(updates[0].data, { name: 'Andi', department: null, batchYear: 2024, phone: null, photoUrl: null, bio: null })
  await put('/me', { name: 'Andi', batchYear: '' })
  assert.equal(updates[1].data.batchYear, null)
})

test('PUT /me ignores nrp, email, role, isActive and id in the body (no mass assignment)', async () => {
  await put('/me', { ...VALID, nrp: '1', email: 'x@y.z', role: 'ADMIN', isActive: false, id: 9, passwordHash: 'x' })
  assert.deepEqual(Object.keys(updates[0].data).sort(), ['bio', 'batchYear', 'department', 'name', 'phone', 'photoUrl'].sort())
  assert.equal(stored.role, 'STUDENT')
  assert.equal(stored.nrp, '5027251001')
})

test('PUT /me rejects invalid data with field errors and saves nothing', async () => {
  const cases = [
    [{ name: '' }, 'name'],
    [{ name: 'x'.repeat(101) }, 'name'],
    [{ department: 'x'.repeat(101) }, 'department'],
    [{ batchYear: 'abc' }, 'batchYear'],
    [{ batchYear: 1959 }, 'batchYear'],
    [{ batchYear: new Date().getFullYear() + 2 }, 'batchYear'],
    [{ batchYear: 20.5 }, 'batchYear'],
    [{ phone: 'abc' }, 'phone'],
    [{ phone: '123' }, 'phone'],
    [{ phone: '0'.repeat(16) }, 'phone'],
    [{ photoUrl: 'ftp://example.com/a.png' }, 'photoUrl'],
    [{ photoUrl: 'javascript:alert(1)' }, 'photoUrl'],
    [{ photoUrl: 'not a url' }, 'photoUrl'],
    [{ photoUrl: 'https://example.com/' + 'a'.repeat(500) }, 'photoUrl'],
    [{ bio: 'x'.repeat(501) }, 'bio'],
  ]
  for (const [patch, field] of cases) {
    const res = await put('/me', { ...VALID, ...patch })
    assert.equal(res.status, 400, JSON.stringify(patch).slice(0, 60))
    assert.deepEqual(Object.keys(res.body.errors), [field])
  }
  assert.equal(updates.length, 0)
})

test('PUT /me accepts the boundary years and common phone formats', async () => {
  for (const batchYear of [1960, new Date().getFullYear() + 1]) assert.equal((await put('/me', { ...VALID, batchYear })).status, 200)
  for (const phone of ['081234567890', '+62 812 3456 7890', '0812 3456 7890']) assert.equal((await put('/me', { ...VALID, phone })).status, 200, phone)
})

test('PUT /me/password changes the hash when the current password is right', async () => {
  const res = await put('/me/password', { currentPassword: OLD_PASSWORD, newPassword: 'password-baru' })
  assert.equal(res.status, 204)
  assert.equal(updates.length, 1)
  assert.deepEqual(Object.keys(updates[0].data), ['passwordHash'])
  assert.notEqual(updates[0].data.passwordHash, 'password-baru')               // never plaintext
  assert.equal(await bcrypt.compare('password-baru', stored.passwordHash), true)
  assert.equal(await bcrypt.compare(OLD_PASSWORD, stored.passwordHash), false)
})

test('PUT /me/password refuses a wrong current password', async () => {
  const res = await put('/me/password', { currentPassword: 'salah-banget', newPassword: 'password-baru' })
  assert.equal(res.status, 400)
  assert.deepEqual(res.body.errors, { currentPassword: 'Password lama salah' })
  assert.equal(res.body.error, 'Password lama salah')
  assert.equal(updates.length, 0)
})

test('PUT /me/password validates input before touching the database', async () => {
  const cases = [
    [{ newPassword: 'password-baru' }, 'currentPassword'],
    [{ currentPassword: OLD_PASSWORD, newPassword: 'pendek' }, 'newPassword'],
    [{ currentPassword: OLD_PASSWORD }, 'newPassword'],
    [{ currentPassword: OLD_PASSWORD, newPassword: OLD_PASSWORD }, 'newPassword'],
  ]
  for (const [body, field] of cases) {
    const res = await put('/me/password', body)
    assert.equal(res.status, 400)
    assert.ok(field in res.body.errors, JSON.stringify(body))
  }
  assert.equal(updates.length, 0)
})

test('PUT /me/password: a new password of exactly 8 characters is fine', async () => {
  assert.equal((await put('/me/password', { currentPassword: OLD_PASSWORD, newPassword: '12345678' })).status, 204)
})
