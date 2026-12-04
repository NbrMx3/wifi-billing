import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isAdminMfaConfigured, verifyAdminTotp } from '../src/adminAuth.js'

const RFC_TOTP_SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'

test('accepts a valid TOTP code within the adjacent time-step window', () => {
  const previousSecret = process.env.ADMIN_TOTP_SECRET
  process.env.ADMIN_TOTP_SECRET = RFC_TOTP_SECRET

  try {
    assert.equal(isAdminMfaConfigured(), true)
    assert.equal(verifyAdminTotp('287082', 59_000), true)
    assert.equal(verifyAdminTotp(' 287082 ', 59_000), true)
    assert.equal(verifyAdminTotp('287082', 120_000), false)
    assert.equal(verifyAdminTotp('000000', 59_000), false)
  } finally {
    if (previousSecret === undefined) delete process.env.ADMIN_TOTP_SECRET
    else process.env.ADMIN_TOTP_SECRET = previousSecret
  }
})

test('rejects an invalid or too-short TOTP secret', () => {
  const previousSecret = process.env.ADMIN_TOTP_SECRET
  process.env.ADMIN_TOTP_SECRET = 'NOT-A-VALID-TOTP-SECRET'

  try {
    assert.equal(isAdminMfaConfigured(), false)
    assert.equal(verifyAdminTotp('287082', 59_000), false)
  } finally {
    if (previousSecret === undefined) delete process.env.ADMIN_TOTP_SECRET
    else process.env.ADMIN_TOTP_SECRET = previousSecret
  }
})
