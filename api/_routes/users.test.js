// Run with: npm test -w api (no database needed: Prisma is stubbed)
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'

process.env.JWT_SECRET = 'test-secret'
const { prisma } = await import('../_lib/prisma.js')
const { default: router } = await import('./users.js')

let lastQuery
prisma.user = {
  findFirst: async (query) => {
    lastQuery = query
    return query.where.id === 1 ? { id: 1, name: 'Andi' } : null
  },
}

const app = express()
app.use(router)
let server, base
before(() => new Promise((resolve) => {
  server = app.listen(0, () => {
    base = `http://127.0.0.1:${server.address().port}`
    resolve()
  })
}))
after(() => server.close())

test('returns an active user without private fields', async () => {
  const res = await fetch(`${base}/users/1`)
  assert.equal(res.status, 200)
  assert.deepEqual(lastQuery.where, { id: 1, isActive: true })
  for (const field of ['email', 'nrp', 'phone', 'passwordHash']) assert.equal(lastQuery.select[field], undefined)
  assert.deepEqual(lastQuery.select.achievements.where, { status: 'VERIFIED' })
  assert.deepEqual(lastQuery.select.memberships.where, { organization: { isHidden: false } })
})

test('unknown, inactive or non-numeric id is 404', async () => {
  assert.equal((await fetch(`${base}/users/2`)).status, 404)
  lastQuery = null
  assert.equal((await fetch(`${base}/users/abc`)).status, 404)
  assert.equal(lastQuery, null)
})
