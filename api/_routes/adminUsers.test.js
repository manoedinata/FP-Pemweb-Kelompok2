// Run with: npm test -w api (no database needed: Prisma is stubbed with in-memory data)
import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import cookieParser from 'cookie-parser'
import jwt from 'jsonwebtoken'

process.env.JWT_SECRET = 'test-secret'
const { prisma } = await import('../_lib/prisma.js')
const { default: router } = await import('./adminUsers.js')

const ADMIN_ID = 100
let users, lastFindMany, lastCount

const mk = (id, name, extra = {}) => ({
  id, name, nrp: `50272510${String(id).padStart(2, '0')}`, email: `${name.toLowerCase().replace(/ /g, '.')}@student.its.ac.id`,
  role: 'STUDENT', isActive: true, department: 'Teknik Informatika', batchYear: 2025, createdAt: new Date(2026, 11, 1, 0, 0, id),
  phone: '0812', bio: 'rahasia', passwordHash: 'HASH', ...extra,
})
beforeEach(() => {
  lastFindMany = lastCount = null
  users = [
    mk(ADMIN_ID, 'Admin StudentHub', { role: 'ADMIN', email: 'admin@studenthub.its.ac.id', nrp: '0000000000' }),
    mk(1, 'Andi Pratama'),
    mk(2, 'Budi Santoso'),
    mk(3, 'Citra Dewi', { isActive: false }),
  ]
})

// minimal stand-in for the Prisma filters this route uses
const matches = (u, where = {}) => {
  if (where.isActive !== undefined && u.isActive !== where.isActive) return false
  if (where.OR) {
    const hit = where.OR.some((cond) => {
      const [field, rule] = Object.entries(cond)[0]
      assert.equal(rule.mode, 'insensitive')
      return String(u[field]).toLowerCase().includes(rule.contains.toLowerCase())
    })
    if (!hit) return false
  }
  return true
}
const pick = (u, select) => (select ? Object.fromEntries(Object.keys(select).map((k) => [k, u[k]])) : u)

prisma.user = {
  // requireAuth asks without select; the real client omits passwordHash globally, so the stub does too
  findUnique: async ({ where, select }) => {
    const u = users.find((x) => x.id === where.id)
    if (!u) return null
    const { passwordHash, ...rest } = u
    return select ? pick(rest, select) : rest
  },
  count: async ({ where }) => { lastCount = where; return users.filter((u) => matches(u, where)).length },
  findMany: async (args) => {
    lastFindMany = args
    const rows = users.filter((u) => matches(u, args.where)).sort((a, b) => b.createdAt - a.createdAt || b.id - a.id)
    return rows.slice(args.skip, args.skip + args.take).map((u) => pick(u, args.select))
  },
  update: async ({ where, data, select }) => {
    const u = users.find((x) => x.id === where.id)
    Object.assign(u, data)
    return pick(u, select)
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

async function call(method, path, { as, body } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(as && { Cookie: `token=${jwt.sign({ sub: String(as) }, 'test-secret')}` }) },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  })
  return { status: res.status, body: await res.json().catch(() => null) }
}
const names = (res) => res.body.items.map((u) => u.name)

test('only admins: guests 401, students 403, on both endpoints', async () => {
  assert.equal((await call('GET', '/admin/users')).status, 401)
  assert.equal((await call('GET', '/admin/users', { as: 1 })).status, 403)
  assert.equal((await call('PATCH', '/admin/users/2', { body: { isActive: false } })).status, 401)
  assert.equal((await call('PATCH', '/admin/users/2', { as: 1, body: { isActive: false } })).status, 403)
  assert.equal(users.find((u) => u.id === 2).isActive, true)
})

test('list: everyone, newest first, only the fields an admin needs', async () => {
  const res = await call('GET', '/admin/users', { as: ADMIN_ID })
  assert.equal(res.status, 200)
  assert.deepEqual(names(res), ['Admin StudentHub', 'Citra Dewi', 'Budi Santoso', 'Andi Pratama'])
  assert.deepEqual(Object.keys(res.body.items[0]).sort(), ['batchYear', 'createdAt', 'department', 'email', 'id', 'isActive', 'name', 'nrp', 'role'])
  assert.equal(JSON.stringify(res.body).includes('HASH'), false)
  assert.equal(JSON.stringify(res.body).includes('rahasia'), false)
  assert.deepEqual(res.body.pagination, { page: 1, limit: 20, total: 4, totalPages: 1 })
})

test('search matches name, email or NRP, ignoring case and surrounding spaces', async () => {
  assert.deepEqual(names(await call('GET', '/admin/users?q=%20ANDI%20', { as: ADMIN_ID })), ['Andi Pratama'])           // name
  assert.deepEqual(names(await call('GET', '/admin/users?q=budi.santoso@', { as: ADMIN_ID })), ['Budi Santoso'])         // email
  assert.deepEqual(names(await call('GET', '/admin/users?q=5027251003', { as: ADMIN_ID })), ['Citra Dewi'])              // NRP
  assert.deepEqual(names(await call('GET', '/admin/users?q=tidak-ada', { as: ADMIN_ID })), [])
  assert.equal((await call('GET', '/admin/users?q=%20%20', { as: ADMIN_ID })).body.pagination.total, 4)                    // blank q = no filter
})

test('status filter: active, inactive, anything else is 400', async () => {
  assert.deepEqual(names(await call('GET', '/admin/users?status=inactive', { as: ADMIN_ID })), ['Citra Dewi'])
  assert.equal((await call('GET', '/admin/users?status=active', { as: ADMIN_ID })).body.pagination.total, 3)
  const bad = await call('GET', '/admin/users?status=banned', { as: ADMIN_ID })
  assert.equal(bad.status, 400)
  assert.ok(bad.body.errors.status)
})

test('search and status combine', async () => {
  assert.deepEqual(names(await call('GET', '/admin/users?q=a&status=inactive', { as: ADMIN_ID })), ['Citra Dewi'])
  assert.deepEqual(names(await call('GET', '/admin/users?q=citra&status=active', { as: ADMIN_ID })), [])
})

test('pagination: 20 per page, page clamped, bad page numbers fall back to 1', async () => {
  for (let i = 4; i <= 44; i++) users.push(mk(i, `Mahasiswa ${i}`))          // 45 users in total
  const p1 = await call('GET', '/admin/users', { as: ADMIN_ID })
  assert.equal(p1.body.items.length, 20)
  assert.deepEqual(p1.body.pagination, { page: 1, limit: 20, total: 45, totalPages: 3 })
  const p3 = await call('GET', '/admin/users?page=3', { as: ADMIN_ID })
  assert.equal(p3.body.items.length, 5)
  assert.equal((await call('GET', '/admin/users?page=99', { as: ADMIN_ID })).body.pagination.page, 3)   // clamped
  for (const page of ['0', '-2', 'abc', '1.9']) {
    assert.equal((await call('GET', `/admin/users?page=${page}`, { as: ADMIN_ID })).body.pagination.page, 1, page)
  }
  const all = [...p1.body.items, ...(await call('GET', '/admin/users?page=2', { as: ADMIN_ID })).body.items, ...p3.body.items]
  assert.equal(new Set(all.map((u) => u.id)).size, 45)                        // no user twice or missing across pages
})

test('deactivate and reactivate a student', async () => {
  const off = await call('PATCH', '/admin/users/2', { as: ADMIN_ID, body: { isActive: false } })
  assert.equal(off.status, 200)
  assert.equal(off.body.user.isActive, false)
  assert.equal(off.body.user.name, 'Budi Santoso')
  assert.equal(JSON.stringify(off.body).includes('HASH'), false)
  const on = await call('PATCH', '/admin/users/2', { as: ADMIN_ID, body: { isActive: true } })
  assert.equal(on.body.user.isActive, true)
  assert.equal((await call('PATCH', '/admin/users/2', { as: ADMIN_ID, body: { isActive: true } })).status, 200)   // repeating is fine
})

test('a deactivated account loses access at once, with the token it already holds', async () => {
  assert.equal((await call('GET', '/admin/users', { as: 2 })).status, 403)    // active student: signed in, just not an admin
  await call('PATCH', '/admin/users/2', { as: ADMIN_ID, body: { isActive: false } })
  assert.equal((await call('GET', '/admin/users', { as: 2 })).status, 401)    // same token, now refused as not signed in
  await call('PATCH', '/admin/users/2', { as: ADMIN_ID, body: { isActive: true } })
  assert.equal((await call('GET', '/admin/users', { as: 2 })).status, 403)    // back
})

test('admin accounts cannot be changed, including your own', async () => {
  for (const id of [ADMIN_ID]) {
    const res = await call('PATCH', `/admin/users/${id}`, { as: ADMIN_ID, body: { isActive: false } })
    assert.equal(res.status, 403)
    assert.equal(res.body.error, 'Akun Admin tidak bisa diubah')
  }
  assert.equal(users.find((u) => u.id === ADMIN_ID).isActive, true)
  // a second admin is protected from the first one as well
  users.push(mk(101, 'Admin Dua', { role: 'ADMIN' }))
  assert.equal((await call('PATCH', '/admin/users/101', { as: ADMIN_ID, body: { isActive: false } })).status, 403)
})

test('validation: unknown id 404, non-numeric id 404, isActive must be a real boolean', async () => {
  assert.equal((await call('PATCH', '/admin/users/999', { as: ADMIN_ID, body: { isActive: false } })).status, 404)
  assert.equal((await call('PATCH', '/admin/users/abc', { as: ADMIN_ID, body: { isActive: false } })).status, 404)
  for (const body of [{}, { isActive: 'false' }, { isActive: 0 }, { isActive: null }, { role: 'ADMIN' }]) {
    const res = await call('PATCH', '/admin/users/2', { as: ADMIN_ID, body })
    assert.equal(res.status, 400, JSON.stringify(body))
    assert.ok(res.body.errors.isActive)
  }
  assert.equal(users.find((u) => u.id === 2).isActive, true)
})

test('only isActive can change: role, name and others in the body are ignored', async () => {
  const res = await call('PATCH', '/admin/users/2', { as: ADMIN_ID, body: { isActive: false, role: 'ADMIN', name: 'Hacked', nrp: '1' } })
  assert.equal(res.status, 200)
  const u = users.find((x) => x.id === 2)
  assert.equal(u.role, 'STUDENT'); assert.equal(u.name, 'Budi Santoso'); assert.equal(u.nrp, '5027251002')
})
