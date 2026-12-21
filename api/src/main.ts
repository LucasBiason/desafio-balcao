import { env } from './config/env'
import { createApp } from './http/app'
import { attachmentRepository } from './repositories/attachment-repository'
import { checkDatabase } from './repositories/prisma'
import { replyRepository } from './repositories/reply-repository'
import { getTicketStats, ticketRepository } from './repositories/ticket-repository'
import { userRepository } from './repositories/user-repository'
import { AttachmentService } from './services/attachment-service'
import { AuthService } from './services/auth-service'
import { TicketService } from './services/ticket-service'

const tickets = new TicketService(ticketRepository, replyRepository, userRepository)
const app = createApp({
  auth: new AuthService(userRepository),
  attachments: new AttachmentService(attachmentRepository, tickets),
  tickets,
  probeDatabase: checkDatabase,
  readStats: getTicketStats,
})

function announceListening() {
  console.log(`API rodando em http://${env.host || 'localhost'}:${env.port}`)
}

if (env.host) {
  app.listen(Number(env.port), env.host, announceListening)
} else {
  app.listen(env.port, announceListening)
}
