import express from 'express'
import cors from 'cors'
import { env } from '../config/env'
import type { AttachmentService } from '../services/attachment-service'
import type { AuthService } from '../services/auth-service'
import type { TicketService } from '../services/ticket-service'
import { errorHandler, notFoundHandler } from './errors'
import { createAttachmentRoutes } from './routes/attachments'
import { createAuthRoutes } from './routes/auth'
import { createHealthRoutes } from './routes/health'
import { createStatsRoutes } from './routes/stats'
import { createTicketRoutes } from './routes/tickets'

interface AppDependencies {
  auth: AuthService
  attachments: AttachmentService
  tickets: TicketService
  probeDatabase: () => Promise<void>
  readStats: () => Promise<unknown>
}

export function createApp(dependencies: AppDependencies) {
  const app = express()

  app.use(cors({ origin: env.frontendOrigin }))
  app.use(express.json())

  app.use('/api/health', createHealthRoutes(dependencies.probeDatabase))
  app.use('/api/auth', createAuthRoutes(dependencies.auth))
  app.use('/api/tickets', createTicketRoutes(dependencies.tickets, dependencies.attachments))
  app.use('/api/attachments', createAttachmentRoutes(dependencies.attachments))
  app.use('/api/stats', createStatsRoutes(dependencies.readStats))

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
