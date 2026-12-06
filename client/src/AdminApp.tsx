import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import {
  Activity,
  ArrowUpRight,
  Boxes,
  Check,
  ChevronRight,
  CircleDollarSign,
  Clock3,
  Download,
  Headphones,
  LayoutDashboard,
  LogOut,
  MessageSquareText,
  PackagePlus,
  RefreshCw,
  Search,
  Send,
  X,
} from 'lucide-react'
import { apiRequest } from './api'
import './AdminApp.css'

type AdminTab = 'overview' | 'packages' | 'subscriptions' | 'payments' | 'events' | 'support'
type PackageRecord = {
  id: string
  slug: string
  name: string
  description: string
  priceKsh: number
  durationSeconds: number
  isActive: boolean
  sortOrder: number
}
type SubscriptionRecord = {
  id: string
  phoneNumber: string
  status: 'ACTIVE' | 'EXPIRED' | 'CANCELLED'
  expiresAt: string
  internetPackageId: string
  internetPackage: { id: string; name: string; priceKsh: number }
  payment: { mpesaReceiptNumber: string | null; amountKsh: number } | null
}
type PaymentRecord = {
  id: string
  phoneNumber: string
  amountKsh: number
  status: string
  mpesaReceiptNumber: string | null
  resultDescription: string | null
  createdAt: string
  internetPackage: { name: string }
}
type EventRecord = {
  id: string
  actor: string
  eventType: string
  entityType: string
  entityId: string | null
  details: unknown
  createdAt: string
}
type ConversationRecord = {
  id: string
  subject: string
  status: 'OPEN' | 'CLOSED'
  lastMessageAt: string
  _count: { messages: number }
  messages: Array<{ body: string; sender: string; createdAt: string }>
}
type SupportMessage = {
  id: string
  body: string
  sender: 'CUSTOMER' | 'ADMIN'
  createdAt: string
}
type Summary = {
  activePackages: number
  activeSubscriptions: number
  openConversations: number
  pendingPayments: number
  revenueKsh: number
}

const navigation: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'packages', label: 'Packages', icon: Boxes },
  { id: 'subscriptions', label: 'Subscriptions', icon: Clock3 },
  { id: 'payments', label: 'Payments', icon: CircleDollarSign },
  { id: 'events', label: 'System events', icon: Activity },
  { id: 'support', label: 'Support inbox', icon: MessageSquareText },
]

function formatDuration(seconds: number) {
  if (seconds % 86400 === 0) return `${seconds / 86400} days`
  if (seconds % 3600 === 0) return `${seconds / 3600} hours`
  return `${Math.round(seconds / 60)} minutes`
}

function localDateInput(date: string) {
  const value = new Date(date)
  value.setMinutes(value.getMinutes() - value.getTimezoneOffset())
  return value.toISOString().slice(0, 16)
}

function csvCell(value: string | number | null) {
  const text = value === null ? '' : String(value)
  const safeText = /^[\t\r ]*[=+\-@]/.test(text) ? `'${text}` : text
  return `"${safeText.replace(/"/g, '""')}"`
}

function AdminApp() {
  const [token, setToken] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [totpCode, setTotpCode] = useState('')
  const [loginError, setLoginError] = useState('')
  const [activeTab, setActiveTab] = useState<AdminTab>('overview')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [summary, setSummary] = useState<Summary | null>(null)
  const [packages, setPackages] = useState<PackageRecord[]>([])
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([])
  const [payments, setPayments] = useState<PaymentRecord[]>([])
  const [events, setEvents] = useState<EventRecord[]>([])
  const [eventCursor, setEventCursor] = useState<string | null>(null)
  const [conversations, setConversations] = useState<ConversationRecord[]>([])
  const [selectedConversation, setSelectedConversation] = useState('')
  const [messages, setMessages] = useState<SupportMessage[]>([])
  const [reply, setReply] = useState('')
  const [search, setSearch] = useState('')
  const [supportSearch, setSupportSearch] = useState('')
  const [editingPackage, setEditingPackage] = useState<PackageRecord | null>(null)
  const [packageForm, setPackageForm] = useState({
    name: '',
    slug: '',
    description: '',
    priceKsh: '',
    durationSeconds: '',
    isActive: true,
  })

  const request = useCallback(<T,>(path: string, options: {
    method?: 'GET' | 'POST' | 'PATCH'
    body?: unknown
  } = {}) => (
    apiRequest<T>(path, { ...options, token })
  ), [token])

  const loadData = useCallback(async (authToken = token) => {
    if (!authToken) return
    setLoading(true)
    setError('')
    try {
      const loadRequest = <T,>(path: string) => apiRequest<T>(path, { token: authToken })
      const [summaryResult, packageResult, subscriptionResult, paymentResult, eventResult, conversationResult] = await Promise.all([
        loadRequest<Summary>('/admin/summary'),
        loadRequest<{ packages: PackageRecord[] }>('/admin/packages'),
        loadRequest<{ subscriptions: SubscriptionRecord[] }>('/admin/subscriptions'),
        loadRequest<{ payments: PaymentRecord[] }>('/admin/payments'),
        loadRequest<{ events: EventRecord[]; nextCursor: string | null }>('/admin/events?limit=100'),
        loadRequest<{ conversations: ConversationRecord[] }>('/admin/conversations'),
      ])
      setSummary(summaryResult)
      setPackages(packageResult.packages)
      setSubscriptions(subscriptionResult.subscriptions)
      setPayments(paymentResult.payments)
      setEvents(eventResult.events)
      setEventCursor(eventResult.nextCursor)
      setConversations(conversationResult.conversations)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Dashboard data could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    if (!token || !selectedConversation) return
    let active = true
    const refresh = async () => {
      try {
        const result = await request<{ messages: SupportMessage[] }>(
          `/admin/conversations/${selectedConversation}/messages`,
        )
        if (active) setMessages(result.messages)
      } catch (requestError) {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Messages could not be loaded.')
      }
    }
    void refresh()
    const interval = window.setInterval(() => void refresh(), 8_000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [request, selectedConversation, token])

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoginError('')
    try {
      const result = await apiRequest<{ token: string }>('/admin/login', {
        method: 'POST',
        body: { username, password, totpCode },
      })
      setToken(result.token)
      setPassword('')
      setTotpCode('')
      await loadData(result.token)
    } catch (requestError) {
      setLoginError(requestError instanceof Error ? requestError.message : 'Sign-in failed.')
    }
  }

  const signOut = () => {
    setToken('')
    setSummary(null)
    setPackages([])
    setSubscriptions([])
    setPayments([])
    setEvents([])
    setEventCursor(null)
    setConversations([])
    setMessages([])
  }

  const loadOlderEvents = async () => {
    if (!eventCursor) return
    try {
      const result = await request<{ events: EventRecord[]; nextCursor: string | null }>(
        `/admin/events?limit=100&cursor=${encodeURIComponent(eventCursor)}`,
      )
      setEvents((current) => [...current, ...result.events])
      setEventCursor(result.nextCursor)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Older events could not be loaded.')
    }
  }

  const changeConversationStatus = async () => {
    if (!activeConversation) return
    const status = activeConversation.status === 'OPEN' ? 'CLOSED' : 'OPEN'
    try {
      await request(`/admin/conversations/${activeConversation.id}`, { method: 'PATCH', body: { status } })
      await loadData()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Ticket status could not be updated.')
    }
  }

  const savePackage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    const payload = {
      name: packageForm.name,
      slug: packageForm.slug,
      description: packageForm.description,
      priceKsh: Number(packageForm.priceKsh),
      durationSeconds: Number(packageForm.durationSeconds),
      ...(editingPackage ? { isActive: packageForm.isActive } : {}),
    }
    try {
      await request(editingPackage ? `/admin/packages/${editingPackage.id}` : '/admin/packages', {
        method: editingPackage ? 'PATCH' : 'POST',
        body: payload,
      })
      setEditingPackage(null)
      setPackageForm({ name: '', slug: '', description: '', priceKsh: '', durationSeconds: '', isActive: true })
      await loadData()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Package could not be saved.')
    }
  }

  const editPackage = (item: PackageRecord) => {
    setEditingPackage(item)
    setPackageForm({
      name: item.name,
      slug: item.slug,
      description: item.description,
      priceKsh: String(item.priceKsh),
      durationSeconds: String(item.durationSeconds),
      isActive: item.isActive,
    })
  }

  const saveSubscription = async (subscription: SubscriptionRecord, form: FormData) => {
    setError('')
    try {
      await request(`/admin/subscriptions/${subscription.id}`, {
        method: 'PATCH',
        body: {
          status: form.get('status'),
          internetPackageId: form.get('internetPackageId'),
          expiresAt: new Date(String(form.get('expiresAt'))).toISOString(),
        },
      })
      await loadData()
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Subscription could not be updated.')
    }
  }

  const sendReply = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selectedConversation || !reply.trim()) return
    try {
      await request(`/admin/conversations/${selectedConversation}/messages`, {
        method: 'POST',
        body: { body: reply },
      })
      setReply('')
      await loadData()
      const result = await request<{ messages: SupportMessage[] }>(
        `/admin/conversations/${selectedConversation}/messages`,
      )
      setMessages(result.messages)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Reply could not be sent.')
    }
  }

  const filteredPayments = payments.filter((payment) => (
    `${payment.phoneNumber} ${payment.internetPackage.name} ${payment.mpesaReceiptNumber ?? ''} ${payment.status}`
      .toLowerCase().includes(search.toLowerCase())
  ))
  const filteredConversations = conversations.filter((conversation) => (
    `${conversation.subject} ${conversation.messages.map((message) => message.body).join(' ')}`
      .toLowerCase().includes(supportSearch.trim().toLowerCase())
  ))
  const activeConversation = conversations.find((item) => item.id === selectedConversation)

  const exportFilteredPayments = () => {
    const rows: Array<Array<string | number | null>> = [
      ['Payment ID', 'Created at', 'Phone number', 'Package', 'Amount (KSh)', 'Status', 'M-Pesa receipt', 'Result'],
      ...filteredPayments.map((payment) => [
        payment.id,
        payment.createdAt,
        payment.phoneNumber,
        payment.internetPackage.name,
        payment.amountKsh,
        payment.status,
        payment.mpesaReceiptNumber,
        payment.resultDescription,
      ]),
    ]
    const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `netcontrol-payments-${new Date().toISOString().slice(0, 10)}.csv`
    document.body.append(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  if (!token) {
    return (
      <main className="admin-login-page">
        <form className="admin-login-card" onSubmit={(event) => void signIn(event)}>
          <a className="admin-login-brand" href="/">
            <span className="admin-brand-icon"><img src="/pwa-icon.svg" alt="" /></span>
            <span>NetControl <strong>Admin</strong></span>
          </a>
          <p className="admin-eyebrow">SECURE ADMINISTRATION</p>
          <h1>Sign in to your dashboard</h1>
          <p>Enter your admin credentials and the six-digit code from your authenticator app.</p>
          <label>Username
            <input
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              value={username}
              onChange={(event) => setUsername(event.target.value)}
            />
          </label>
          <label>Password
            <input
              type="password"
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>
          <label>Authenticator code
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              placeholder="000000"
              required
              value={totpCode}
              onChange={(event) => setTotpCode(event.target.value.replace(/\D/g, ''))}
            />
          </label>
          {loginError && <p className="admin-error" role="alert">{loginError}</p>}
          <button className="admin-primary-button" type="submit">Sign in <ChevronRight size={17} /></button>
          <a className="back-to-portal" href="/">Back to customer portal</a>
        </form>
      </main>
    )
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <a className="admin-logo" href="/"><span className="admin-brand-icon"><img src="/pwa-icon.svg" alt="" /></span><span>NetControl<strong>WiFi</strong></span></a>
        <p className="admin-nav-label">WORKSPACE</p>
        <nav aria-label="Admin navigation">
          {navigation.map(({ id, label, icon: Icon }) => (
            <button className={activeTab === id ? 'admin-nav-item active' : 'admin-nav-item'} key={id} onClick={() => setActiveTab(id)}>
              <Icon size={17} /> {label}
              {id === 'support' && summary?.openConversations ? <span className="admin-nav-count">{summary.openConversations}</span> : null}
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-bottom">
          <a href="/" className="portal-link"><ArrowUpRight size={15} /> Customer portal</a>
          <button className="admin-signout" onClick={signOut}><LogOut size={15} /> Sign out</button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div className="admin-breadcrumb">Workspace <ChevronRight size={13} /> <strong>{navigation.find((item) => item.id === activeTab)?.label}</strong></div>
          <div className="admin-user"><span className="admin-avatar">{username.slice(0, 1).toUpperCase()}</span><span>{username}</span></div>
        </header>
        <div className="admin-content">
          <div className="admin-page-heading">
            <div>
              <p className="admin-eyebrow">NETCONTROL WIFI / ADMIN</p>
              <h1>{navigation.find((item) => item.id === activeTab)?.label}</h1>
              <p>Manage your WiFi packages, subscriptions, payments, and support.</p>
            </div>
            <button className="admin-refresh" onClick={() => void loadData()} disabled={loading}><RefreshCw size={15} className={loading ? 'spinning' : ''} /> Refresh</button>
          </div>
          {error && <div className="admin-alert" role="alert">{error}<button onClick={() => setError('')} aria-label="Dismiss error"><X size={15} /></button></div>}

          {activeTab === 'overview' && (
            <section>
              <div className="admin-stat-grid">
                <StatCard label="Active packages" value={summary?.activePackages ?? 0} icon={<Boxes size={18} />} />
                <StatCard label="Active subscriptions" value={summary?.activeSubscriptions ?? 0} icon={<Clock3 size={18} />} />
                <StatCard label="Verified revenue" value={`KSh ${(summary?.revenueKsh ?? 0).toLocaleString('en-KE')}`} icon={<CircleDollarSign size={18} />} />
                <StatCard label="Open support tickets" value={summary?.openConversations ?? 0} icon={<Headphones size={18} />} />
              </div>
              <div className="admin-panel">
                <div className="admin-panel-heading"><div><h2>Latest system events</h2><p>Auditable activity across the service</p></div><button className="admin-text-button" onClick={() => setActiveTab('events')}>View all <ChevronRight size={15} /></button></div>
                <EventTable events={events.slice(0, 8)} />
              </div>
            </section>
          )}

          {activeTab === 'packages' && (
            <section className="admin-two-column">
              <div className="admin-panel">
                <div className="admin-panel-heading"><div><h2>{editingPackage ? 'Edit package' : 'Create package'}</h2><p>Changes are recorded in the system event log.</p></div>{editingPackage && <button className="admin-text-button" onClick={() => { setEditingPackage(null); setPackageForm({ name: '', slug: '', description: '', priceKsh: '', durationSeconds: '', isActive: true }) }}>Cancel</button>}</div>
                <form className="admin-form" onSubmit={(event) => void savePackage(event)}>
                  <label>Package name<input required maxLength={80} value={packageForm.name} onChange={(event) => setPackageForm({ ...packageForm, name: event.target.value })} /></label>
                  <label>Slug<input required maxLength={80} value={packageForm.slug} onChange={(event) => setPackageForm({ ...packageForm, slug: event.target.value })} /></label>
                  <label>Description<input required maxLength={240} value={packageForm.description} onChange={(event) => setPackageForm({ ...packageForm, description: event.target.value })} /></label>
                  <div className="admin-form-row">
                    <label>Price (KSh)<input required type="number" min="1" step="1" value={packageForm.priceKsh} onChange={(event) => setPackageForm({ ...packageForm, priceKsh: event.target.value })} /></label>
                    <label>Duration (seconds)<input required type="number" min="1" step="1" value={packageForm.durationSeconds} onChange={(event) => setPackageForm({ ...packageForm, durationSeconds: event.target.value })} /></label>
                  </div>
                  {editingPackage && <label className="admin-checkbox"><input type="checkbox" checked={packageForm.isActive} onChange={(event) => setPackageForm({ ...packageForm, isActive: event.target.checked })} /> Available to customers</label>}
                  <button className="admin-primary-button" type="submit"><PackagePlus size={16} /> {editingPackage ? 'Save changes' : 'Create package'}</button>
                </form>
              </div>
              <div className="admin-panel">
                <div className="admin-panel-heading"><div><h2>Internet packages</h2><p>{packages.length} packages</p></div></div>
                <div className="package-admin-list">
                  {packages.map((item) => (
                    <article className="package-admin-card" key={item.id}>
                      <div><strong>{item.name}</strong><span>{formatDuration(item.durationSeconds)} · KSh {item.priceKsh.toLocaleString('en-KE')}</span></div>
                      <span className={item.isActive ? 'admin-status status-active' : 'admin-status status-inactive'}>{item.isActive ? 'Active' : 'Hidden'}</span>
                      <button className="admin-icon-button" onClick={() => editPackage(item)} aria-label={`Edit ${item.name}`}><ChevronRight size={17} /></button>
                    </article>
                  ))}
                </div>
              </div>
            </section>
          )}

          {activeTab === 'subscriptions' && (
            <div className="admin-panel">
              <div className="admin-panel-heading"><div><h2>Customer subscriptions</h2><p>Update plan, status, or expiry. Each change is audited.</p></div></div>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead><tr><th>Customer</th><th>Package</th><th>Status</th><th>Expires</th><th>Payment</th><th /></tr></thead>
                  <tbody>
                    {subscriptions.map((subscription) => <SubscriptionRow key={subscription.id} subscription={subscription} packages={packages} onSave={saveSubscription} />)}
                    {!subscriptions.length && <tr><td colSpan={6}><EmptyState label="No subscriptions have been created yet." /></td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeTab === 'payments' && (
            <div className="admin-panel">
              <div className="admin-panel-heading">
                <div><h2>Payment transactions</h2><p>{payments.length} recent payment requests</p></div>
                <div className="admin-payment-tools">
                  <button
                    className="admin-text-button"
                    type="button"
                    disabled={!filteredPayments.length}
                    onClick={exportFilteredPayments}
                  >
                    <Download size={14} /> Export CSV ({filteredPayments.length})
                  </button>
                  <label className="admin-search">
                    <Search size={15} />
                    <input
                      aria-label="Search payments"
                      placeholder="Search phone, package, receipt…"
                      value={search}
                      onChange={(event) => setSearch(event.target.value)}
                    />
                  </label>
                </div>
              </div>
              <div className="admin-table-wrap"><table className="admin-table">
                <thead><tr><th>Customer</th><th>Package</th><th>Amount</th><th>Status</th><th>M-Pesa receipt</th><th>Created</th></tr></thead>
                <tbody>{filteredPayments.map((item) => (
                  <tr key={item.id}>
                    <td>{item.phoneNumber}</td><td>{item.internetPackage.name}</td><td>KSh {item.amountKsh.toLocaleString('en-KE')}</td>
                    <td><span className={`admin-status status-${item.status.toLowerCase()}`}>{item.status}</span></td>
                    <td>{item.mpesaReceiptNumber ?? item.resultDescription ?? '—'}</td><td>{new Date(item.createdAt).toLocaleString()}</td>
                  </tr>
                ))}{!filteredPayments.length && <tr><td colSpan={6}><EmptyState label="No matching transactions." /></td></tr>}</tbody>
              </table></div>
            </div>
          )}

          {activeTab === 'events' && (
            <div className="admin-panel">
              <div className="admin-panel-heading"><div><h2>System event log</h2><p>Payment, package, subscription, admin, and support events</p></div></div>
              <EventTable events={events} />
              {eventCursor && <button className="admin-load-more" onClick={() => void loadOlderEvents()}>Load older events <ChevronRight size={15} /></button>}
            </div>
          )}

          {activeTab === 'support' && (
            <section className="admin-support-layout">
              <div className="admin-panel admin-conversation-list">
                <div className="admin-panel-heading">
                  <div><h2>Support inbox</h2><p>{filteredConversations.length} of {conversations.length} conversations</p></div>
                  <label className="admin-search">
                    <Search size={15} />
                    <input
                      aria-label="Search support conversations"
                      placeholder="Search conversations…"
                      value={supportSearch}
                      onChange={(event) => setSupportSearch(event.target.value)}
                    />
                  </label>
                </div>
                {filteredConversations.map((conversation) => (
                  <button className={selectedConversation === conversation.id ? 'conversation-item selected' : 'conversation-item'} key={conversation.id} onClick={() => setSelectedConversation(conversation.id)}>
                    <span className="conversation-item-top"><strong>{conversation.subject}</strong><span className={`admin-status status-${conversation.status.toLowerCase()}`}>{conversation.status}</span></span>
                    <span className="conversation-preview">{conversation.messages[0]?.body ?? 'No messages'}</span>
                    <span className="conversation-meta">{conversation._count.messages} messages · {new Date(conversation.lastMessageAt).toLocaleString()}</span>
                  </button>
                ))}
                {!filteredConversations.length && <EmptyState label={conversations.length ? 'No matching conversations.' : 'No support conversations yet.'} />}
              </div>
              <div className="admin-panel admin-conversation-thread">
                {activeConversation ? (
                  <>
                    <div className="admin-panel-heading">
                      <div><h2>{activeConversation.subject}</h2><p>Private customer support thread</p></div>
                      <button className="admin-text-button" onClick={() => void changeConversationStatus()}>{activeConversation.status === 'OPEN' ? 'Close ticket' : 'Reopen ticket'}</button>
                    </div>
                    <div className="admin-thread-messages">
                      {messages.map((message) => (
                        <article className={`admin-thread-message ${message.sender.toLowerCase()}`} key={message.id}>
                          <span>{message.sender === 'ADMIN' ? 'Admin' : 'Customer'}</span><p>{message.body}</p><time>{new Date(message.createdAt).toLocaleString()}</time>
                        </article>
                      ))}
                    </div>
                    <form className="admin-reply-form" onSubmit={(event) => void sendReply(event)}>
                      <textarea required maxLength={2000} rows={3} value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Write a reply…" />
                      <button className="admin-primary-button" type="submit"><Send size={15} /> Send reply</button>
                    </form>
                  </>
                ) : <EmptyState label="Select a conversation to view and reply." />}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  )
}

function StatCard({ label, value, icon }: { label: string; value: string | number; icon: ReactNode }) {
  return <article className="admin-stat-card"><span className="admin-stat-icon">{icon}</span><span className="admin-stat-label">{label}</span><strong>{value}</strong></article>
}

function EventTable({ events }: { events: EventRecord[] }) {
  return (
    <div className="admin-table-wrap"><table className="admin-table">
      <thead><tr><th>Event</th><th>Actor</th><th>Record</th><th>Time</th></tr></thead>
      <tbody>{events.map((event) => (
        <tr key={event.id}>
          <td><strong>{event.eventType}</strong><small>{JSON.stringify(event.details ?? {})}</small></td>
          <td>{event.actor}</td><td>{event.entityType}{event.entityId ? ` · ${event.entityId.slice(0, 10)}` : ''}</td>
          <td>{new Date(event.createdAt).toLocaleString()}</td>
        </tr>
      ))}{!events.length && <tr><td colSpan={4}><EmptyState label="No system events recorded yet." /></td></tr>}</tbody>
    </table></div>
  )
}

function SubscriptionRow({
  subscription,
  packages,
  onSave,
}: {
  subscription: SubscriptionRecord
  packages: PackageRecord[]
  onSave: (subscription: SubscriptionRecord, form: FormData) => Promise<void>
}) {
  const [saving, setSaving] = useState(false)
  const formId = `subscription-form-${subscription.id}`
  return (
    <tr>
      <td>{subscription.phoneNumber}<small>{subscription.id.slice(0, 8)}</small></td>
      <td><select form={formId} name="internetPackageId" defaultValue={subscription.internetPackageId}>{packages.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></td>
      <td><select form={formId} name="status" defaultValue={subscription.status}><option value="ACTIVE">Active</option><option value="EXPIRED">Expired</option><option value="CANCELLED">Cancelled</option></select></td>
      <td><input form={formId} aria-label="Subscription expiry" name="expiresAt" type="datetime-local" defaultValue={localDateInput(subscription.expiresAt)} /></td>
      <td>{subscription.payment?.mpesaReceiptNumber ?? 'Admin'}</td>
      <td><form id={formId} onSubmit={async (event) => {
        event.preventDefault()
        setSaving(true)
        try {
          await onSave(subscription, new FormData(event.currentTarget))
        } finally {
          setSaving(false)
        }
      }}><button className="admin-icon-button" disabled={saving} aria-label="Save subscription changes"><Check size={16} /></button></form></td>
    </tr>
  )
}

function EmptyState({ label }: { label: string }) {
  return <div className="admin-empty"><span><MessageSquareText size={18} /></span><p>{label}</p></div>
}

export default AdminApp
