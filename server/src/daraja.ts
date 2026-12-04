type DarajaConfiguration = {
  apiBase: string
  consumerKey: string
  consumerSecret: string
  shortcode: string
  passkey: string
  callbackUrl: string
  transactionType: string
}

type JsonRecord = Record<string, unknown>

let tokenCache: { token: string; expiresAt: number } | undefined

function asRecord(value: unknown): JsonRecord | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as JsonRecord
    : null
}

export function resolveDarajaMode(
  environment = process.env.MPESA_ENV,
  liveEnabled = process.env.MPESA_LIVE_ENABLED,
) {
  const mode = environment ?? 'sandbox'
  if (mode !== 'sandbox' && mode !== 'production') {
    throw new Error('MPESA_ENV must be either sandbox or production.')
  }
  if (mode === 'production' && liveEnabled !== 'true') {
    throw new Error('Live M-Pesa payments are disabled; set MPESA_LIVE_ENABLED=true only after approval and testing.')
  }
  return mode
}

function configuration(): DarajaConfiguration {
  const environment = resolveDarajaMode()

  const consumerKey = process.env.MPESA_CONSUMER_KEY
  const consumerSecret = process.env.MPESA_CONSUMER_SECRET
  const shortcode = process.env.MPESA_SHORTCODE
  const passkey = process.env.MPESA_PASSKEY
  const callbackUrl = process.env.MPESA_CALLBACK_URL
  if (!consumerKey || !consumerSecret || !shortcode || !passkey || !callbackUrl) {
    throw new Error('Daraja is not configured. Set all MPESA_* environment variables.')
  }

  const parsedCallback = new URL(callbackUrl)
  if (environment === 'production' && parsedCallback.protocol !== 'https:') {
    throw new Error('Production MPESA_CALLBACK_URL must use HTTPS.')
  }

  return {
    apiBase: environment === 'production'
      ? 'https://api.safaricom.co.ke'
      : 'https://sandbox.safaricom.co.ke',
    consumerKey,
    consumerSecret,
    shortcode,
    passkey,
    callbackUrl,
    transactionType: process.env.MPESA_TRANSACTION_TYPE ?? 'CustomerPayBillOnline',
  }
}

async function responseJson(response: Response) {
  let value: unknown
  try {
    value = await response.json()
  } catch {
    throw new Error('Daraja returned an unreadable response.')
  }
  const data = asRecord(value)
  if (!data) throw new Error('Daraja returned an invalid response.')
  if (!response.ok) {
    const description = typeof data.errorMessage === 'string'
      ? data.errorMessage
      : `HTTP ${response.status}`
    throw new Error(`Daraja request failed: ${description}`)
  }
  return data
}

async function accessToken(config: DarajaConfiguration) {
  if (tokenCache && tokenCache.expiresAt > Date.now() + 30_000) {
    return tokenCache.token
  }

  const credentials = Buffer.from(`${config.consumerKey}:${config.consumerSecret}`).toString('base64')
  const response = await fetch(
    `${config.apiBase}/oauth/v1/generate?grant_type=client_credentials`,
    {
      headers: { Authorization: `Basic ${credentials}` },
      signal: AbortSignal.timeout(10_000),
    },
  )
  const data = await responseJson(response)
  if (typeof data.access_token !== 'string') {
    throw new Error('Daraja did not return an access token.')
  }
  const expiresIn = Number(data.expires_in)
  tokenCache = {
    token: data.access_token,
    expiresAt: Date.now() + (Number.isFinite(expiresIn) ? expiresIn : 3600) * 1000,
  }
  return tokenCache.token
}

function timestamp() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Nairobi',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date())
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${values.year}${values.month}${values.day}${values.hour}${values.minute}${values.second}`
}

export function normalizeKenyanPhone(value: string) {
  const digits = value.replace(/\D/g, '')
  const local = digits.startsWith('254') ? digits.slice(3) : digits.startsWith('0') ? digits.slice(1) : digits
  if (!/^[17]\d{8}$/.test(local)) {
    throw new Error('Enter a valid Kenyan mobile number.')
  }
  return `254${local}`
}

function stkPassword(config: DarajaConfiguration, requestTimestamp: string) {
  return Buffer.from(`${config.shortcode}${config.passkey}${requestTimestamp}`).toString('base64')
}

export async function initiateStkPush(input: {
  phoneNumber: string
  amountKsh: number
  accountReference: string
  description: string
}) {
  const config = configuration()
  const requestTimestamp = timestamp()
  const token = await accessToken(config)
  const response = await fetch(`${config.apiBase}/mpesa/stkpush/v1/processrequest`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({
      BusinessShortCode: config.shortcode,
      Password: stkPassword(config, requestTimestamp),
      Timestamp: requestTimestamp,
      TransactionType: config.transactionType,
      Amount: input.amountKsh,
      PartyA: input.phoneNumber,
      PartyB: config.shortcode,
      PhoneNumber: input.phoneNumber,
      CallBackURL: config.callbackUrl,
      AccountReference: input.accountReference,
      TransactionDesc: input.description.slice(0, 40),
    }),
  })
  const data = await responseJson(response)
  if (data.ResponseCode !== '0'
    || typeof data.CheckoutRequestID !== 'string'
    || typeof data.MerchantRequestID !== 'string') {
    const description = typeof data.ResponseDescription === 'string'
      ? data.ResponseDescription
      : 'Daraja did not accept the payment request.'
    throw new Error(description)
  }
  return {
    checkoutRequestId: data.CheckoutRequestID,
    merchantRequestId: data.MerchantRequestID,
    customerMessage: typeof data.CustomerMessage === 'string' ? data.CustomerMessage : undefined,
  }
}

export async function queryStkPush(checkoutRequestId: string) {
  const config = configuration()
  const requestTimestamp = timestamp()
  const token = await accessToken(config)
  const response = await fetch(`${config.apiBase}/mpesa/stkpushquery/v1/query`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({
      BusinessShortCode: config.shortcode,
      Password: stkPassword(config, requestTimestamp),
      Timestamp: requestTimestamp,
      CheckoutRequestID: checkoutRequestId,
    }),
  })
  return responseJson(response)
}
