import { describe, expect, it } from 'vitest'
import { ApplicationError } from '../domain/application-error'
import type { CurrentUser, Ticket } from '../domain/ticket'
import type { AttachmentRepository } from '../repositories/attachment-repository'
import { AttachmentService } from './attachment-service'

const ticket: Ticket = {
  id: 't1',
  title: 'Chamado de teste',
  description: 'Descrição do chamado de teste',
  customerId: 'c1',
  status: 'open',
  category: null,
  priority: null,
  triageStatus: 'pending',
  assigneeId: null,
  createdAt: new Date(),
  updatedAt: new Date(),
}

const fakeTickets = {
  async getById(user: CurrentUser, id: string) {
    if (id !== ticket.id || (user.role === 'customer' && user.id !== ticket.customerId)) {
      throw new ApplicationError('not_found', 'Chamado não encontrado')
    }
    return ticket
  },
}

const fakeAttachments: AttachmentRepository = {
  create: async (data) => ({ id: 'att1', createdAt: new Date(), ...data }),
  findById: async () => null,
}

describe('AttachmentService', () => {
  const service = new AttachmentService(fakeAttachments, fakeTickets)
  const customer: CurrentUser = { id: 'c1', role: 'customer' }

  it('exige arquivo', async () => {
    await expect(service.upload(customer, 't1')).rejects.toMatchObject({ code: 'validation_error' })
  })

  it('recusa arquivo maior que 5 MB', async () => {
    const file = { size: 5 * 1024 * 1024 + 1, mimeType: 'text/plain', name: 'a.txt', buffer: Buffer.alloc(0) }
    await expect(service.upload(customer, 't1', file)).rejects.toMatchObject({ code: 'file_too_large' })
  })

  it('recusa tipo não suportado', async () => {
    const file = { size: 10, mimeType: 'image/gif', name: 'a.gif', buffer: Buffer.alloc(0) }
    await expect(service.upload(customer, 't1', file)).rejects.toMatchObject({ code: 'unsupported_type' })
  })

  it('não deixa outro cliente enviar', async () => {
    await expect(service.upload({ id: 'c2', role: 'customer' }, 't1')).rejects.toMatchObject({ code: 'not_found' })
  })
})
