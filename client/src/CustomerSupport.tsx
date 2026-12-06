import { useEffect, useState, type FormEvent } from 'react'
import { Check, Copy, Headphones, MessageCircle, Send, ShieldCheck } from 'lucide-react'
import { apiRequest } from './api'
import './CustomerSupport.css'

type SupportMessage = {
  id: string
  sender: 'CUSTOMER' | 'ADMIN'
  body: string
  createdAt: string
}

type SavedTicket = {
  conversationId: string
  ticketCode: string
}

const storageKey = 'netcontrol-support-ticket'

function readSavedTicket(): SavedTicket | null {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    if (typeof saved !== 'object' || saved === null) return null
    const record = saved as Record<string, unknown>
    return typeof record.conversationId === 'string' && typeof record.ticketCode === 'string'
      ? { conversationId: record.conversationId, ticketCode: record.ticketCode }
      : null
  } catch {
    return null
  }
}

export default function CustomerSupport() {
  const [ticket, setTicket] = useState<SavedTicket | null>(() => readSavedTicket())
  const [messages, setMessages] = useState<SupportMessage[]>([])
  const [subject, setSubject] = useState('')
  const [messageBody, setMessageBody] = useState('')
  const [error, setError] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [ticketCopied, setTicketCopied] = useState(false)
  const [copyError, setCopyError] = useState('')

  useEffect(() => {
    if (!ticket) return
    let active = true
    const refresh = async () => {
      try {
        const result = await apiRequest<{ messages: SupportMessage[] }>(
          `/support/conversations/${ticket.conversationId}/messages`,
          { ticketCode: ticket.ticketCode },
        )
        if (active) {
          setMessages(result.messages)
          setError('')
        }
      } catch (requestError) {
        if (active) setError(requestError instanceof Error ? requestError.message : 'Unable to load messages.')
      }
    }
    void refresh()
    const interval = window.setInterval(() => void refresh(), 8_000)
    return () => {
      active = false
      window.clearInterval(interval)
    }
  }, [ticket])

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setIsSending(true)
    setError('')
    try {
      if (ticket) {
        await apiRequest<{ message: SupportMessage }>(
          `/support/conversations/${ticket.conversationId}/messages`,
          { method: 'POST', body: { body: messageBody }, ticketCode: ticket.ticketCode },
        )
      } else {
        const created = await apiRequest<SavedTicket & { messages: SupportMessage[] }>(
          '/support/conversations',
          { method: 'POST', body: { subject, message: messageBody } },
        )
        const saved = { conversationId: created.conversationId, ticketCode: created.ticketCode }
        localStorage.setItem(storageKey, JSON.stringify(saved))
        setTicket(saved)
        setMessages(created.messages)
        setSubject('')
      }
      setMessageBody('')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Message could not be sent.')
    } finally {
      setIsSending(false)
    }
  }

  const startAnother = () => {
    localStorage.removeItem(storageKey)
    setTicket(null)
    setMessages([])
    setError('')
    setTicketCopied(false)
    setCopyError('')
  }

  const copyTicketCode = async () => {
    if (!ticket) return
    setCopyError('')
    try {
      await navigator.clipboard.writeText(ticket.ticketCode)
      setTicketCopied(true)
    } catch (copyFailure) {
      setCopyError(copyFailure instanceof Error
        ? `Could not copy ticket code: ${copyFailure.message}`
        : 'Could not copy the ticket code.')
    }
  }

  return (
    <section className="support-section" aria-labelledby="support-heading">
      <div className="support-section-heading">
        <span className="support-section-icon"><Headphones size={20} /></span>
        <div>
          <p className="eyebrow">HERE TO HELP</p>
          <h2 id="support-heading">Message your WiFi provider</h2>
          <p>Start a private support conversation. Replies appear here automatically.</p>
        </div>
      </div>

      {ticket && (
        <div className="support-ticket-notice">
          <ShieldCheck size={17} />
          <span>Your private ticket code: <strong>{ticket.ticketCode}</strong>. Keep it safe to reopen this conversation.</span>
          <button type="button" className="support-copy-ticket" onClick={() => void copyTicketCode()}>
            {ticketCopied ? <Check size={13} /> : <Copy size={13} />}
            {ticketCopied ? 'Copied' : 'Copy code'}
          </button>
          <button type="button" onClick={startAnother}>New ticket</button>
          {copyError && <span className="support-copy-error" role="alert">{copyError}</span>}
        </div>
      )}

      {ticket && (
        <div className="support-messages" aria-live="polite">
          {messages.length === 0 && !error && <p className="support-empty">Loading conversation…</p>}
          {messages.map((message) => (
            <article className={`support-message support-message-${message.sender.toLowerCase()}`} key={message.id}>
              <span>{message.sender === 'ADMIN' ? 'WiFi support' : 'You'}</span>
              <p>{message.body}</p>
              <time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString()}</time>
            </article>
          ))}
        </div>
      )}

      <form className="support-form" onSubmit={submit}>
        {!ticket && (
          <label>
            Subject
            <input
              maxLength={100}
              required
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              placeholder="What can we help with?"
            />
          </label>
        )}
        <label>
          {ticket ? 'Your reply' : 'Message'}
          <textarea
            maxLength={2000}
            required
            value={messageBody}
            onChange={(event) => setMessageBody(event.target.value)}
            placeholder="Write your message…"
            rows={3}
          />
        </label>
        {error && <p className="support-error" role="alert">{error}</p>}
        <button type="submit" disabled={isSending}>
          <Send size={15} /> {isSending ? 'Sending…' : ticket ? 'Send reply' : 'Start conversation'}
        </button>
      </form>

      {!ticket && <p className="support-privacy"><MessageCircle size={14} /> Your ticket code is private. Anyone with it can read and reply to this conversation.</p>}
    </section>
  )
}
