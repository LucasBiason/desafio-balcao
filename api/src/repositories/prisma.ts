import { PrismaClient } from '@prisma/client'
import { readDatabaseConfig } from '../config/env'

const database = readDatabaseConfig()

export const prisma = new PrismaClient({
  datasources: { db: { url: database.DATABASE_URL } },
  log: database.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
})

export async function checkDatabase() {
  await prisma.$queryRaw`SELECT 1`
}
