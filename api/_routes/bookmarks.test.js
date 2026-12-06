// Run with: npm test -w api (no database needed: Prisma is stubbed with in-memory data)
import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import cookieParser from 'cookie-parser'
import jwt from 'jsonwebtoken'

process.env.JWT_SECRET = 'test-secret'
const { prisma } = await import('../_lib/prisma.js')
const { default: router } = await import('./bookmarks.js')

const org = (isHidden = false) => ({ id: 1, name: 'HMIT', slug: 'hmit', logoUrl: null, isHidden })
let activities, bookmarks, clock, failUpsertWith

beforeEach(() => {
  clock = 0
  failUpsertWith = null
  activities = {
    1: { id: 1, title: 'Satu', isHidden: false, organization: org(), registrations: 2 },
    2: { id: 2, title: 'Dua', isHidden: false, organization: org(), registrations: 0 },
    3: { id: 3, title: 'Disembunyikan admin', isHidden: true, organization: org(), registrations: 0 },
    4: { id: 4, title: 'Penyelenggara disembunyikan', isHidden: false, organization: org(true), registrations: 0 },
  }
  bookmarks = []
})

prisma.user = { findUnique: async ({ where }) => ({ id: where.id, role: where.id === 9 ? 'ADMIN' : 'STUDENT', isActive: true }) }
prisma.activity = {
  findUnique: async ({ where }) => {
    const a = activities[where.id]
    return a ? { isHidden: a.isHidden, organization: { isHidden: a.organization.isHidden } } : null
  },
}
prisma.bookmark = {
  upsert: async ({ where, create }) => {
    if (failUpsertWith) throw Object.assign(new Error('fk'), { code: failUpsertWith })
    const { activityId, userId } = where.activityId_userId
    let row = bookmarks.find((b) => b.activityId === activityId && b.userId === userId)
    if (!row) bookmarks.push((row = { ...create, createdAt: new Date(2026, 11, 1, 0, 0, ++clock) }))
    return row
  },
  deleteMany: async ({ where }) => {
    const before = bookmarks.length
    bookmarks = bookmarks.filter((b) => !(b.activityId === where.activityId && b.userId === where.userId))
    return { count: before - bookmarks.length }
  },
  findMany: async ({ where, orderBy }) => {
    assert.deepEqual(orderBy, { createdAt: 'desc' })
    return bookmarks
      .filter((b) => b.userId === where.userId)
      .filter((b) => {                                   // the same visibility filter the database would apply
        const a = activities[b.activityId]
        return a.isHidden === where.activity.isHidden && a.organization.isHidden === where.activity.organization.isHidden
      })
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((b) => {
        const { registrations, ...a } = activities[b.activityId]
        return { ...b, activity: { ...a, organization: { id: 1, name: 'HMIT', slug: 'hmit', logoUrl: null }, _count: { registrations } } }
      })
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

async function call(method, path, userId) {
  const res = await fetch(base + path, {
    method,
    headers: userId ? { Cookie: `token=${jwt.sign({ sub: String(userId) }, 'test-secret')}` } : {},
  })
  // the bare test app has no error handler, so a 500 may come back as HTML
  return { status: res.status, body: res.status === 204 ? null : await res.json().catch(() => null) }
}
const mine = (userId) => bookmarks.filter((b) => b.userId === userId).map((b) => b.activityId)

test('all three endpoints need a login', async () => {
  assert.equal((await call('POST', '/activities/1/bookmark')).status, 401)
  assert.equal((await call('DELETE', '/activities/1/bookmark')).status, 401)
  assert.equal((await call('GET', '/me/bookmarks')).status, 401)
  assert.deepEqual(bookmarks, [])
})

test('saving twice keeps a single bookmark (idempotent)', async () => {
  const first = await call('POST', '/activities/1/bookmark', 1)
  assert.equal(first.status, 201)
  assert.equal(first.body.bookmark.activityId, 1)
  assert.equal((await call('POST', '/activities/1/bookmark', 1)).status, 201)
  assert.deepEqual(mine(1), [1])
})

test('unknown, hidden, hidden-organization and non-numeric activities are 404 and save nothing', async () => {
  for (const id of ['99', '3', '4', 'abc', '1.5']) {
    assert.equal((await call('POST', `/activities/${id}/bookmark`, 1)).status, 404, id)
  }
  assert.deepEqual(bookmarks, [])
})

test('an activity deleted at the same moment is 404, not a server error', async () => {
  failUpsertWith = 'P2003'
  assert.equal((await call('POST', '/activities/1/bookmark', 1)).status, 404)
})

test('other errors are not swallowed', async () => {
  failUpsertWith = 'P1001'
  assert.equal((await call('POST', '/activities/1/bookmark', 1)).status, 500)
})

test('admin accounts cannot save activities, but can still remove', async () => {
  assert.equal((await call('POST', '/activities/1/bookmark', 9)).status, 403)
  assert.deepEqual(bookmarks, [])
  assert.equal((await call('DELETE', '/activities/1/bookmark', 9)).status, 204)
})

test('delete removes only my own bookmark, and is fine when there is none', async () => {
  await call('POST', '/activities/1/bookmark', 1)
  await call('POST', '/activities/1/bookmark', 2)
  assert.equal((await call('DELETE', '/activities/1/bookmark', 1)).status, 204)
  assert.deepEqual(mine(1), [])
  assert.deepEqual(mine(2), [1])
  assert.equal((await call('DELETE', '/activities/1/bookmark', 1)).status, 204)   // again: still 204
  assert.equal((await call('DELETE', '/activities/2/bookmark', 1)).status, 204)   // never saved: still 204
  assert.equal((await call('DELETE', '/activities/abc/bookmark', 1)).status, 404)
})

test('a user can remove a bookmark of an activity that was hidden afterwards', async () => {
  bookmarks.push({ activityId: 3, userId: 1, createdAt: new Date() })
  assert.equal((await call('DELETE', '/activities/3/bookmark', 1)).status, 204)
  assert.deepEqual(mine(1), [])
})

test('my bookmarks: newest first, only mine, in the card shape, hidden ones left out', async () => {
  await call('POST', '/activities/1/bookmark', 1)
  await call('POST', '/activities/2/bookmark', 1)
  await call('POST', '/activities/1/bookmark', 2)                        // someone else's
  bookmarks.push({ activityId: 3, userId: 1, createdAt: new Date(2026, 11, 2) })   // hidden by admin since
  bookmarks.push({ activityId: 4, userId: 1, createdAt: new Date(2026, 11, 3) })   // organization hidden since
  const res = await call('GET', '/me/bookmarks', 1)
  assert.equal(res.status, 200)
  assert.deepEqual(res.body.bookmarks.map((b) => b.activityId), [2, 1])
  const first = res.body.bookmarks[1]
  assert.equal(first.activity.title, 'Satu')
  assert.equal(first.activity.activeRegistrationsCount, 2)
  assert.deepEqual(first.activity.organization, { id: 1, name: 'HMIT', slug: 'hmit', logoUrl: null })
  assert.ok(first.createdAt)
})

test('no bookmarks is an empty list', async () => {
  assert.deepEqual((await call('GET', '/me/bookmarks', 1)).body, { bookmarks: [] })
})
