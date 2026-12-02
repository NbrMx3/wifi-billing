import { createHmac, timingSafeEqual } from 'node:crypto'
import type { Request, RequestHandler } from 'express'

const TOKEN_LIFETIME_SECONDS = 8 * 60 * 60

function safeEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left)
  const rightBuffer = Buffer.from(right)
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer)
}

function signingSecret() {
  const secret = process.env.ADMIN_JWT_SECRET
  if (!secret || secret.length < 32) {
    throw new Error('ADMIN_JWT_SECRET must contain at least 32 characters.')
  }
  return secret
}

export function isAdminConfigured() {
  return Boolean(
    process.env.ADMIN_USERNAME
    && process.env.ADMIN_PASSWORD
    && process.env.ADMIN_PASSWORD.length >= 12,
  )
}

export function verifyAdminCredentials(username: string, password: string) {
  const expectedUsername = process.env.ADMIN_USERNAME
  const expectedPassword = process.env.ADMIN_PASSWORD
  if (!expectedUsername || !expectedPassword) return false
  return safeEqual(username.trim().toLowerCase(), expectedUsername.trim().toLowerCase())
    && safeEqual(password, expectedPassword)
}

export function createAdminToken(username: string) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')
  const payload = Buffer.from(JSON.stringify({
    sub: username,
    exp: Math.floor(Date.now() / 1000) + TOKEN_LIFETIME_SECONDS,
  })).toString('base64url')
  const input = `${header}.${payload}`
  const signature = createHmac('sha256', signingSecret()).update(input).digest('base64url')
  return `${input}.${signature}`
}

function getToken(request: Request) {
  const authorization = request.header('authorization')
  if (!authorization?.startsWith('Bearer ')) return null
  return authorization.slice(7)
}

function isValidToken(token: string) {
  const [header, payload, signature, extra] = token.split('.')
  if (!header || !payload || !signature || extra) return false
  const input = `${header}.${payload}`
  const expected = createHmac('sha256', signingSecret()).update(input).digest()
  const actual = Buffer.from(signature, 'base64url')
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return false

  try {
    const claims: unknown = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    if (typeof claims !== 'object' || claims === null) return false
    const values = claims as { sub?: unknown; exp?: unknown }
    return typeof values.sub === 'string'
      && typeof values.exp === 'number'
      && values.exp > Math.floor(Date.now() / 1000)
  } catch {
    return false
  }
}

export const requireAdmin: RequestHandler = (request, response, next) => {
  try {
    const token = getToken(request)
    if (!token || !isValidToken(token)) {
      response.status(401).json({ error: 'Admin sign-in is required.' })
      return
    }
    next()
  } catch (error) {
    next(error)
  }
}
