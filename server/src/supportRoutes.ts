import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { Router, type Request } from 'express'
import { recordEvent } from './events.js'
import { prisma } from './database.js'

const router = Router()
const lastCustomerMessage = new Map<string, number>()

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

function text(value: unknown, maximum: number) {
  if (typeof value !== 'string') return null
  const result = value.trim()
  return result.length > 0 && result.length <= maximum ? result : null
}

function hashTicket(ticket: string) {
  return createHash('sha256').update(ticket).digest()
}

async function authorizeConversation(request: Request, conversationId: string) {
  const ticket = request.header('x-support-ticket')
  if (!ticket || ticket.length > 128) return null
  const conversation = await prisma.supportConversation.findUnique({
    where: { id: conversationId },
    select: { id: true, ticketHash: true, status: true },
  })
  if (!conversation) return null
  const expected = Buffer.from(conversation.ticketHash, 'hex')
  const actual = hashTicket(ticket)
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null
  return conversation
}

router.post('/conversations', async (request, response) => {
  const body = record(request.body)
  const subject = text(body?.subject, 100)
  const firstMessage = text(body?.message, 2000)
  if (!subject || !firstMessage) {
    response.status(400).json({ error: 'Enter a subject and a message (up to 2,000 characters).' })
    return
  }

  const ticketCode = randomBytes(32).toString('base64url')
  const conversation = await prisma.$transaction(async (transaction) => {
    const created = await transaction.supportConversation.create({
      data: {
        ticketHash: hashTicket(ticketCode).toString('hex'),
        subject,
      },
    })
    const message = await transaction.supportMessage.create({
      data: { conversationId: created.id, sender: 'CUSTOMER', body: firstMessage },
    })
    return { ...created, firstMessage: message }
  })
  await recordEvent('CUSTOMER', 'support.conversation_created', 'conversation', conversation.id)
  response.status(201).json({
    conversationId: conversation.id,
    ticketCode,
    subject: conversation.subject,
    status: conversation.status,
    messages: [conversation.firstMessage],
  })
})

router.get('/conversations/:id/messages', async (request, response) => {
  const conversation = await authorizeConversation(request, request.params.id)
  if (!conversation) {
    response.status(404).json({ error: 'Conversation not found or ticket code is invalid.' })
    return
  }
  const messages = await prisma.supportMessage.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: 'asc' },
  })
  response.json({ messages, status: conversation.status })
})

router.post('/conversations/:id/messages', async (request, response) => {
  const body = record(request.body)
  const messageBody = text(body?.body, 2000)
  if (!messageBody) {
    response.status(400).json({ error: 'Message must contain between 1 and 2,000 characters.' })
    return
  }
  const conversation = await authorizeConversation(request, request.params.id)
  if (!conversation) {
    response.status(404).json({ error: 'Conversation not found or ticket code is invalid.' })
    return
  }
  const lastSentAt = lastCustomerMessage.get(conversation.id) ?? 0
  if (Date.now() - lastSentAt < 1_500) {
    response.status(429).json({ error: 'Please wait a moment before sending another message.' })
    return
  }
  lastCustomerMessage.set(conversation.id, Date.now())

  const created = await prisma.$transaction(async (transaction) => {
    const message = await transaction.supportMessage.create({
      data: { conversationId: conversation.id, sender: 'CUSTOMER', body: messageBody },
    })
    await transaction.supportConversation.update({
      where: { id: conversation.id },
      data: { status: 'OPEN', lastMessageAt: message.createdAt },
    })
    return message
  })
  await recordEvent('CUSTOMER', 'support.customer_message', 'conversation', conversation.id, {
    messageId: created.id,
  })
  response.status(201).json({ message: created })
})

export default router
