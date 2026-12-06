import { useEffect, useState, type FormEvent } from 'react'
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Headphones,
  LockKeyhole,
  Phone,
  Printer,
  RefreshCw,
  ShieldCheck,
  SignalHigh,
  Smartphone,
  Sparkles,
  Wifi,
  X,
  Zap,
} from 'lucide-react'
import { apiRequest } from './api'
import CustomerSupport from './CustomerSupport'
import './App.css'

type InternetPlan = {
  id: string
  slug: string
  name: string
  duration: string
  durationSeconds: number
  price: number
  description: string
  popular: boolean
  icon: 'zap' | 'clock' | 'wifi'
}

type PaymentStep = 'confirm' | 'processing' | 'pending' | 'success' | 'failed'
type PlanSort = 'recommended' | 'price' | 'duration'
type PackageResponse = {
  packages: Array<{
    id: string
    slug: string
    name: string
    priceKsh: number
    durationSeconds: number
    description: string
  }>
}
type PaymentResponse = {
  paymentId: string
  status: 'PENDING' | 'VERIFYING' | 'PAID' | 'FAILED'
  amountKsh: number
  packageName: string
  receipt: string | null
  resultDescription: string | null
  expiresAt: string | null
}

function formatDuration(seconds: number) {
  if (seconds % 86400 === 0) {
    const days = seconds / 86400
    return `${days} ${days === 1 ? 'day' : 'days'}`
  }
  if (seconds % 3600 === 0) {
    const hours = seconds / 3600
    return `${hours} ${hours === 1 ? 'hour' : 'hours'}`
  }
  const minutes = Math.max(1, Math.round(seconds / 60))
  return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`
}

function formatPhoneNumber(value: string) {
  const digits = value.replace(/\D/g, '')
  const local = digits.startsWith('254') ? digits.slice(3) : digits.startsWith('0') ? digits.slice(1) : digits
  if (/^[17]\d{8}$/.test(local)) return `+254 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`
  return value.trim()
}

function isValidKenyanPhone(value: string) {
  const digits = value.replace(/\D/g, '')
  const local = digits.startsWith('254') ? digits.slice(3) : digits.startsWith('0') ? digits.slice(1) : digits
  return /^[17]\d{8}$/.test(local)
}

function normalizePhoneInput(value: string) {
  const digits = value.replace(/\D/g, '')
  const local = digits.startsWith('254') ? digits.slice(3) : digits.startsWith('0') ? digits.slice(1) : digits
  return local.slice(0, 9)
}

function PlanIcon({ icon }: { icon: InternetPlan['icon'] }) {
  if (icon === 'zap') return <Zap size={18} strokeWidth={1.8} />
  if (icon === 'clock') return <Clock3 size={18} strokeWidth={1.8} />
  return <Wifi size={18} strokeWidth={1.8} />
}

function toPlan(data: PackageResponse['packages'][number]): InternetPlan {
  return {
    id: data.id,
    slug: data.slug,
    name: data.name,
    duration: formatDuration(data.durationSeconds),
    durationSeconds: data.durationSeconds,
    price: data.priceKsh,
    description: data.description,
    popular: data.slug === 'daily',
    icon: data.durationSeconds <= 1800 ? 'zap' : data.durationSeconds <= 43200 ? 'clock' : 'wifi',
  }
}

function App() {
  const [plans, setPlans] = useState<InternetPlan[]>([])
  const [plansLoading, setPlansLoading] = useState(true)
  const [plansError, setPlansError] = useState('')
  const [selectedPlanId, setSelectedPlanId] = useState('')
  const [planSort, setPlanSort] = useState<PlanSort>('recommended')
  const [phone, setPhone] = useState('')
  const [phoneError, setPhoneError] = useState('')
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [paymentStep, setPaymentStep] = useState<PaymentStep>('confirm')
  const [paymentId, setPaymentId] = useState('')
  const [payment, setPayment] = useState<PaymentResponse | null>(null)
  const [paymentError, setPaymentError] = useState('')
  const [paymentCheckVersion, setPaymentCheckVersion] = useState(0)

  const selectedPlan = plans.find((plan) => plan.id === selectedPlanId)
  const sortedPlans = [...plans].sort((first, second) => {
    if (planSort === 'price') return first.price - second.price || first.durationSeconds - second.durationSeconds
    if (planSort === 'duration') return second.durationSeconds - first.durationSeconds || first.price - second.price
    return 0
  })

  const fetchPackages = () => apiRequest<PackageResponse>('/packages')
    .then((result) => result.packages.map(toPlan))

  const setAvailablePlans = (availablePlans: InternetPlan[]) => {
    setPlans(availablePlans)
    setSelectedPlanId((current) => (
      availablePlans.some((plan) => plan.id === current)
        ? current
        : availablePlans.find((plan) => plan.slug === 'daily')?.id ?? availablePlans[0]?.id ?? ''
    ))
  }

  const loadPackages = async () => {
    setPlansLoading(true)
    setPlansError('')
    try {
      setAvailablePlans(await fetchPackages())
    } catch (error) {
      setPlansError(error instanceof Error ? error.message : 'Packages could not be loaded.')
    } finally {
      setPlansLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    fetchPackages()
      .then((availablePlans) => {
        if (active) setAvailablePlans(availablePlans)
      })
      .catch((error: unknown) => {
        if (active) setPlansError(error instanceof Error ? error.message : 'Packages could not be loaded.')
      })
      .finally(() => {
        if (active) setPlansLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!paymentId || paymentStep !== 'pending') return
    let active = true
    const checkStatus = async () => {
      try {
        const result = await apiRequest<PaymentResponse>(`/payments/${paymentId}`)
        if (!active) return
        setPayment(result)
        setPaymentError('')
        if (result.status === 'PAID') setPaymentStep('success')
        if (result.status === 'FAILED') {
          setPaymentError(result.resultDescription || 'The payment was not completed.')
          setPaymentStep('failed')
        }
      } catch {
        if (active) setPaymentError('We could not refresh the payment status. Keep this window open and try again.')
      }
    }
    void checkStatus()
    const interval = window.setInterval(() => void checkStatus(), 4_000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [paymentId, paymentStep, paymentCheckVersion])

  const handlePurchase = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedPlan) {
      setPhoneError('Choose an available package first.')
      return
    }
    if (!isValidKenyanPhone(phone)) {
      setPhoneError('Enter a valid Kenyan mobile number, such as 0712 345 678.')
      return
    }
    setPhoneError('')
    setPaymentError('')
    setPayment(null)
    setPaymentId('')
    setPaymentStep('confirm')
    setIsDialogOpen(true)
  }

  const beginPayment = async () => {
    if (!selectedPlan) return
    setPaymentError('')
    setPaymentStep('processing')
    try {
      const result = await apiRequest<{
        paymentId: string
        status: 'PENDING'
        message: string
      }>('/payments/mpesa/stk-push', {
        method: 'POST',
        body: { packageId: selectedPlan.id, phoneNumber: phone },
      })
      setPaymentId(result.paymentId)
      setPaymentStep('pending')
    } catch (error) {
      setPaymentError(error instanceof Error ? error.message : 'The M-Pesa prompt could not be sent.')
      setPaymentStep('failed')
    }
  }

  const closeDialog = () => {
    if (paymentStep === 'processing') return
    setIsDialogOpen(false)
    if (paymentStep !== 'pending') {
      setPaymentStep('confirm')
      setPaymentError('')
    }
  }

  const retryPayment = () => {
    setPaymentId('')
    setPayment(null)
    setPaymentError('')
    setPaymentStep('confirm')
  }

  return (
    <div className="portal">
      <header className="topbar">
        <a className="brand" href="/" aria-label="NetControl WiFi home">
          <span className="brand-mark"><img src="/pwa-icon.svg" alt="" /></span>
          <span className="brand-copy">
            <span className="brand-name">netcontrol<span>WiFi</span></span>
            <span className="brand-caption">INTERNET, MADE SIMPLE</span>
          </span>
        </a>
        <div className="header-actions">
          <span className="header-demo"><span className="demo-dot" /> GUEST NETWORK</span>
          <a className="support-link" href="#support">
            <Headphones size={17} />
            <span>Message your WiFi provider</span>
          </a>
        </div>
      </header>

      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <div className="network-pill">
              <span className="network-pill-icon"><SignalHigh size={15} /></span>
              <span>Network ready</span>
              <span className="pill-divider" />
              <strong>NetControl_Guest</strong>
            </div>
            <p className="eyebrow">WELCOME TO NETCONTROL WIFI</p>
            <h1>Your WiFi.<br /><span>On your terms.</span></h1>
            <p className="hero-description">
              Choose a pass, enter your M-Pesa number, and approve the secure payment prompt on your phone.
            </p>
            <div className="hero-benefits">
              <span><Zap size={15} /> Quick plan selection</span>
              <span><ShieldCheck size={15} /> Verified M-Pesa payment</span>
              <span><Smartphone size={15} /> Mobile friendly</span>
            </div>
          </div>
          <aside className="connection-card" aria-label="Network status">
            <div className="connection-card-top">
              <span className="connection-icon"><Wifi size={20} /></span>
              <span className="connection-live"><span className="live-dot" /> READY</span>
            </div>
            <div className="connection-waves" aria-hidden="true"><span /><span /><span /><span /><span /></div>
            <p className="connection-label">AVAILABLE NETWORK</p>
            <h2>NetControl_Guest</h2>
            <div className="connection-meta">
              <span><SignalHigh size={15} /> Guest signal</span>
              <span>2.4 / 5 GHz</span>
            </div>
            <div className="connection-card-footer">
              <span><span className="live-dot" /> Ready to connect</span>
              <span>GUEST WIFI</span>
            </div>
          </aside>
        </section>

        <section className="plans-section" aria-labelledby="plans-heading">
          <div className="section-heading">
            <div>
              <p className="eyebrow">FLEXIBLE PASSES</p>
              <h2 id="plans-heading">Choose your internet package</h2>
              <p className="section-description">Simple pricing, no surprises. Pick the time that works for you.</p>
            </div>
            <div className="plan-controls">
              <label className="plan-sort-control">
                Sort
                <select
                  value={planSort}
                  onChange={(event) => {
                    const value = event.currentTarget.value
                    setPlanSort(value === 'price' || value === 'duration' ? value : 'recommended')
                  }}
                >
                  <option value="recommended">Recommended</option>
                  <option value="price">Lowest price</option>
                  <option value="duration">Longest pass</option>
                </select>
              </label>
              <span className="currency-badge">Prices in <strong>KSh</strong></span>
            </div>
          </div>

          {plansError && (
            <div className="catalog-error" role="alert">
              <span>{plansError}</span>
              <button type="button" onClick={() => void loadPackages()}>Retry</button>
            </div>
          )}
          {plansLoading
            ? <div className="plan-grid" aria-label="Loading packages">{Array.from({ length: 6 }, (_, index) => <div className="plan-skeleton" key={index} />)}</div>
            : (
              <div className="plan-grid" role="list" aria-label="Available WiFi packages">
                {sortedPlans.map((plan) => {
                  const isSelected = selectedPlan?.id === plan.id
                  return (
                    <article className={`plan-card${isSelected ? ' selected' : ''}`} key={plan.id} role="listitem">
                      {plan.popular && <span className="popular-badge"><Sparkles size={12} /> MOST POPULAR</span>}
                      <div className="plan-card-top">
                        <span className={`plan-icon${isSelected ? ' plan-icon-selected' : ''}`}><PlanIcon icon={plan.icon} /></span>
                        <span className="plan-duration">{plan.duration}</span>
                      </div>
                      <h3>{plan.name}</h3>
                      <p className="plan-description">{plan.description}</p>
                      <div className="plan-price"><span>KSh</span> {plan.price.toLocaleString('en-KE')}</div>
                      <button
                        className={`select-plan${isSelected ? ' select-plan-selected' : ''}`}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setSelectedPlanId(plan.id)}
                      >
                        {isSelected ? <><Check size={15} /> Selected</> : <>Choose package <ChevronRight size={16} /></>}
                      </button>
                    </article>
                  )
                })}
                {!plans.length && !plansError && <p className="catalog-empty">No packages are currently available.</p>}
              </div>
            )}
        </section>

        <section className="checkout-section" aria-labelledby="checkout-heading">
          <div className="checkout-intro">
            <span className="checkout-icon"><Phone size={20} /></span>
            <div>
              <p className="eyebrow">SECURE CHECKOUT</p>
              <h2 id="checkout-heading">Pay with M-Pesa</h2>
              <p>Approve the payment prompt sent to your phone.</p>
            </div>
          </div>
          <form className="checkout-form" onSubmit={handlePurchase} noValidate>
            <label htmlFor="phone">M-Pesa phone number</label>
            <div className={`phone-field${phoneError ? ' phone-field-error' : ''}`}>
              <span className="kenya-code"><span aria-hidden="true">🇰🇪</span> +254</span>
              <input
                id="phone"
                name="phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                placeholder="712 345 678"
                value={phone}
                onChange={(event) => {
                  setPhone(normalizePhoneInput(event.target.value))
                  if (phoneError) setPhoneError('')
                }}
                aria-invalid={Boolean(phoneError)}
                aria-describedby={phoneError ? 'phone-error' : 'phone-hint'}
              />
            </div>
            {phoneError
              ? <p className="phone-hint phone-error" id="phone-error">{phoneError}</p>
              : <p className="phone-hint" id="phone-hint">You will review the amount before an M-Pesa prompt is requested.</p>}
            <button className="pay-button" type="submit" disabled={!selectedPlan || plansLoading}>
              <span className="mpesa-mark">M<span>PESA</span></span>
              <span>Review package &amp; pay</span>
              <ArrowRight size={17} />
            </button>
          </form>
          <div className="checkout-footnote">
            <span><LockKeyhole size={14} /> Payment verified server-side</span>
            <span className="footnote-divider" />
            <span><ShieldCheck size={14} /> Your phone number stays private</span>
          </div>
        </section>

        <div id="support"><CustomerSupport /></div>
      </main>

      {!isDialogOpen && paymentStep !== 'confirm' && paymentId && (
        <div className={`payment-status-banner payment-status-${paymentStep}`} role="status">
          <span>{paymentStep === 'pending' ? 'Payment is still being verified.' : paymentStep === 'success' ? 'Your M-Pesa payment was verified.' : paymentError || 'Payment was not completed.'}</span>
          <button type="button" onClick={() => setIsDialogOpen(true)}>View status</button>
        </div>
      )}

      <footer className="footer">
        <a className="footer-brand" href="/"><span className="footer-mark"><img src="/pwa-icon.svg" alt="" /></span> NetControl WiFi</a>
        <span className="footer-slogan">Fast internet. Made simple.</span>
        <span className="footer-right"><a href="/admin">Admin</a><span className="footer-dot" /> © 2026</span>
      </footer>

      {isDialogOpen && selectedPlan && (
        <div className="dialog-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeDialog()
        }}>
          <section className="payment-dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
            {paymentStep !== 'processing' && (
              <button className="dialog-close" type="button" aria-label="Close dialog" onClick={closeDialog}>
                <X size={19} />
              </button>
            )}
            {paymentStep === 'confirm' && (
              <>
                <span className="dialog-mpesa">M<span>PESA</span></span>
                <span className="demo-label">PAYMENT CONFIRMATION</span>
                <h2 id="dialog-title">Review your package</h2>
                <p className="dialog-copy">An M-Pesa payment prompt will be sent to your phone after you confirm.</p>
                <div className="order-summary">
                  <div><span>Package</span><strong>{selectedPlan.name} · {selectedPlan.duration}</strong></div>
                  <div><span>Phone number</span><strong>{formatPhoneNumber(phone)}</strong></div>
                  <div className="order-total"><span>Total</span><strong>KSh {selectedPlan.price.toLocaleString('en-KE')}</strong></div>
                </div>
                <button className="dialog-primary" type="button" onClick={() => void beginPayment()}>
                  Send M-Pesa prompt <ArrowRight size={16} />
                </button>
                <p className="demo-disclaimer"><ShieldCheck size={14} /> Never share your M-Pesa PIN with anyone</p>
              </>
            )}
            {paymentStep === 'processing' && (
              <div className="dialog-state">
                <span className="loading-ring" />
                <span className="demo-label">CONNECTING TO DARAJA</span>
                <h2 id="dialog-title">Sending payment prompt…</h2>
                <p className="dialog-copy">Please wait while Safaricom processes your request.</p>
              </div>
            )}
            {paymentStep === 'pending' && (
              <div className="dialog-state" aria-live="polite">
                <span className="loading-ring" />
                <span className="demo-label">PAYMENT PENDING</span>
                <h2 id="dialog-title">Check your phone</h2>
                <p className="dialog-copy">Enter your M-Pesa PIN on your phone to approve KSh {selectedPlan.price.toLocaleString('en-KE')}. Keep this window open while we verify the result.</p>
                {paymentError && <p className="payment-error" role="alert">{paymentError}</p>}
                <button className="dialog-secondary" type="button" onClick={() => setPaymentCheckVersion((version) => version + 1)}>
                  <RefreshCw size={15} /> Check payment status now
                </button>
              </div>
            )}
            {paymentStep === 'success' && (
              <div className="dialog-state">
                <span className="state-icon success-icon"><CheckCircle2 size={26} /></span>
                <span className="demo-label">PAYMENT VERIFIED</span>
                <h2 id="dialog-title">You’re all set</h2>
                <p className="dialog-copy">KSh {payment?.amountKsh.toLocaleString('en-KE')} for {payment?.packageName} was verified.</p>
                <div className="payment-receipt-brand">
                  <img src="/pwa-icon.svg" alt="" />
                  <span>NETCONTROL WIFI</span>
                  <strong>PAYMENT RECEIPT</strong>
                </div>
                <div className="order-summary">
                  <div className="receipt-id"><span>Payment ID</span><strong>{payment?.paymentId ?? paymentId}</strong></div>
                  {payment?.receipt && <div><span>M-Pesa reference</span><strong>{payment.receipt}</strong></div>}
                  {payment?.expiresAt && <div><span>Package expires</span><strong>{new Date(payment.expiresAt).toLocaleString()}</strong></div>}
                  <div className="order-total"><span>Amount paid</span><strong>KSh {payment?.amountKsh.toLocaleString('en-KE') ?? selectedPlan.price.toLocaleString('en-KE')}</strong></div>
                </div>
                <p className="dialog-copy">Your subscription is recorded. If WiFi does not connect automatically, contact support.</p>
                <div className="payment-receipt-actions">
                  <button className="dialog-secondary" type="button" onClick={() => window.print()}><Printer size={15} /> Print receipt</button>
                  <button className="dialog-primary" type="button" onClick={closeDialog}>Done <Check size={16} /></button>
                </div>
              </div>
            )}
            {paymentStep === 'failed' && (
              <div className="dialog-state">
                <span className="state-icon failed-icon"><X size={25} /></span>
                <span className="demo-label">PAYMENT NOT COMPLETED</span>
                <h2 id="dialog-title">We couldn’t verify payment</h2>
                <p className="dialog-copy">{paymentError || 'No subscription was activated. You can try the payment again.'}</p>
                <div className="simulation-controls">
                  <button className="dialog-primary" type="button" onClick={retryPayment}>Try again <ArrowRight size={16} /></button>
                  <button className="dialog-secondary" type="button" onClick={closeDialog}>Close</button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  )
}

export default App
