import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL })

// passwordHash never leaves the DB layer unless a query opts in with omit: { passwordHash: false }
export const prisma = new PrismaClient({ adapter, omit: { user: { passwordHash: true } } })
