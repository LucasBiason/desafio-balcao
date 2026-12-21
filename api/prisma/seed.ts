import { PrismaClient, type Prisma } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

const accounts = [
  { name: 'Admin', email: 'admin@balcao.dev', password: 'Admin@123', role: 'admin' },
  { name: 'Ana Atendente', email: 'agente@balcao.dev', password: 'Agente@123', role: 'agent' },
  { name: 'Carlos Cliente', email: 'cliente@balcao.dev', password: 'Cliente@123', role: 'customer' },
] as const

async function main() {
  const users = await Promise.all(accounts.map(async ({ password, ...account }) => ({
    ...account,
    passwordHash: await bcrypt.hash(password, 10),
  })))

  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(3904312611401206::bigint)`
    const [admin, agent, customer] = await Promise.all(users.map((data) => tx.user.upsert({
      where: { email: data.email },
      update: {},
      create: data,
    })))

    const tickets: Array<Prisma.TicketUncheckedCreateInput & { id: string }> = [
      {
        id: '4bd33018-68aa-41e3-86ca-e868d8840fce',
        title: 'Não consigo emitir a segunda via do boleto',
        description: 'Quando clico em segunda via aparece uma tela em branco. Preciso pagar até sexta.',
        customerId: customer.id,
      },
      {
        id: 'b0120402-55fd-4f16-bd1f-440f9092387e',
        title: 'Erro ao salvar o perfil',
        description: 'Ao alterar o telefone no perfil aparece a mensagem "erro inesperado".',
        status: 'in_progress',
        category: 'technical',
        priority: 'medium',
        triageStatus: 'done',
        customerId: customer.id,
        assigneeId: agent.id,
        replies: {
          create: [{ authorId: agent.id, body: 'Oi, Carlos! Já estamos olhando o problema.' }],
        },
      },
      {
        id: '93ab8357-a419-49f4-a038-a2e3f71deaca',
        title: 'Dúvida sobre troca de senha',
        description: 'Qual o tamanho mínimo de senha que o sistema aceita?',
        status: 'resolved',
        category: 'account',
        priority: 'low',
        triageStatus: 'done',
        customerId: customer.id,
        assigneeId: agent.id,
        replies: {
          create: [
            { authorId: agent.id, body: 'A senha precisa ter pelo menos 8 caracteres.' },
            { authorId: customer.id, body: 'Obrigado!' },
          ],
        },
      },
    ]
    for (const data of tickets) {
      const legacy = await tx.ticket.findFirst({
        where: { customerId: customer.id, title: data.title, description: data.description },
        select: { id: true },
      })
      if (legacy) continue

      await tx.ticket.upsert({
        where: { id: data.id },
        update: {},
        create: data,
      })
    }
    console.log(`seed ok: ${admin.email}, ${agent.email}, ${customer.email}`)
  })
}

main()
  .catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
