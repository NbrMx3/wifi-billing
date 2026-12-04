import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resolveDarajaMode } from '../src/daraja.js'

test('defaults Daraja to sandbox and blocks live mode without explicit opt-in', () => {
  assert.equal(resolveDarajaMode(undefined, undefined), 'sandbox')
  assert.equal(resolveDarajaMode('sandbox', 'true'), 'sandbox')
  assert.throws(
    () => resolveDarajaMode('production', 'false'),
    /MPESA_LIVE_ENABLED=true/,
  )
  assert.equal(resolveDarajaMode('production', 'true'), 'production')
})
