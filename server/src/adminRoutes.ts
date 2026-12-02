import { Router, type Request } from 'express'
import { requireAdmin } from './adminAuth.js'
import { recordEvent } from './events.js'
import { prisma } from './database.js'

const router = Router()
router.use(requireAdmin)

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null
}

function asText(value: unknown, maxLength: number) {
  if (typeof value !== 'string') return null
  const result = value.trim()
  return result.length > 0 && result.length <= maxLength ? result : null
}

function asPositiveInteger(value: unknown) {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null
}

function packageSlug(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

function adminName(request: Request) {
  const authorization = request.header('authorization') ?? ''
  const token = authorization.slice(7)
  const parts = token.split('.')
  if (parts.length !== 3) return 'ADMIN'
  try {
    const claims: unknown = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'))
    const values = record(claims)
    return typeof values?.sub === 'string' ? values.sub : 'ADMIN'
  } catch {
    return 'ADMIN'
  }
}

router.get('/summary', async (_request, response) => {
  const [activePackages, activeSubscriptions, openConversations, paidRevenue, pendingPayments] = await Promise.all([
    prisma.internetPackage.count({ where: { isActive: true } }),
    prisma.subscription.count({
      where: { status: 'ACTIVE', expiresAt: { gt: new Date() } },
    }),
    prisma.supportConversation.count({ where: { status: 'OPEN' } }),
    prisma.payment.aggregate({
      where: { status: 'PAID' },
      _sum: { amountKsh: true },
    }),
    prisma.payment.count({ where: { status: { in: ['PENDING', 'VERIFYING'] } } }),
  ])
  response.json({
    activePackages,
    activeSubscriptions,
    openConversations,
    pendingPayments,
    revenueKsh: paidRevenue._sum.amountKsh ?? 0,
  })
})

router.get('/packages', async (_request, response) => {
  const packages = await prisma.internetPackage.findMany({ orderBy: { sortOrder: 'asc' } })
  response.json({ packages })
})

router.post('/packages', async (request, response) => {
  const body = record(request.body)
  const name = asText(body?.name, 80)
  const description = asText(body?.description, 240)
  const priceKsh = asPositiveInteger(body?.priceKsh)
  const durationSeconds = asPositiveInteger(body?.durationSeconds)
  const slugInput = asText(body?.slug, 80) ?? name ?? ''
  const slug = packageSlug(slugInput)

  if (!name || !description || !priceKsh || !durationSeconds || !slug) {
    response.status(400).json({ error: 'Provide a name, description, positive price, and duration.' })
    return
  }

  const lastPackage = await prisma.internetPackage.findFirst({ orderBy: { sortOrder: 'desc' } })
  const created = await prisma.internetPackage.create({
    data: {
      name,
      slug,
      description,
      priceKsh,
      durationSeconds,
      sortOrder: (lastPackage?.sortOrder ?? 0) + 1,
    },
  })
  await recordEvent(adminName(request), 'package.created', 'package', created.id, {
    name: created.name,
    priceKsh: created.priceKsh,
  })
  response.status(201).json({ package: created })
})

router.patch('/packages/:id', async (request, response) => {
  const body = record(request.body)
  const current = await prisma.internetPackage.findUnique({ where: { id: request.params.id } })
  if (!current) {
    response.status(404).json({ error: 'Package not found.' })
    return
  }

  const data: {
    name?: string
    slug?: string
    description?: string
    priceKsh?: number
    durationSeconds?: number
    isActive?: boolean
  } = {}
  if (body && Object.hasOwn(body, 'name')) {
    const value = asText(body.name, 80)
    if (!value) {
      response.status(400).json({ error: 'Package name is invalid.' })
      return
    }
    data.name = value
  }
  if (body && Object.hasOwn(body, 'slug')) {
    const value = asText(body.slug, 80)
    if (!value || !packageSlug(value)) {
      response.status(400).json({ error: 'Package slug is invalid.' })
      return
    }
    data.slug = packageSlug(value)
  }
  if (body && Object.hasOwn(body, 'description')) {
    const value = asText(body.description, 240)
    if (!value) {
      response.status(400).json({ error: 'Package description is invalid.' })
      return
    }
    data.description = value
  }
  if (body && Object.hasOwn(body, 'priceKsh')) {
    const value = asPositiveInteger(body.priceKsh)
    if (!value) {
      response.status(400).json({ error: 'Package price must be a positive whole number.' })
      return
    }
    data.priceKsh = value
  }
  if (body && Object.hasOwn(body, 'durationSeconds')) {
    const value = asPositiveInteger(body.durationSeconds)
    if (!value) {
      response.status(400).json({ error: 'Package duration must be a positive whole number.' })
      return
    }
    data.durationSeconds = value
  }
  if (body && Object.hasOwn(body, 'isActive')) {
    if (typeof body.isActive !== 'boolean') {
      response.status(400).json({ error: 'Package active state must be a boolean.' })
      return
    }
    data.isActive = body.isActive
  }
  if (Object.keys(data).length === 0) {
    response.status(400).json({ error: 'No package changes were provided.' })
    return
  }

  const updated = await prisma.internetPackage.update({
    where: { id: current.id },
    data,
  })
  await recordEvent(adminName(request), 'package.updated', 'package', updated.id, {
    changedFields: Object.keys(data),
  })
  response.json({ package: updated })
})

router.get('/subscriptions', async (request, response) => {
  const query = typeof request.query.q === 'string' ? request.query.q.trim().slice(0, 40) : ''
  const subscriptions = await prisma.subscription.findMany({
    where: query ? { phoneNumber: { contains: query } } : undefined,
    include: {
      internetPackage: { select: { id: true, name: true, priceKsh: true } },
      payment: { select: { mpesaReceiptNumber: true, amountKsh: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  })
  response.json({ subscriptions })
})

router.patch('/subscriptions/:id', async (request, response) => {
  const body = record(request.body)
  const subscription = await prisma.subscription.findUnique({ where: { id: request.params.id } })
  if (!subscription) {
    response.status(404).json({ error: 'Subscription not found.' })
    return
  }

  const data: {
    status?: 'ACTIVE' | 'EXPIRED' | 'CANCELLED'
    internetPackageId?: string
    startsAt?: Date
    expiresAt?: Date
  } = {}
  if (body?.status !== undefined) {
    if (body.status !== 'ACTIVE' && body.status !== 'EXPIRED' && body.status !== 'CANCELLED') {
      response.status(400).json({ error: 'Subscription status is invalid.' })
      return
    }
    data.status = body.status
  }
  if (body?.internetPackageId !== undefined) {
    if (typeof body.internetPackageId !== 'string'
      || !await prisma.internetPackage.findUnique({ where: { id: body.internetPackageId } })) {
      response.status(400).json({ error: 'Selected package does not exist.' })
      return
    }
    data.internetPackageId = body.internetPackageId
  }
  for (const field of ['startsAt', 'expiresAt'] as const) {
    if (body?.[field] !== undefined) {
      const value = typeof body[field] === 'string' ? new Date(body[field]) : new Date(Number.NaN)
      if (Number.isNaN(value.getTime())) {
        response.status(400).json({ error: `Subscription ${field} is invalid.` })
        return
      }
      data[field] = value
    }
  }
  if (Object.keys(data).length === 0) {
    response.status(400).json({ error: 'No subscription changes were provided.' })
    return
  }
  const startsAt = data.startsAt ?? subscription.startsAt
  const expiresAt = data.expiresAt ?? subscription.expiresAt
  if (expiresAt <= startsAt) {
    response.status(400).json({ error: 'Expiry must be later than the start time.' })
    return
  }

  const updated = await prisma.subscription.update({
    where: { id: subscription.id },
    data,
    include: { internetPackage: { select: { name: true } } },
  })
  await recordEvent(adminName(request), 'subscription.updated', 'subscription', updated.id, {
    changedFields: Object.keys(data),
  })
  response.json({ subscription: updated })
})

router.get('/payments', async (_request, response) => {
  const payments = await prisma.payment.findMany({
    include: {
      internetPackage: { select: { name: true } },
      subscription: { select: { status: true, expiresAt: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 200,
  })
  response.json({ payments })
})

router.get('/events', async (request, response) => {
  const rawLimit = Number(request.query.limit ?? 100)
  const take = Number.isInteger(rawLimit) ? Math.min(Math.max(rawLimit, 1), 200) : 100
  const cursor = typeof request.query.cursor === 'string' ? request.query.cursor : undefined
  if (cursor && !await prisma.systemEvent.findUnique({ where: { id: cursor }, select: { id: true } })) {
    response.status(400).json({ error: 'Event cursor is invalid.' })
    return
  }
  const events = await prisma.systemEvent.findMany({
    orderBy: { createdAt: 'desc' },
    take,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  })
  response.json({
    events,
    nextCursor: events.length === take ? events[events.length - 1]?.id ?? null : null,
  })
})

router.get('/conversations', async (_request, response) => {
  const conversations = await prisma.supportConversation.findMany({
    include: {
      messages: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { body: true, sender: true, createdAt: true },
      },
      _count: { select: { messages: true } },
    },
    orderBy: { lastMessageAt: 'desc' },
    take: 100,
  })
  response.json({ conversations })
})

router.get('/conversations/:id/messages', async (request, response) => {
  const conversation = await prisma.supportConversation.findUnique({
    where: { id: request.params.id },
    select: { id: true },
  })
  if (!conversation) {
    response.status(404).json({ error: 'Conversation not found.' })
    return
  }
  const messages = await prisma.supportMessage.findMany({
    where: { conversationId: conversation.id },
    orderBy: { createdAt: 'asc' },
  })
  response.json({ messages })
})

router.post('/conversations/:id/messages', async (request, response) => {
  const body = record(request.body)
  const message = asText(body?.body, 2000)
  if (!message) {
    response.status(400).json({ error: 'Message must contain between 1 and 2,000 characters.' })
    return
  }
  const conversation = await prisma.supportConversation.findUnique({
    where: { id: request.params.id },
  })
  if (!conversation) {
    response.status(404).json({ error: 'Conversation not found.' })
    return
  }
  const created = await prisma.$transaction(async (transaction) => {
    const item = await transaction.supportMessage.create({
      data: { conversationId: conversation.id, sender: 'ADMIN', body: message },
    })
    await transaction.supportConversation.update({
      where: { id: conversation.id },
      data: { status: 'OPEN', lastMessageAt: item.createdAt },
    })
    return item
  })
  await recordEvent(adminName(request), 'support.admin_reply', 'conversation', conversation.id, {
    messageId: created.id,
  })
  response.status(201).json({ message: created })
})

router.patch('/conversations/:id', async (request, response) => {
  const body = record(request.body)
  if (body?.status !== 'OPEN' && body?.status !== 'CLOSED') {
    response.status(400).json({ error: 'Conversation status must be OPEN or CLOSED.' })
    return
  }
  const existing = await prisma.supportConversation.findUnique({ where: { id: request.params.id } })
  if (!existing) {
    response.status(404).json({ error: 'Conversation not found.' })
    return
  }
  const updated = await prisma.supportConversation.update({
    where: { id: request.params.id },
    data: { status: body.status },
  })
  await recordEvent(adminName(request), 'support.conversation_updated', 'conversation', updated.id, {
    status: updated.status,
  })
  response.json({ conversation: updated })
})

export default router
