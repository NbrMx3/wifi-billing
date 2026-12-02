import type { Prisma } from './generated/prisma/client.js'
import { prisma } from './database.js'

export async function recordEvent(
  actor: string,
  eventType: string,
  entityType: string,
  entityId?: string,
  details?: Prisma.InputJsonValue,
) {
  await prisma.systemEvent.create({
    data: {
      actor,
      eventType,
      entityType,
      entityId,
      details,
    },
  })
}
