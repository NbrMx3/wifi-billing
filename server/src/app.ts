import express from 'express'
import { recordEvent } from './events.js'
import {
  createAdminToken,
  isAdminConfigured,
  isAdminMfaConfigured,
  verifyAdminCredentials,
  verifyAdminTotp,
} from './adminAuth.js'
import adminRoutes from './adminRoutes.js'
import { prisma } from './database.js'
import paymentRoutes from './paymentRoutes.js'
import supportRoutes from './supportRoutes.js'

export function createApp() {
  const app = express()
  const defaultOrigins = ['http://localhost:5173', 'http://127.0.0.1:5173', 'https://wifi-billing-theta.vercel.app']
  const configuredOrigins = (process.env.CLIENT_ORIGIN ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
  const allowedOrigins = new Set([...defaultOrigins, ...configuredOrigins])

  app.disable('x-powered-by')
  app.set('trust proxy', 1)
  app.use((request, response, next) => {
    const origin = request.header('origin')
    if (origin && allowedOrigins.has(origin)) {
      response.setHeader('Access-Control-Allow-Origin', origin)
      response.setHeader('Vary', 'Origin')
    }
    response.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,OPTIONS')
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Support-Ticket')
    if (request.method === 'OPTIONS') {
      response.sendStatus(204)
      return
    }
    next()
  })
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
    try {
      const packages = await prisma.internetPackage.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
      })
      response.status(200).json({ packages })
    } catch (error) {
      const code = typeof error === 'object' && error !== null && 'code' in error
        && typeof error.code === 'string'
        ? error.code
        : 'unknown'
      console.error(`Package catalog query failed (${code}).`)
      response.status(code === 'P2021' ? 503 : 500).json({
        error: code === 'P2021'
          ? 'The package catalog has not been migrated. Run db:migrate and db:seed on the API service.'
          : 'The package catalog is temporarily unavailable.',
      })
    }
  })

  const loginAttempts = new Map<string, { count: number; resetAt: number }>()
  app.post('/api/admin/login', async (request, response) => {
    if (!isAdminConfigured() || !isAdminMfaConfigured()
      || !process.env.ADMIN_JWT_SECRET || process.env.ADMIN_JWT_SECRET.length < 32) {
      response.status(503).json({ error: 'Admin access and authenticator MFA are not configured on the server.' })
      return
    }
    const ip = request.ip ?? 'unknown'
    const now = Date.now()
    const attempt = loginAttempts.get(ip)
    if (attempt && attempt.resetAt > now && attempt.count >= 5) {
      response.status(429).json({ error: 'Too many sign-in attempts. Try again in 15 minutes.' })
      return
    }
    if (!attempt || attempt.resetAt <= now) {
      loginAttempts.set(ip, { count: 0, resetAt: now + 15 * 60 * 1000 })
    }

    const body = typeof request.body === 'object' && request.body !== null
      ? request.body as { username?: unknown; password?: unknown; totpCode?: unknown }
      : {}
    if (typeof body.username !== 'string' || typeof body.password !== 'string'
      || typeof body.totpCode !== 'string'
      || !verifyAdminCredentials(body.username, body.password)
      || !verifyAdminTotp(body.totpCode)) {
      const current = loginAttempts.get(ip)
      if (current) current.count += 1
      await recordEvent('UNKNOWN_ADMIN', 'admin.login_failed', 'admin')
      response.status(401).json({ error: 'Username, password, or authenticator code is incorrect.' })
      return
    }

    loginAttempts.delete(ip)
    const username = process.env.ADMIN_USERNAME?.trim() || body.username.trim()
    const token = createAdminToken(username)
    await recordEvent(username, 'admin.login_succeeded', 'admin')
    response.json({ token, expiresIn: 28800 })
  })

  app.use('/api/admin', adminRoutes)
  app.use('/api/payments', paymentRoutes)
  app.use('/api/support', supportRoutes)

  app.use((error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
    const errorName = error instanceof Error ? error.name : 'UnknownError'
    console.error(`Unhandled API request error (${errorName}).`)
    response.status(500).json({ error: 'The request could not be completed.' })
  })

  return app
}
