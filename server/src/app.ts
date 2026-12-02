import express from 'express'
import { prisma } from './database.js'

export function createApp() {
  const app = express()

  app.disable('x-powered-by')
  app.use(express.json({ limit: '1mb' }))

  app.get('/api/health', (_request, response) => {
    response.status(200).json({ status: 'ok', service: 'netcontrol-wifi-api' })
  })

  app.get('/api/health/db', async (_request, response) => {
    try {
      await prisma.$queryRaw`SELECT 1`
      response.status(200).json({ status: 'ok', database: 'connected' })
    } catch (error) {
      const errorName = error instanceof Error ? error.name : 'UnknownError'
      console.error(`Database health check failed (${errorName}).`)
      response.status(503).json({ status: 'error', database: 'unavailable' })
    }
  })

  app.get('/api/packages', async (_request, response) => {
    const packages = await prisma.internetPackage.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    })

    response.status(200).json({ packages })
  })

  return app
}
