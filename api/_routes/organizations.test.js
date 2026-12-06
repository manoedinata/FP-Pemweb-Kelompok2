// Run with: npm test -w api (no database needed: Prisma is stubbed with in-memory data)
import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import cookieParser from 'cookie-parser'
import jwt from 'jsonwebtoken'

process.env.JWT_SECRET = 'test-secret'
const { prisma } = await import('../_lib/prisma.js')
const { default: router, slugify } = await import('./organizations.js')

let orgs, members
beforeEach(() => {
  orgs = []
  members = []
})

// user 9 is the admin
prisma.user = { findUnique: async ({ where }) => ({ id: where.id, role: where.id === 9 ? 'ADMIN' : 'STUDENT', isActive: true }) }
prisma.organization = {
  findMany: async ({ where }) => orgs.filter((o) => (where.slug ? o.slug.startsWith(where.slug.startsWith) : o.isHidden === where.isHidden)),
  findUnique: async ({ where }) => {
    const o = orgs.find((o) => (where.id ? o.id === where.id : o.slug === where.slug))
    return o && { ...o, activities: [] }
  },
  create: async ({ data: { members: m, ...data } }) => {
    const o = { id: orgs.length + 1, isHidden: false, ...data }
    orgs.push(o)
    members.push({ organizationId: o.id, ...m.create })
    return o
  },
  update: async ({ where, data }) => Object.assign(orgs.find((o) => o.id === where.id), data),
}
prisma.organizationMember = {
  findUnique: async ({ where }) => {
    const { organizationId, userId } = where.organizationId_userId
    return members.find((m) => m.organizationId === organizationId && m.userId === userId) ?? null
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

async function call(method, path, userId, body) {
  const headers = { 'content-type': 'application/json' }
  if (userId) headers.cookie = `token=${jwt.sign({ sub: String(userId) }, 'test-secret')}`
  const res = await fetch(base + path, { method, headers, body: body && JSON.stringify(body) })
  return { status: res.status, body: await res.json() }
}

test('slugify keeps only lowercase letters, digits and single dashes', () => {
  assert.equal(slugify('  Himpunan Mahasiswa Teknik Informatika  '), 'himpunan-mahasiswa-teknik-informatika')
  assert.equal(slugify('BEM ITS — Kabinet Café 2026!'), 'bem-its-kabinet-cafe-2026')
  assert.equal(slugify('!!!'), 'penyelenggara')
  assert.ok(slugify('a'.repeat(80)).length <= 60)
})

test('creator becomes OWNER and the same name gets a numbered slug', async () => {
  const first = await call('POST', '/organizations', 1, { name: 'HMTC ITS', logoUrl: 'https://example.com/logo.png' })
  assert.equal(first.status, 201)
  assert.equal(first.body.organization.slug, 'hmtc-its')
  assert.deepEqual(members[0], { organizationId: 1, userId: 1, role: 'OWNER' })
  assert.equal((await call('POST', '/organizations', 2, { name: 'HMTC  ITS' })).body.organization.slug, 'hmtc-its-2')
  assert.equal((await call('POST', '/organizations', 2, { name: 'hmtc its' })).body.organization.slug, 'hmtc-its-3')
})

test('invalid input is 400 with field errors; guests 401; admin 403', async () => {
  const bad = await call('POST', '/organizations', 1, { name: ' ', logoUrl: 'javascript:alert(1)' })
  assert.equal(bad.status, 400)
  assert.deepEqual(Object.keys(bad.body.errors).sort(), ['logoUrl', 'name'])
  assert.equal((await call('POST', '/organizations', null, { name: 'X' })).status, 401)
  assert.equal((await call('POST', '/organizations', 9, { name: 'X' })).status, 403)
  assert.equal(orgs.length, 0)
})

test('only the OWNER can edit, and the slug does not change', async () => {
  await call('POST', '/organizations', 1, { name: 'HMTC ITS' })
  members.push({ organizationId: 1, userId: 2, role: 'MEMBER' })
  assert.equal((await call('PUT', '/organizations/1', 2, { name: 'Diambil alih' })).status, 403)
  assert.equal((await call('PUT', '/organizations/1', 3, { name: 'Diambil alih' })).status, 403)
  const edit = await call('PUT', '/organizations/1', 1, { name: 'HMTC', contact: '@hmtc_its' })
  assert.equal(edit.status, 200)
  assert.equal(edit.body.organization.name, 'HMTC')
  assert.equal(edit.body.organization.slug, 'hmtc-its')
  assert.equal(edit.body.organization.description, null)
})

test('dashboard detail by id: members only, hidden organizations included', async () => {
  await call('POST', '/organizations', 1, { name: 'HMTC ITS' })
  members.push({ organizationId: 1, userId: 2, role: 'MEMBER' })
  orgs[0].isHidden = true
  const owner = await call('GET', '/me/organizations/1', 1)
  assert.equal(owner.status, 200)
  assert.equal(owner.body.organization.role, 'OWNER')
  assert.equal((await call('GET', '/me/organizations/1', 2)).body.organization.role, 'MEMBER')
  assert.equal((await call('GET', '/me/organizations/1', 3)).status, 403)
  assert.equal((await call('GET', '/me/organizations/1')).status, 401)
})

test('public profile: hidden or unknown slug is 404', async () => {
  await call('POST', '/organizations', 1, { name: 'HMTC ITS' })
  assert.equal((await call('GET', '/organizations/hmtc-its')).status, 200)
  orgs[0].isHidden = true
  assert.equal((await call('GET', '/organizations/hmtc-its')).status, 404)
  assert.equal((await call('GET', '/organizations/nope')).status, 404)
})

test('public list leaves out hidden organizations', async () => {
  await call('POST', '/organizations', 1, { name: 'HMIT ITS' })
  await call('POST', '/organizations', 1, { name: 'BEM ITS' })
  orgs[1].isHidden = true
  const list = await call('GET', '/organizations')
  assert.equal(list.status, 200)
  assert.deepEqual(list.body.organizations.map((o) => o.slug), ['hmit-its'])
})
