import { useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { Mail, Phone, Globe2, AlertCircle, ShieldCheck, CheckCircle2 } from 'lucide-react'
import type { Customer, LineItem, Payment, SalesDocument, CompanySettings } from './types'
import { defaultSettings } from './types'

export const totalOf = (items: LineItem[], discount: number) =>
  Math.max(0, items.reduce((sum, item) => sum + Number(item.quantity) * Number(item.unit_price), 0) * (1 - Number(discount || 0) / 100))

const cash = (value: number) => `UGX  ${Math.round(value).toLocaleString('en-UG')}`
const date = (value: string) => {
  if (!value) return ''
  const [y, m, d] = value.slice(0, 10).split('-')
  return `${d}/${m}/${y}`
}
const paidFor = (payments: Payment[], id: string) =>
  payments.filter(p => p.document_id === id).reduce((sum, payment) => sum + Number(payment.amount), 0)

export function formatDocumentNumber(num?: string): string {
  if (!num) return ''
  const trimmed = num.replace(/^#/, '').trim()
  const match = trimmed.match(/^(INV|ORD|RCT)-(\d{4})-(\d+)$/i)
  if (match) {
    const [, prefix, yr, seqStr] = match
    const seq = parseInt(seqStr, 10)
    if (!Number.isNaN(seq)) {
      if (seq < 100) return '' // Hide if below 100
      return `#${prefix.toUpperCase()}-${yr}-${String(seq).padStart(4, '0')}`
    }
  }
  if (trimmed.startsWith('STM-')) {
    return `#${trimmed}`
  }
  return `#${trimmed}`
}

export type StatementModel = {
  customer: Pick<Customer, 'id' | 'name' | 'phone' | 'email' | 'address'>
  documents: SalesDocument[]
  payments: Payment[]
  total: number
  paid: number
  balance: number
  settings: CompanySettings
}

function CornerDecorTop() {
  return (
    <svg className="paper-corner-top" viewBox="0 0 340 260" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M60 0C110 90 200 160 340 180V0H60Z" fill="#d7ece4" opacity="0.65" />
      <path d="M120 0C155 80 230 145 340 160V0H120Z" fill="#0d5660" />
    </svg>
  )
}

function CornerDecorBottom() {
  return (
    <svg className="paper-corner-bottom" viewBox="0 0 240 200" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M0 200C0 110 70 50 200 40L0 0V200Z" fill="#30a49f" opacity="0.8" />
      <path d="M0 200C0 135 50 85 150 70L0 25V200Z" fill="#0d5660" />
    </svg>
  )
}

function Brand({ settings }: { settings: CompanySettings }) {
  return (
    <div className="paper-brand">
      <div className="paper-logo">
        {settings.logo_url ? (
          <img src={settings.logo_url} alt="" />
        ) : (
          <>
            <span className="logo-pill-left" />
            <span className="logo-pill-right" />
          </>
        )}
      </div>
      <div className="paper-brand-text">
        <strong>{settings.name || 'NexTone'}</strong>
        <small>{settings.tagline || 'Printing & Branding'}</small>
      </div>
    </div>
  )
}

function PaperSignature({ settings }: { settings: CompanySettings }) {
  const signerName = settings.name || 'NexTone'
  return (
    <div className="paper-signature-row">
      <div className="paper-signature-block">
        <img
          src="/assets/aistudio/qwr-01_cf771126.png"
          alt={`${signerName} signature`}
          className="paper-signature-img"
        />
        <div className="paper-signature-line" />
        <strong className="paper-signature-name">{signerName}</strong>
      </div>
    </div>
  )
}

function PaperFooter({ settings }: { settings: CompanySettings }) {
  const phoneClean = (settings.phone || '+256756286160').replace(/\s+/g, '')
  return (
    <div className="paper-footer">
      <span>
        <Globe2 size={16} className="paper-footer-icon" />
        {settings.website || 'nextone.ug'}
      </span>
      <span>
        <Phone size={16} className="paper-footer-icon" />
        {phoneClean}
      </span>
      <span>
        <Mail size={16} className="paper-footer-icon" />
        {settings.email || 'orders@nextone.ug'}
      </span>
    </div>
  )
}

function CustomerCard({
  customer,
  label,
}: {
  customer: Pick<Customer, 'name' | 'phone' | 'email' | 'address'>
  label: string
}) {
  const details = [customer.address || 'Kampala, Uganda', customer.phone, customer.email].filter(Boolean).join(' · ')
  return (
    <div className="paper-customer">
      <div className="paper-customer-header">
        <span className="paper-customer-label">{label}</span>
      </div>
      <strong className="paper-customer-name">{customer.name || 'Customer'}</strong>
      <p className="paper-customer-details">{details || 'Namasuba, Kampala, Uganda'}</p>
    </div>
  )
}

function ItemRows({ items }: { items: LineItem[] }) {
  return (
    <div className="paper-lines">
      {items.map((item, index) => (
        <div className="paper-line" key={item.id || index}>
          <div className="paper-line-info">
            <strong className="paper-line-name">{item.description}</strong>
            <div className="paper-line-sub">
              <span>Qty:</span>
              <b>{item.quantity}</b>
              <span>({item.unit || 'piece'})</span>
              <span>×</span>
              <span>UGX {Math.round(item.unit_price).toLocaleString('en-UG')}</span>
            </div>
          </div>
          <strong className="paper-line-total">{cash(item.quantity * item.unit_price)}</strong>
        </div>
      ))}
    </div>
  )
}

export function DocumentCanvas({
  document,
  payments = [],
  settings = defaultSettings,
  payment,
  statement,
}: {
  document?: SalesDocument
  payments?: Payment[]
  settings?: CompanySettings
  payment?: Payment
  statement?: StatementModel
}) {
  const root = useRef<HTMLDivElement>(null)

  // Statement Canvas
  if (statement) {
    const defaultNotes =
      statement.settings.default_notes ||
      'We prioritize customer satisfaction. Our team is dedicated to delivering exceptional quality printing and branding solutions, ensuring complete satisfaction on every project.'
    const statementNumber = `#STM-${new Date().getFullYear()}-${statement.customer.name
      .toUpperCase()
      .replace(/\W+/g, '')
      .slice(0, 5) || 'MRTIM'}`
    const todayStr = date(new Date().toISOString().slice(0, 10))

    return (
      <div className="paper-root statement-paper" ref={root}>
        <CornerDecorTop />
        <CornerDecorBottom />
        <header className="paper-header">
          <Brand settings={statement.settings} />
          <div className="paper-doc-title">
            <span className="paper-badge">STATEMENT</span>
            <strong className="paper-doc-num">{statementNumber}</strong>
            <small className="paper-doc-date">{todayStr}</small>
          </div>
        </header>

        <CustomerCard customer={statement.customer} label="STATEMENT ISSUED TO" />

        {/* 3-Card Financial Metric Summary Bar */}
        <div className="paper-metrics-bar">
          <div className="paper-metric-card">
            <span className="metric-tag">TOTAL INVOICED</span>
            <strong className="metric-num">{cash(statement.total)}</strong>
            <small>{statement.documents.length} {statement.documents.length === 1 ? 'Invoice' : 'Invoices'}</small>
          </div>
          <div className="paper-metric-card">
            <span className="metric-tag">TOTAL PAID</span>
            <strong className="metric-num settled">{cash(statement.paid)}</strong>
            <small>Recorded Receipts</small>
          </div>
          <div className="paper-metric-card highlight">
            <span className="metric-tag">OUTSTANDING BALANCE</span>
            <strong className={`metric-num ${statement.balance > 0 ? 'due' : 'settled'}`}>{cash(statement.balance)}</strong>
            <small>{statement.balance > 0 ? 'Payment Required' : 'Account Settled'}</small>
          </div>
        </div>

        <div className="paper-table-head">
          <span>INVOICE BREAKDOWN</span>
          <span>BALANCE DUE</span>
        </div>

        <div className="paper-lines paper-statement-lines">
          {statement.documents.length ? (
            statement.documents.map(doc => {
              const paid = paidFor(statement.payments, doc.id)
              const balance = Math.max(0, totalOf(doc.items, doc.discount_percent) - paid)
              const isSettled = balance <= 0
              const itemsSummary = doc.items.map(it => `${it.description} (${it.quantity} ${it.unit || 'pcs'})`).join(', ')
              const formattedNum = formatDocumentNumber(doc.number)

              return (
                <div className="paper-statement-entry" key={doc.id}>
                  <div className="statement-entry-head">
                    <div className="statement-entry-title">
                      {formattedNum && <strong>{formattedNum}</strong>}
                      <span className={`paper-status-tag ${isSettled ? 'paid' : 'partial'}`}>
                        {isSettled ? 'PAID' : 'PARTIAL'}
                      </span>
                    </div>
                    <div className="statement-entry-balance">
                      <small>BALANCE</small>
                      <strong className={isSettled ? 'settled' : 'due'}>{cash(balance)}</strong>
                    </div>
                  </div>
                  <div className="statement-entry-meta">
                    <span>Issued: {date(doc.issue_date)}</span>
                    {doc.due_date && <span> · Due: {date(doc.due_date)}</span>}
                  </div>
                  <div className="statement-entry-summary">{itemsSummary || 'Printing & branding services'}</div>
                  <div className="statement-entry-breakdown">
                    <div className="breakdown-col">
                      <small>TOTAL INVOICE</small>
                      <strong>{cash(totalOf(doc.items, doc.discount_percent))}</strong>
                    </div>
                    <div className="breakdown-col">
                      <small>PAID TO DATE</small>
                      <strong className="settled">{cash(paid)}</strong>
                    </div>
                    <div className="breakdown-col">
                      <small>OUTSTANDING</small>
                      <strong className={isSettled ? 'settled' : 'due'}>{cash(balance)}</strong>
                    </div>
                  </div>
                </div>
              )
            })
          ) : (
            <div className="paper-empty">No invoices found for this customer.</div>
          )}
        </div>

        {/* Side-by-Side Bottom Section (No dead white space) */}
        <div className="paper-bottom-section">
          <div className="paper-instructions-card">
            <div className="instructions-title">
              <ShieldCheck size={16} />
              <strong>PAYMENT INSTRUCTIONS & TERMS</strong>
            </div>
            <div className="instructions-grid">
              {(statement.settings.mobile_money_number || statement.settings.phone) && (
                <div>
                  <span>Mobile Money:</span>{' '}
                  <strong>
                    {statement.settings.mobile_money_provider || 'MTN / Airtel'} ({statement.settings.mobile_money_number || statement.settings.phone})
                  </strong>
                </div>
              )}
              <div>
                <span>Recipient:</span>{' '}
                <strong>{statement.settings.mobile_money_name || `${statement.settings.name} Printing & Branding`}</strong>
              </div>
              {statement.settings.airtel_pay_code && (
                <div>
                  <span>Airtel Pay:</span>{' '}
                  <strong>
                    Code {statement.settings.airtel_pay_code}
                    {statement.settings.airtel_pay_name ? ` (${statement.settings.airtel_pay_name})` : ''}
                  </strong>
                </div>
              )}
              {statement.settings.bank_name && statement.settings.bank_account_number && (
                <div>
                  <span>Bank:</span>{' '}
                  <strong>
                    {statement.settings.bank_name} · {statement.settings.bank_account_number}
                    {statement.settings.bank_account_name ? ` (${statement.settings.bank_account_name})` : ''}
                  </strong>
                </div>
              )}
              {statement.settings.payment_methods?.length > 0 && (
                <div><span>Accepted:</span> <strong>{statement.settings.payment_methods.join(' · ')}</strong></div>
              )}
              <div><span>Reference:</span> <strong>{statement.customer.name}</strong></div>
            </div>
            <div className="instructions-note">
              <p>{statement.settings.payment_instructions || defaultNotes}</p>
            </div>
          </div>

          <div className="paper-total-card">
            <div className="total-row">
              <span>TOTAL INVOICED</span>
              <strong>{cash(statement.total)}</strong>
            </div>
            <div className="total-row paid-summary">
              <span>TOTAL PAID</span>
              <strong className="settled">{cash(statement.paid)}</strong>
            </div>
            <div className="total-row grand-total-row">
              <span>NET OUTSTANDING</span>
              <strong className={statement.balance > 0 ? 'due' : 'settled'}>{cash(statement.balance)}</strong>
            </div>
            {statement.balance > 0 ? (
              <div className="statement-payment-due">
                <AlertCircle size={15} />
                <span>PAYMENT DUE · IMMEDIATE SETTLEMENT</span>
              </div>
            ) : (
              <div className="statement-payment-settled">
                <CheckCircle2 size={15} />
                <span>ALL INVOICES FULLY SETTLED</span>
              </div>
            )}
          </div>
        </div>

        <PaperSignature settings={statement.settings} />
        <PaperFooter settings={statement.settings} />
      </div>
    )
  }

  if (!document) return null

  const paid = paidFor(payments, document.id)
  const balance = Math.max(0, totalOf(document.items, document.discount_percent) - paid)
  const receipt = Boolean(payment)
  const label = receipt ? 'RECEIPT' : document.type === 'quotation' ? 'QUOTATION' : 'INVOICE'
  const rawNumber = payment?.number || document.number
  const formattedNumber = formatDocumentNumber(rawNumber)
  const displayDate = date(payment?.paid_at || document.issue_date)
  const receiptPaidBefore = payment ? Math.max(0, paid - payment.amount) : 0
  const notesText =
    document.notes ||
    settings.default_notes ||
    'We prioritize customer satisfaction. Our team is dedicated to delivering exceptional quality printing and branding solutions, ensuring complete satisfaction on every project.'

  return (
    <div className={`paper-root ${receipt ? 'receipt-paper' : ''}`} ref={root}>
      <CornerDecorTop />
      <CornerDecorBottom />
      <header className="paper-header">
        <Brand settings={settings} />
        <div className="paper-doc-title">
          <span className="paper-badge">{label}</span>
          {formattedNumber && <strong className="paper-doc-num">{formattedNumber}</strong>}
          <small className="paper-doc-date">{displayDate}</small>
        </div>
      </header>

      <CustomerCard
        customer={{
          name: document.customer_name,
          phone: document.customer_phone,
          email: document.customer_email,
          address: document.customer_address,
        }}
        label={receipt ? 'PAYMENT RECEIVED FROM' : document.type === 'quotation' ? 'PREPARED FOR' : 'PAYABLE TO'}
      />

      {/* Document Meta Row */}
      <div className="paper-meta-strip">
        <div>
          <span>{receipt ? 'RECEIPT DATE' : 'ISSUE DATE'}</span>
          <strong>{displayDate}</strong>
        </div>
        {!receipt && document.type === 'invoice' && (
          <div>
            <span>DUE DATE</span>
            <strong>{date(document.due_date)}</strong>
          </div>
        )}
        {receipt && (
          <div>
            <span>PAYMENT METHOD</span>
            <strong>{payment!.method}</strong>
          </div>
        )}
        <div>
          <span>CURRENCY</span>
          <strong>UGX (Ugandan Shillings)</strong>
        </div>
        <div>
          <span>STATUS</span>
          <strong className={receipt ? (balance <= 0 ? 'settled' : 'due') : balance <= 0 && document.type === 'invoice' ? 'settled' : 'due'}>
            {receipt
              ? balance <= 0
                ? 'PAID IN FULL'
                : 'PARTIAL PAYMENT'
              : document.type === 'quotation'
                ? 'ESTIMATE'
                : balance <= 0
                  ? 'PAID IN FULL'
                  : 'PAYMENT DUE'}
          </strong>
        </div>
      </div>

      {receipt ? (
        <>
          <div className="paper-receipt-hero">
            <div>
              <span className="paper-receipt-hero-label">AMOUNT RECEIVED</span>
              <strong className="paper-receipt-hero-amount">{cash(payment!.amount)}</strong>
              <p className="paper-receipt-hero-sub">
                {balance <= 0 ? 'Full settlement' : 'Partial payment'} via {payment!.method}
                {payment!.reference ? ` · Ref ${payment!.reference}` : ''}
              </p>
            </div>
            <div className="paper-receipt-stamp">
              <CheckCircle2 size={16} />
              <span>{balance <= 0 ? 'PAID IN FULL' : 'OFFICIAL RECEIPT'}</span>
            </div>
          </div>

          <div className="paper-receipt-card">
            <div className="paper-receipt-grid">
              <div className="paper-receipt-cell">
                <span>RECEIPT NUMBER</span>
                <strong className="mono">#{payment!.number}</strong>
              </div>
              <div className="paper-receipt-cell">
                <span>DATE RECEIVED</span>
                <strong>{date(payment!.paid_at)}</strong>
              </div>
              <div className="paper-receipt-cell">
                <span>PAYMENT METHOD</span>
                <strong>{payment!.method}</strong>
              </div>
              <div className="paper-receipt-cell">
                <span>TRANSACTION REF</span>
                <strong className="mono">{payment!.reference || 'Direct Settlement'}</strong>
              </div>
              <div className="paper-receipt-cell">
                <span>ORDER REFERENCE</span>
                <strong className="mono">#{document.number}</strong>
              </div>
              <div className="paper-receipt-cell">
                <span>RECEIVED BY</span>
                <strong>{settings.name || 'NexTone'}</strong>
              </div>
            </div>
          </div>

          {document.items.length > 0 && (
            <>
              <div className="paper-table-head">
                <span>ITEMS &amp; SERVICES COVERED</span>
                <span>AMOUNT</span>
              </div>
              <div className="paper-lines paper-receipt-items">
                {document.items.map((item, index) => (
                  <div className="paper-line" key={item.id || index}>
                    <div className="paper-line-info">
                      <strong className="paper-line-name">{item.description}</strong>
                      <div className="paper-line-sub">
                        <span>Qty:</span>
                        <b>{item.quantity}</b>
                        <span>({item.unit || 'piece'})</span>
                        <span>×</span>
                        <span>UGX {Math.round(item.unit_price).toLocaleString('en-UG')}</span>
                      </div>
                    </div>
                    <strong className="paper-line-total">{cash(item.quantity * item.unit_price)}</strong>
                  </div>
                ))}
              </div>
            </>
          )}

          <div className="paper-bottom-section">
            <div className="paper-instructions-card">
              <div className="instructions-title">
                <CheckCircle2 size={16} />
                <strong>OFFICIAL RECEIPT ACKNOWLEDGMENT</strong>
              </div>
              <div className="instructions-note">
                <p>
                  Thank you for your business. This official receipt confirms payment of{' '}
                  <strong>{cash(payment!.amount)}</strong> received on {date(payment!.paid_at)} for order reference #
                  {document.number}.
                </p>
              </div>
              <div className="receipt-auth-meta">
                <span>
                  Authorized by: <strong>{settings.name || 'NexTone'}</strong>
                </span>
                <span>
                  Account: <strong>{balance <= 0 ? 'Settled' : 'Balance open'}</strong>
                </span>
              </div>
            </div>

            <div className="paper-total-card">
              <div className="total-row">
                <span>TOTAL BILLED</span>
                <strong>{cash(totalOf(document.items, document.discount_percent))}</strong>
              </div>
              <div className="total-row">
                <span>PREVIOUSLY PAID</span>
                <strong>{cash(receiptPaidBefore)}</strong>
              </div>
              <div className="total-row paid-summary">
                <span>THIS PAYMENT</span>
                <strong className="settled">{cash(payment!.amount)}</strong>
              </div>
              <div className="total-row grand-total-row">
                <span>REMAINING BALANCE</span>
                <strong className={balance > 0 ? 'due' : 'settled'}>{cash(balance)}</strong>
              </div>
              {balance <= 0 ? (
                <div className="statement-payment-settled">
                  <CheckCircle2 size={14} />
                  <span>PAID IN FULL</span>
                </div>
              ) : (
                <div className="statement-payment-due">
                  <AlertCircle size={14} />
                  <span>BALANCE REMAINING</span>
                </div>
              )}
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="paper-table-head">
            <span>ITEMS & SERVICES</span>
            <span>TOTAL</span>
          </div>
          <ItemRows items={document.items} />

          <div className="paper-bottom-section">
            <div className="paper-instructions-card">
              <div className="instructions-title">
                <ShieldCheck size={16} />
                <strong>PAYMENT OPTIONS & NOTES</strong>
              </div>
              <div className="instructions-grid">
                {(settings.mobile_money_number || settings.phone) && (
                  <div>
                    <span>Mobile Money:</span>{' '}
                    <strong>
                      {settings.mobile_money_provider || 'MTN / Airtel'} ({settings.mobile_money_number || settings.phone})
                    </strong>
                  </div>
                )}
                <div>
                  <span>Recipient:</span>{' '}
                  <strong>{settings.mobile_money_name || `${settings.name} Printing & Branding`}</strong>
                </div>
                {settings.airtel_pay_code && (
                  <div>
                    <span>Airtel Pay:</span>{' '}
                    <strong>
                      Code {settings.airtel_pay_code}
                      {settings.airtel_pay_name ? ` (${settings.airtel_pay_name})` : ''}
                    </strong>
                  </div>
                )}
                {settings.bank_name && settings.bank_account_number && (
                  <div>
                    <span>Bank:</span>{' '}
                    <strong>
                      {settings.bank_name} · {settings.bank_account_number}
                      {settings.bank_account_name ? ` (${settings.bank_account_name})` : ''}
                    </strong>
                  </div>
                )}
                {settings.payment_methods?.length > 0 && (
                  <div><span>Accepted:</span> <strong>{settings.payment_methods.join(' · ')}</strong></div>
                )}
                <div><span>Reference:</span> <strong>{document.number}</strong></div>
              </div>
              <div className="instructions-note">
                <p>
                  {(document.notes || settings.payment_instructions || notesText).replace(/#?(ORD|INV|RCT)-(\d{4})-(\d+)/gi, (match) => {
                    const cleaned = formatDocumentNumber(match)
                    return cleaned || ''
                  }).trim()}
                </p>
              </div>
            </div>

            <div className="paper-total-card">
              <div className="total-row">
                <span>SUBTOTAL</span>
                <strong>
                  {cash(document.items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0))}
                </strong>
              </div>
              {document.discount_percent > 0 && (
                <div className="total-row discount-summary">
                  <span>DISCOUNT ({document.discount_percent}%)</span>
                  <strong>
                    −
                    {cash(
                      document.items.reduce((sum, item) => sum + item.quantity * item.unit_price, 0) -
                        totalOf(document.items, document.discount_percent)
                    )}
                  </strong>
                </div>
              )}
              <div className="total-row grand-total-row">
                <span>GRAND TOTAL</span>
                <strong>{cash(totalOf(document.items, document.discount_percent))}</strong>
              </div>
              {document.type === 'invoice' && (
                <>
                  <div className="total-row paid-summary">
                    <span>PAID TO DATE</span>
                    <strong className="settled">{cash(paid)}</strong>
                  </div>
                  <div className="total-row balance-due-row">
                    <span>BALANCE DUE</span>
                    <strong className={balance > 0 ? 'due' : 'settled'}>{cash(balance)}</strong>
                  </div>
                </>
              )}
            </div>
          </div>
        </>
      )}

      <PaperSignature settings={settings} />
      <PaperFooter settings={settings} />
    </div>
  )
}

const A4_WIDTH_PX = 794
const A4_HEIGHT_PX = 1123

type PageSlice = { startY: number; endY: number; topPad: number }

function computePageSlices(node: HTMLElement, fullHeight: number): PageSlice[] {
  if (fullHeight <= A4_HEIGHT_PX + 2) {
    return [{ startY: 0, endY: fullHeight, topPad: 0 }]
  }
  const nodeTop = node.getBoundingClientRect().top
  const blocks = Array.from(
    node.querySelectorAll<HTMLElement>(
      '.paper-statement-entry, .paper-line, .paper-bottom-section, .paper-signature-row, .paper-footer, .paper-receipt-card, .paper-receipt-hero'
    )
  )
    .map(el => {
      const r = el.getBoundingClientRect()
      return { top: Math.round(r.top - nodeTop), bottom: Math.round(r.bottom - nodeTop) }
    })
    .filter(b => b.bottom > b.top)
    .sort((a, b) => a.top - b.top)

  const slices: PageSlice[] = []
  let cursor = 0
  while (cursor < fullHeight && slices.length < 30) {
    const topPad = cursor === 0 ? 0 : 28
    const bottomPad = 24
    const maxContent = A4_HEIGHT_PX - topPad - bottomPad
    const limitY = cursor + maxContent

    if (fullHeight - cursor <= A4_HEIGHT_PX - topPad) {
      slices.push({ startY: cursor, endY: fullHeight, topPad })
      break
    }

    const crossing = blocks.find(b => b.top > cursor + 24 && b.bottom > limitY)
    let cutY = crossing && crossing.top - cursor >= 120 ? crossing.top - 10 : limitY
    if (cutY <= cursor + 40) cutY = limitY

    slices.push({ startY: cursor, endY: cutY, topPad })
    cursor = cutY
  }
  return slices
}

async function renderPng(node: HTMLElement): Promise<{ dataUrl: string; fullHeight: number; slices: PageSlice[] }> {
  const { toPng } = await import('html-to-image')
  await document.fonts.ready
  await Promise.all(
    Array.from(node.querySelectorAll('img')).map(img => {
      const waitLoad = img.complete
        ? Promise.resolve()
        : new Promise<void>(resolve => {
            img.addEventListener('load', () => resolve(), { once: true })
            img.addEventListener('error', () => resolve(), { once: true })
          })
      return waitLoad.then(() => img.decode().catch(() => undefined))
    })
  )
  const originalStyle = node.getAttribute('style') || ''
  node.style.position = 'relative'
  node.style.left = '0'
  node.style.top = '0'
  node.style.zIndex = 'auto'
  node.style.transform = 'none'
  node.style.margin = '0'
  node.style.height = 'auto'
  const fullHeight = Math.max(A4_HEIGHT_PX, Math.ceil(node.scrollHeight))
  const slices = computePageSlices(node, fullHeight)
  const pixelRatio = fullHeight > 3200 ? 2 : 3
  try {
    const dataUrl = await toPng(node, {
      width: A4_WIDTH_PX,
      height: fullHeight,
      pixelRatio,
      backgroundColor: '#f6f4ec',
      cacheBust: true,
      quality: 1,
      style: {
        transform: 'none',
        margin: '0',
        height: `${fullHeight}px`,
      },
    })
    return { dataUrl, fullHeight, slices }
  } finally {
    node.setAttribute('style', originalStyle)
  }
}

async function makeExport(
  documentData: SalesDocument | undefined,
  payments: Payment[],
  settings: CompanySettings,
  format: 'pdf' | 'png',
  payment?: Payment,
  statement?: StatementModel
) {
  const host = window.document.createElement('div')
  host.className = 'export-stage'
  window.document.body.appendChild(host)
  const reactRoot = createRoot(host)
  flushSync(() =>
    reactRoot.render(
      documentData ? (
        <DocumentCanvas document={documentData} payments={payments} settings={settings} payment={payment} />
      ) : (
        <DocumentCanvas statement={statement} />
      )
    )
  )
  // Give extra frame for SVG decor and font shapes to settle cleanly
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  await new Promise(resolve => setTimeout(resolve, 80))
  const node = host.querySelector<HTMLElement>('.paper-root')
  if (!node) {
    reactRoot.unmount()
    host.remove()
    throw new Error('Could not prepare the document preview.')
  }
  try {
    const { dataUrl, fullHeight, slices } = await renderPng(node)
    const filename = payment ? payment.number : documentData?.number || 'customer-statement'
    if (format === 'png') {
      saveDataUrl(dataUrl, `NexTone_${filename}.png`)
      return
    }
    const { jsPDF } = await import('jspdf')
    // Standard ISO A4 dimensions in points: 595.28 pt x 841.89 pt (210mm x 297mm)
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'pt',
      format: 'a4',
      compress: false,
    })
    const a4WidthPt = pdf.internal.pageSize.getWidth()
    const a4HeightPt = pdf.internal.pageSize.getHeight()

    if (fullHeight <= A4_HEIGHT_PX + 2 || slices.length <= 1) {
      pdf.addImage(dataUrl, 'PNG', 0, 0, a4WidthPt, a4HeightPt, undefined, 'FAST')
      pdf.save(`NexTone_${filename}.pdf`)
      return
    }

    const img = new Image()
    img.src = dataUrl
    await img.decode()
    const scale = img.naturalWidth / A4_WIDTH_PX
    const canvas = window.document.createElement('canvas')
    canvas.width = img.naturalWidth
    canvas.height = Math.round(A4_HEIGHT_PX * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Could not prepare multi-page PDF canvas.')

    slices.forEach((slice, index) => {
      ctx.fillStyle = '#f6f4ec'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      const srcY = Math.round(slice.startY * scale)
      const srcH = Math.min(img.naturalHeight - srcY, Math.round((slice.endY - slice.startY) * scale))
      const destY = Math.round(slice.topPad * scale)
      if (srcH > 0) {
        ctx.drawImage(img, 0, srcY, img.naturalWidth, srcH, 0, destY, canvas.width, srcH)
      }
      if (index > 0) pdf.addPage()
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, a4WidthPt, a4HeightPt, undefined, 'FAST')
    })

    pdf.save(`NexTone_${filename}.pdf`)
  } finally {
    reactRoot.unmount()
    host.remove()
  }
}

function saveDataUrl(dataUrl: string, filename: string) {
  const link = window.document.createElement('a')
  link.download = filename
  link.href = dataUrl
  link.click()
}

export async function downloadDocument(
  doc: SalesDocument,
  payments: Payment[],
  settings: CompanySettings,
  format: 'pdf' | 'png' = 'pdf',
  payment?: Payment
) {
  await makeExport(doc, payments, settings, format, payment)
}

export async function downloadStatement(
  statement: StatementModel,
  format: 'pdf' | 'png' = 'pdf'
) {
  await makeExport(undefined, statement.payments, statement.settings, format, undefined, statement)
}
