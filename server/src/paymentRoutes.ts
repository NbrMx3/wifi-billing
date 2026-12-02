import { Router } from 'express'
import { normalizeKenyanPhone, initiateStkPush, queryStkPush } from './daraja.js'
import { recordEvent } from './events.js'
import { prisma } from './database.js'

type JsonRecord = Record<string, unknown>

const router = Router()
const verificationAttempts = new Map<string, number>()
const paymentRequestTimes = new Map<string, number>()

function asRecord(value: unknown): JsonRecord | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as JsonRecord
    : null
}

function resultCode(value: unknown) {
  return String(value)
}

function callbackValue(items: unknown, name: string) {
  if (!Array.isArray(items)) return undefined
  for (const item of items) {
    const record = asRecord(item)
    if (record?.Name === name) return record.Value
  }
  return undefined
}

async function completeVerifiedPayment(paymentId: string) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { internetPackage: true },
  })
  if (!payment || payment.status !== 'VERIFYING' || !payment.checkoutRequestId) return

  const lastAttempt = verificationAttempts.get(payment.id) ?? 0
  if (Date.now() - lastAttempt < 4_000) return
  verificationAttempts.set(payment.id, Date.now())

  const status = await queryStkPush(payment.checkoutRequestId)
  if (resultCode(status.ResultCode) !== '0') return

  await prisma.$transaction(async (transaction) => {
    const current = await transaction.payment.findUnique({
      where: { id: payment.id },
    })
    if (!current || current.status !== 'VERIFYING') return

    const now = new Date()
    await transaction.payment.update({
      where: { id: payment.id },
      data: {
        status: 'PAID',
        resultCode: '0',
        resultDescription: 'Payment verified by Daraja.',
      },
    })
    await transaction.subscription.upsert({
      where: { paymentId: payment.id },
      create: {
        paymentId: payment.id,
        internetPackageId: payment.internetPackageId,
        phoneNumber: payment.phoneNumber,
        status: 'ACTIVE',
        startsAt: now,
        expiresAt: new Date(now.getTime() + payment.durationSeconds * 1000),
      },
      update: {},
    })
    await transaction.systemEvent.create({
      data: {
        actor: 'SYSTEM',
        eventType: 'payment.verified',
        entityType: 'payment',
        entityId: payment.id,
        details: { amountKsh: payment.amountKsh, packageId: payment.internetPackageId },
      },
    })
  })
}

router.post('/mpesa/stk-push', async (request, response) => {
  const body = asRecord(request.body)
  if (typeof body?.packageId !== 'string' || typeof body.phoneNumber !== 'string') {
    response.status(400).json({ error: 'Select a package and enter a phone number.' })
    return
  }

  let phoneNumber: string
  try {
    phoneNumber = normalizeKenyanPhone(body.phoneNumber)
  } catch (error) {
    response.status(400).json({ error: error instanceof Error ? error.message : 'Invalid phone number.' })
    return
  }

  const internetPackage = await prisma.internetPackage.findFirst({
    where: { id: body.packageId, isActive: true },
  })
  if (!internetPackage) {
    response.status(404).json({ error: 'That internet package is no longer available.' })
    return
  }

  const rateKey = `${request.ip ?? 'unknown'}:${phoneNumber}`
  const now = Date.now()
  const lastRequest = paymentRequestTimes.get(rateKey) ?? 0
  if (now - lastRequest < 30_000) {
    response.status(429).json({ error: 'Please wait 30 seconds before requesting another payment prompt.' })
    return
  }
  if (paymentRequestTimes.size > 5_000) {
    for (const [key, time] of paymentRequestTimes) {
      if (now - time > 10 * 60_000) paymentRequestTimes.delete(key)
    }
  }
  paymentRequestTimes.set(rateKey, now)

  const recentPendingPayment = await prisma.payment.findFirst({
    where: {
      phoneNumber,
      status: { in: ['PENDING', 'VERIFYING'] },
      createdAt: { gte: new Date(now - 2 * 60_000) },
    },
    orderBy: { createdAt: 'desc' },
  })
  if (recentPendingPayment) {
    response.status(202).json({
      paymentId: recentPendingPayment.id,
      status: recentPendingPayment.status,
      message: 'A recent payment is still pending. Approve or dismiss that prompt before retrying.',
    })
    return
  }

  const payment = await prisma.payment.create({
    data: {
      internetPackageId: internetPackage.id,
      phoneNumber,
      amountKsh: internetPackage.priceKsh,
      durationSeconds: internetPackage.durationSeconds,
    },
  })

  await recordEvent('CUSTOMER', 'payment.requested', 'payment', payment.id, {
    packageId: internetPackage.id,
    amountKsh: internetPackage.priceKsh,
  })

  try {
    const result = await initiateStkPush({
      phoneNumber,
      amountKsh: internetPackage.priceKsh,
      accountReference: `NC-${payment.id.slice(0, 8)}`,
      description: internetPackage.name,
    })

    await prisma.payment.update({
      where: { id: payment.id },
      data: {
        checkoutRequestId: result.checkoutRequestId,
        merchantRequestId: result.merchantRequestId,
      },
    })
    await recordEvent('SYSTEM', 'payment.prompt_sent', 'payment', payment.id, {
      packageId: internetPackage.id,
    })
    response.status(202).json({
      paymentId: payment.id,
      status: 'PENDING',
      message: result.customerMessage ?? 'Check your phone and enter your M-Pesa PIN to approve.',
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Daraja could not start the payment.'
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: 'FAILED', resultDescription: message },
    })
    await recordEvent('SYSTEM', 'payment.prompt_failed', 'payment', payment.id, {
      reason: message.slice(0, 160),
    })
    response.status(502).json({ error: message })
  }
})

router.post('/mpesa/callback', async (request, response) => {
  const root = asRecord(request.body)
  const body = asRecord(root?.Body)
  const callback = asRecord(body?.stkCallback)
  if (!callback || typeof callback.CheckoutRequestID !== 'string') {
    response.status(400).json({ error: 'Invalid Daraja callback.' })
    return
  }

  const payment = await prisma.payment.findUnique({
    where: { checkoutRequestId: callback.CheckoutRequestID },
  })
  if (!payment) {
    await recordEvent('SYSTEM', 'payment.callback_unmatched', 'payment', undefined, {
      checkoutRequestId: callback.CheckoutRequestID,
    })
    response.status(200).json({ ResultCode: 0, ResultDesc: 'Callback received.' })
    return
  }
  if (payment.status === 'PAID' || payment.status === 'FAILED') {
    response.status(200).json({ ResultCode: 0, ResultDesc: 'Callback already processed.' })
    return
  }

  const callbackCode = resultCode(callback.ResultCode)
  if (callbackCode !== '0') {
    const description = typeof callback.ResultDesc === 'string'
      ? callback.ResultDesc
      : 'The customer did not complete the payment.'
    const updated = await prisma.payment.updateMany({
      where: { id: payment.id, status: { in: ['PENDING', 'VERIFYING'] } },
      data: { status: 'FAILED', resultCode: callbackCode, resultDescription: description.slice(0, 240) },
    })
    if (updated.count) {
      await recordEvent('SYSTEM', 'payment.failed', 'payment', payment.id, { resultCode: callbackCode })
    }
    response.status(200).json({ ResultCode: 0, ResultDesc: 'Callback received.' })
    return
  }

  const metadata = asRecord(callback.CallbackMetadata)
  const callbackAmount = callbackValue(metadata?.Item, 'Amount')
  const callbackPhone = callbackValue(metadata?.Item, 'PhoneNumber')
  let normalizedCallbackPhone = ''
  try {
    normalizedCallbackPhone = normalizeKenyanPhone(String(callbackPhone ?? ''))
  } catch {
    normalizedCallbackPhone = ''
  }
  if (Number(callbackAmount) !== payment.amountKsh || normalizedCallbackPhone !== payment.phoneNumber) {
    await prisma.payment.updateMany({
      where: { id: payment.id, status: { in: ['PENDING', 'VERIFYING'] } },
      data: { status: 'FAILED', resultCode: 'CALLBACK_MISMATCH', resultDescription: 'Callback details did not match the payment request.' },
    })
    await recordEvent('SYSTEM', 'payment.callback_mismatch', 'payment', payment.id)
    response.status(200).json({ ResultCode: 0, ResultDesc: 'Callback received for verification.' })
    return
  }

  const receipt = callbackValue(metadata?.Item, 'MpesaReceiptNumber')
  const updated = await prisma.payment.updateMany({
    where: { id: payment.id, status: 'PENDING' },
    data: {
      status: 'VERIFYING',
      resultCode: '0',
      resultDescription: 'Callback received; verifying with Daraja.',
      mpesaReceiptNumber: typeof receipt === 'string' ? receipt : undefined,
    },
  })
  if (updated.count) {
    await recordEvent('SYSTEM', 'payment.callback_received', 'payment', payment.id)
  }
  response.status(200).json({ ResultCode: 0, ResultDesc: 'Callback accepted.' })

  setTimeout(() => {
    void completeVerifiedPayment(payment.id).catch(() => {
      console.error('Daraja payment verification is pending; it will be retried by the customer status check.')
    })
  }, 2_000).unref()
})

router.get('/:paymentId', async (request, response) => {
  const paymentId = request.params.paymentId
  if (!/^[0-9a-f-]{36}$/i.test(paymentId)) {
    response.status(400).json({ error: 'Invalid payment reference.' })
    return
  }
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { internetPackage: true, subscription: true },
  })
  if (!payment) {
    response.status(404).json({ error: 'Payment not found.' })
    return
  }

  if (payment.status === 'VERIFYING') {
    try {
      await completeVerifiedPayment(payment.id)
    } catch {
      console.error('Daraja payment verification is still pending.')
    }
  }

  const currentPayment = await prisma.payment.findUnique({
    where: { id: payment.id },
    include: { internetPackage: true, subscription: true },
  })
  if (!currentPayment) {
    response.status(404).json({ error: 'Payment not found.' })
    return
  }
  response.status(200).json({
    paymentId: currentPayment.id,
    status: currentPayment.status,
    amountKsh: currentPayment.amountKsh,
    packageName: currentPayment.internetPackage.name,
    receipt: currentPayment.mpesaReceiptNumber,
    resultDescription: currentPayment.resultDescription,
    expiresAt: currentPayment.subscription?.expiresAt ?? null,
  })
})

export default router
