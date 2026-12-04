import { createHmac, timingSafeEqual } from 'node:crypto'
import type { Request, RequestHandler } from 'express'

const TOKEN_LIFETIME_SECONDS = 8 * 60 * 60
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

function safeEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left)
  const rightBuffer = Buffer.from(right)
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer)
}

function decodeTotpSecret(secret: string | undefined) {
  if (!secret) return null
  const normalized = secret.toUpperCase().replace(/[\s=-]/g, '')
  if (!/^[A-Z2-7]+$/.test(normalized)) return null

  let bits = 0
  let value = 0
  const bytes: number[] = []
  for (const character of normalized) {
    value = (value << 5) | BASE32_ALPHABET.indexOf(character)
    bits += 5
    if (bits >= 8) {
      bits -= 8
      bytes.push((value >>> bits) & 0xff)
      value &= (1 << bits) - 1
    }
  }

  const decoded = Buffer.from(bytes)
  return decoded.length >= 20 ? decoded : null
}

function signingSecret() {
  const secret = process.env.ADMIN_JWT_SECRET
  if (!secret || secret.length < 32) {
    throw new Error('ADMIN_JWT_SECRET must contain at least 32 characters.')
  }
  return secret
}

export function isAdminConfigured() {
  const username = process.env.ADMIN_USERNAME?.trim()
  return Boolean(
    username
    && process.env.ADMIN_PASSWORD
    && process.env.ADMIN_PASSWORD.length >= 12,
  )
}

export function isAdminMfaConfigured() {
  return Boolean(decodeTotpSecret(process.env.ADMIN_TOTP_SECRET))
}

export function verifyAdminCredentials(username: string, password: string) {
  const expectedUsername = process.env.ADMIN_USERNAME
  const expectedPassword = process.env.ADMIN_PASSWORD
  if (!expectedUsername || !expectedPassword) return false
  return safeEqual(username.trim().toLowerCase(), expectedUsername.trim().toLowerCase())
    && safeEqual(password, expectedPassword)
}

export function verifyAdminTotp(code: string, now = Date.now()) {
  const secret = decodeTotpSecret(process.env.ADMIN_TOTP_SECRET)
  const normalizedCode = code.trim()
  if (!secret || !/^\d{6}$/.test(normalizedCode)) return false

  const currentCounter = Math.floor(now / 30_000)
  let valid = false
  for (const offset of [-1, 0, 1]) {
    const counter = currentCounter + offset
    if (counter < 0) continue

    const counterBytes = Buffer.alloc(8)
    counterBytes.writeBigUInt64BE(BigInt(counter))
    const digest = createHmac('sha1', secret).update(counterBytes).digest()
    const dynamicOffset = digest[digest.length - 1] & 0x0f
    const binary = ((digest[dynamicOffset] & 0x7f) * 0x1000000)
      + (digest[dynamicOffset + 1] * 0x10000)
      + (digest[dynamicOffset + 2] * 0x100)
      + digest[dynamicOffset + 3]
    const expectedCode = String(binary % 1_000_000).padStart(6, '0')
    valid = safeEqual(normalizedCode, expectedCode) || valid
  }

  return valid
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
