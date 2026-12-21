import { z } from 'zod'

const databaseSchema = z.object({
  DATABASE_URL: z.string().min(1),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
})

export function readDatabaseConfig() {
  return databaseSchema.parse(process.env)
}

export const env = {
  databaseUrl: process.env.DATABASE_URL,
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  host: process.env.HOST,
  jwtSecret: process.env.JWT_SECRET || 'dev-secret',
  port: process.env.PORT || 4000,
  triageIntervalMs: Number(process.env.TRIAGE_INTERVAL_MS || 2000),
  uploadDir: process.env.UPLOAD_DIR || '/tmp/balcao/uploads',
  get aiMode() {
    return process.env.AI_MODE
  },
  get openAiApiKey() {
    return process.env.OPENAI_API_KEY
  },
}
