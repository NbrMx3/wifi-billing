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
  ShieldCheck,
  SignalHigh,
  Smartphone,
  Sparkles,
  Wifi,
  X,
  Zap,
} from 'lucide-react'
import './App.css'

type InternetPlan = {
  id: string
  name: string
  duration: string
  price: number
  description: string
  popular?: boolean
  icon: 'zap' | 'clock' | 'wifi'
}

type PaymentStep = 'confirm' | 'processing' | 'pending' | 'success' | 'failed'

const plans: InternetPlan[] = [
  { id: 'quick-30', name: 'Quick 30', duration: '30 minutes', price: 5, description: 'A quick browse', icon: 'zap' },
  { id: 'starter-2h', name: 'Starter 2H', duration: '2 hours', price: 10, description: 'Your everyday essentials', icon: 'clock' },
  { id: 'standard-6h', name: 'Standard 6H', duration: '6 hours', price: 15, description: 'More time to get things done', icon: 'clock' },
  { id: 'half-day', name: 'Half Day', duration: '12 hours', price: 19, description: 'Stay connected all day', icon: 'wifi' },
  { id: 'daily', name: 'Daily', duration: '24 hours', price: 30, description: 'A full day of fast WiFi', icon: 'wifi', popular: true },
  { id: 'two-days', name: 'Two Days', duration: '48 hours', price: 50, description: 'A little more room to roam', icon: 'wifi' },
  { id: 'mini-week', name: 'Mini Week', duration: '4 days', price: 120, description: 'Great for a longer stay', icon: 'clock' },
  { id: 'weekly', name: 'Weekly', duration: '7 days', price: 150, description: 'Your week, uninterrupted', icon: 'wifi' },
  { id: 'monthly', name: 'Monthly', duration: '30 days', price: 600, description: 'Best value for the month', icon: 'wifi' },
]

function PlanIcon({ icon }: { icon: InternetPlan['icon'] }) {
  if (icon === 'zap') return <Zap size={18} strokeWidth={1.8} />
  if (icon === 'clock') return <Clock3 size={18} strokeWidth={1.8} />
  return <Wifi size={18} strokeWidth={1.8} />
}

function formatPhoneNumber(value: string) {
  const digits = value.replace(/\D/g, '')
  if (/^0[17]\d{8}$/.test(digits)) return `+254 ${digits.slice(1, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`
  if (/^[17]\d{8}$/.test(digits)) return `+254 ${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`
  if (/^254[17]\d{8}$/.test(digits)) return `+${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6, 9)} ${digits.slice(9)}`
  return value.trim()
}

function isValidKenyanPhone(value: string) {
  return /^(?:(?:\+?254)|0)?[17]\d{8}$/.test(value.replace(/[\s()-]/g, ''))
}

function normalizePhoneInput(value: string) {
  const digits = value.replace(/\D/g, '')
  const localNumber = digits.startsWith('254')
    ? digits.slice(3)
    : digits.startsWith('0')
      ? digits.slice(1)
      : digits
  return localNumber.slice(0, 9)
}

function App() {
  const [selectedPlanId, setSelectedPlanId] = useState('daily')
  const [phone, setPhone] = useState('')
  const [phoneError, setPhoneError] = useState('')
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [paymentStep, setPaymentStep] = useState<PaymentStep>('confirm')

  const selectedPlan = plans.find((plan) => plan.id === selectedPlanId) ?? plans[4]

  useEffect(() => {
    if (paymentStep !== 'processing') return

    const timer = window.setTimeout(() => setPaymentStep('pending'), 1100)
    return () => window.clearTimeout(timer)
  }, [paymentStep])

  useEffect(() => {
    if (!isDialogOpen) return

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && paymentStep !== 'processing') setIsDialogOpen(false)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isDialogOpen, paymentStep])

  const handlePurchase = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!isValidKenyanPhone(phone)) {
      setPhoneError('Enter a valid Kenyan mobile number, such as 0712 345 678.')
      return
    }

    setPhoneError('')
    setPaymentStep('confirm')
    setIsDialogOpen(true)
  }

  const closeDialog = () => {
    if (paymentStep === 'processing') return
    setIsDialogOpen(false)
    setPaymentStep('confirm')
  }

  const beginDemoPayment = () => setPaymentStep('processing')

  return (
    <div className="portal">
      <header className="topbar">
        <a className="brand" href="#" aria-label="NetControl WiFi home">
          <span className="brand-mark"><Wifi size={21} strokeWidth={2.2} /></span>
          <span className="brand-copy">
            <span className="brand-name">netcontrol<span>WiFi</span></span>
            <span className="brand-caption">INTERNET, MADE SIMPLE</span>
          </span>
        </a>
        <div className="header-actions">
          <span className="header-demo"><span className="demo-dot" /> DEMO NETWORK</span>
          <span className="support-link">
            <Headphones size={17} />
            <span>Need help? Contact your WiFi provider</span>
          </span>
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
              Pick a pass that fits your day and preview a simple M-Pesa-style checkout. No real payment is made.
            </p>
            <div className="hero-benefits">
              <span><Zap size={15} /> Quick plan selection</span>
              <span><ShieldCheck size={15} /> Demo checkout</span>
              <span><Smartphone size={15} /> Mobile friendly</span>
            </div>
          </div>
          <aside className="connection-card" aria-label="Network preview">
            <div className="connection-card-top">
              <span className="connection-icon"><Wifi size={20} /></span>
              <span className="connection-live"><span className="live-dot" /> READY</span>
            </div>
            <div className="connection-waves" aria-hidden="true">
              <span /><span /><span /><span /><span />
            </div>
            <p className="connection-label">AVAILABLE NETWORK</p>
            <h2>NetControl_Guest</h2>
            <div className="connection-meta">
              <span><SignalHigh size={15} /> Demo signal</span>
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
            <span className="currency-badge">Prices in <strong>KSh</strong></span>
          </div>

          <div className="plan-grid" role="list" aria-label="Available WiFi packages">
            {plans.map((plan) => {
              const isSelected = selectedPlan.id === plan.id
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
          </div>
        </section>

        <section className="checkout-section" aria-labelledby="checkout-heading">
          <div className="checkout-intro">
            <span className="checkout-icon"><Phone size={20} /></span>
            <div>
              <p className="eyebrow">ONE QUICK STEP</p>
              <h2 id="checkout-heading">Get connected</h2>
              <p>Enter your M-Pesa number to continue.</p>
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
              : <p className="phone-hint" id="phone-hint">A demo payment prompt will be shown. No real payment is made.</p>}
            <button className="pay-button" type="submit">
              <span className="mpesa-mark">M<span>PESA</span></span>
              <span>Continue with M-Pesa</span>
              <ArrowRight size={17} />
            </button>
          </form>
          <div className="checkout-footnote">
            <span><LockKeyhole size={14} /> Demo checkout · no real charge</span>
            <span className="footnote-divider" />
            <span><ShieldCheck size={14} /> Your number stays private</span>
          </div>
        </section>
      </main>

      <footer className="footer">
        <a className="footer-brand" href="#"><span className="footer-mark"><Wifi size={14} /></span> NetControl WiFi</a>
        <span className="footer-slogan">Fast internet. Made simple.</span>
        <span className="footer-right">Prototype preview <span className="footer-dot" /> © 2026</span>
      </footer>

      {isDialogOpen && (
        <div
          className="dialog-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeDialog()
          }}
        >
          <section className="payment-dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
            {paymentStep !== 'processing' && (
              <button className="dialog-close" type="button" aria-label="Close dialog" onClick={closeDialog}>
                <X size={19} />
              </button>
            )}

            {paymentStep === 'confirm' && (
              <>
                <span className="dialog-mpesa">M<span>PESA</span></span>
                <span className="demo-label">DEMO CHECKOUT</span>
                <h2 id="dialog-title">Review your package</h2>
                <p className="dialog-copy">This is a prototype. No M-Pesa request or real charge will be made.</p>
                <div className="order-summary">
                  <div><span>Package</span><strong>{selectedPlan.name} · {selectedPlan.duration}</strong></div>
                  <div><span>Phone number</span><strong>{formatPhoneNumber(phone)}</strong></div>
                  <div className="order-total"><span>Total</span><strong>KSh {selectedPlan.price.toLocaleString('en-KE')}</strong></div>
                </div>
                <button className="dialog-primary" type="button" onClick={beginDemoPayment}>
                  Simulate payment prompt <ArrowRight size={16} />
                </button>
                <p className="demo-disclaimer"><ShieldCheck size={14} /> Demo only · no internet access is activated</p>
              </>
            )}

            {paymentStep === 'processing' && (
              <div className="dialog-state">
                <span className="loading-ring" />
                <span className="demo-label">DEMO CHECKOUT</span>
                <h2 id="dialog-title">Preparing demo prompt…</h2>
                <p className="dialog-copy">This is a local preview only. Nothing is being sent to Safaricom.</p>
              </div>
            )}

            {paymentStep === 'pending' && (
              <>
                <span className="state-icon pending-icon"><Smartphone size={24} /></span>
                <span className="demo-label">SIMULATED PAYMENT</span>
                <h2 id="dialog-title">Demo prompt ready</h2>
                <p className="dialog-copy">In a live system, an M-Pesa prompt would be sent to <strong>{formatPhoneNumber(phone)}</strong>. This preview does not contact Safaricom.</p>
                <div className="simulation-controls">
                  <button className="dialog-primary" type="button" onClick={() => setPaymentStep('success')}>
                    Preview success state <CheckCircle2 size={16} />
                  </button>
                  <button className="dialog-secondary" type="button" onClick={() => setPaymentStep('failed')}>
                    Preview failure state
                  </button>
                </div>
              </>
            )}

            {paymentStep === 'success' && (
              <div className="dialog-state">
                <span className="state-icon success-icon"><CheckCircle2 size={26} /></span>
                <span className="demo-label">SIMULATED ONLY</span>
                <h2 id="dialog-title">Success preview</h2>
                <p className="dialog-copy">This is a simulated success screen. No payment was verified and no subscription or internet access was activated.</p>
                <button className="dialog-primary" type="button" onClick={closeDialog}>Done <Check size={16} /></button>
              </div>
            )}

            {paymentStep === 'failed' && (
              <div className="dialog-state">
                <span className="state-icon failed-icon"><X size={25} /></span>
                <span className="demo-label">SIMULATED ONLY</span>
                <h2 id="dialog-title">Payment not completed</h2>
                <p className="dialog-copy">This is a simulated failure. No payment was attempted and no charge was made.</p>
                <div className="simulation-controls">
                  <button className="dialog-primary" type="button" onClick={() => setPaymentStep('confirm')}>Try again <ArrowRight size={16} /></button>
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
