import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { env } from '../config/env'
import { ApplicationError } from '../domain/application-error'
import type { CurrentUser } from '../domain/ticket'
import type { AttachmentRepository } from '../repositories/attachment-repository'
import type { TicketService } from './ticket-service'

interface UploadedFile {
  size: number
  name: string
  mimeType: string
  buffer: Buffer
}

const MAX_SIZE = 5 * 1024 * 1024
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'application/pdf', 'text/plain']

export class AttachmentService {
  constructor(
    private attachments: AttachmentRepository,
    private tickets: Pick<TicketService, 'getById'>,
  ) {}

  async upload(user: CurrentUser, ticketId: string, file?: UploadedFile) {
    await this.tickets.getById(user, ticketId)

    if (!file) {
      throw new ApplicationError('validation_error', 'Envie o arquivo no campo file')
    }
    if (file.size > MAX_SIZE) {
      throw new ApplicationError('file_too_large', 'O arquivo pode ter no máximo 5 MB')
    }
    if (!ALLOWED_TYPES.includes(file.mimeType)) {
      throw new ApplicationError('unsupported_type', 'Tipo de arquivo não suportado')
    }

    fs.mkdirSync(env.uploadDir, { recursive: true })
    const storedName = crypto.randomUUID() + path.extname(file.name)
    fs.writeFileSync(path.join(env.uploadDir, storedName), file.buffer)

    return this.attachments.create({
      ticketId,
      uploaderId: user.id,
      originalName: file.name,
      storedName,
      mimeType: file.mimeType,
      sizeBytes: file.size,
    })
  }

  async getForDownload(user: CurrentUser, attachmentId: string) {
    const attachment = await this.attachments.findById(attachmentId)
    if (!attachment) {
      throw new ApplicationError('not_found', 'Anexo não encontrado')
    }
    try {
      await this.tickets.getById(user, attachment.ticketId)
    } catch {
      throw new ApplicationError('not_found', 'Anexo não encontrado')
    }
    return { attachment, filePath: path.join(env.uploadDir, attachment.storedName) }
  }
}
