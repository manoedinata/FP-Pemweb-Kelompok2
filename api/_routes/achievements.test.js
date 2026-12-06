// Run with: npm test -w api (no database needed: Prisma is stubbed with in-memory data)
import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import cookieParser from 'cookie-parser'
import jwt from 'jsonwebtoken'

process.env.JWT_SECRET = 'test-secret'
const { prisma } = await import('../_lib/prisma.js')
const { default: router, parseAchievement } = await import('./achievements.js')

let achievements
beforeEach(() => {
  achievements = []
})

// user 9 is the admin
prisma.user = { findUnique: async ({ where }) => ({ id: where.id, role: where.id === 9 ? 'ADMIN' : 'STUDENT', isActive: true }) }
prisma.achievement = {
  findUnique: async ({ where }) => achievements.find((a) => a.id === where.id) ?? null,
  create: async ({ data }) => {
    const a = { id: achievements.length + 1, status: 'PENDING', rejectionReason: null, ...data }
    achievements.push(a)
    return a
  },
  updateMany: async ({ where, data }) => {
    const a = achievements.find((a) => a.id === where.id && where.status.in.includes(a.status))
    if (a) Object.assign(a, data)
    return { count: a ? 1 : 0 }
  },
  findMany: async ({ where }) => achievements.filter((a) => a.userId === where.userId),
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

const valid = {
  title: 'Juara 1 Gemastik', competitionName: 'Gemastik 2026', competitionOrganizer: 'Puspresnas',
  level: 'NATIONAL', rank: 'Juara 1', date: '2026-10-20', certificateUrl: 'https://drive.example.com/sertifikat.pdf',
}

test('validation: required fields, level, URLs, no future date', () => {
  assert.equal(parseAchievement(valid).errors, null)
  const { errors } = parseAchievement({ ...valid, title: '', level: 'X', certificateUrl: 'javascript:alert(1)', photoUrl: 'ftp://x', date: '2999-01-01' })
  assert.deepEqual(Object.keys(errors).sort(), ['certificateUrl', 'date', 'level', 'photoUrl', 'title'])
  assert.ok(parseAchievement({ ...valid, date: 'kemarin' }).errors.date)
})

test('student submits as PENDING; admin 403; guest 401', async () => {
  const res = await call('POST', '/achievements', 1, valid)
  assert.equal(res.status, 201)
  assert.equal(res.body.achievement.status, 'PENDING')
  assert.equal(res.body.achievement.userId, 1)
  assert.equal((await call('POST', '/achievements', 9, valid)).status, 403)
  assert.equal((await call('POST', '/achievements', null, valid)).status, 401)
})

test('edit: owner only, REJECTED goes back to PENDING, VERIFIED is locked', async () => {
  await call('POST', '/achievements', 1, valid)
  assert.equal((await call('PUT', '/achievements/1', 2, valid)).status, 404)

  Object.assign(achievements[0], { status: 'REJECTED', rejectionReason: 'Sertifikat buram' })
  const resubmit = await call('PUT', '/achievements/1', 1, { ...valid, rank: 'Juara 2' })
  assert.equal(resubmit.status, 200)
  assert.equal(resubmit.body.achievement.status, 'PENDING')
  assert.equal(resubmit.body.achievement.rejectionReason, null)
  assert.equal(resubmit.body.achievement.rank, 'Juara 2')

  achievements[0].status = 'VERIFIED'
  assert.equal((await call('PUT', '/achievements/1', 1, valid)).status, 409)
})

test('public list rejects bad filters', async () => {
  assert.equal((await call('GET', '/achievements?level=X')).status, 400)
  assert.equal((await call('GET', '/achievements?year=26')).status, 400)
})
