import { useCallback, useEffect, useState } from 'react'
import { api, money, type Row } from '../lib/api'
import { useList } from '../lib/lookups'
import { Drawer, Notice, Stat } from '../components/ui'
import { startOfDay } from '../lib/dates'
import { InvoiceButton } from './Invoices'

/** Keys that hold integer minor-unit money in report rows. */
const MONEY_KEYS = new Set([
  'share','payouts','setAside','pending','approved','declined','merchantLoss','pool','distributed','serviceCharge','tip','deposits','maxCredit','currentBalance','tips','counted','variance','expected','gross', 'discounts', 'sales', 'tax', 'cost', 'net', 'profit', 'amount', 'value', 'total', 'changeGiven', 'lineTotal', 'perCover',
  'netSales', 'refunds', 'averageTransaction', 'openingFloat', 'expectedCash', 'countedCash', 'cashVariance', 'subtotal', 'discountTotal', 'taxTotal', 'paid',
])
const HIDDEN_KEYS = new Set(['key', 'id', 'businessId', 'deviceId', 'locationId', 'staffId', 'userId', 'endOfDayId', 'tenderTypeId', 'report', 'details', 'report_data', 'reportData'])

const prettify = (k: string) => k.replace(/([A-Z])/g, ' $1').replace(/[_-]/g, ' ').replace(/^./, (c) => c.toUpperCase())

const REPORT_GROUPS: Array<{ group: string; reports: Array<{ key: string; label: string }> }> = [
  {
    group: 'Sales',
    reports: [
      { key: 'sales-summary', label: 'Sales summary' },
      { key: 'products', label: 'By product' },
      { key: 'categories', label: 'By category' },
      { key: 'employees', label: 'By staff' },
      {key:'promotions',label:'Promotions'}, {key:'device-groups',label:'By device group'}, {key:'size',label:'By size'},
      { key: 'devices', label: 'By device' },
      { key: 'locations', label: 'By location' },
      { key: 'suppliers', label: 'By supplier' },
      { key: 'brands', label: 'By brand' },
      { key: 'customer-types', label: 'By customer type' },
      { key: 'dining-options', label: 'By dining option' },
      { key: 'eat-in-eat-out', label: 'Eat in / eat out' },
      { key: 'wet-dry', label: 'Wet / dry' },
      { key: 'modifiers', label: 'Modifiers' },
      { key: 'time-intervals', label: 'By hour' },
      { key: 'time-period', label: 'By day' },
      { key: 'time-comparison', label: 'Time comparison' },
      { key: 'covers', label: 'Covers' },
      { key: 'ordered-products', label: 'Ordered (unpaid) products' },
    ],
  },
  {
    group:'Accounting',reports:[{key:'bookkeeping',label:'Bookkeeping'},{key:'tax-day',label:'Daily tax'},{key:'tax-month',label:'Monthly tax'},{key:'tax-quarter',label:'Quarterly tax'},{key:'tax-year',label:'Year-end tax'},{key:'container-fees',label:'Container deposits'},{key:'tax-set-aside',label:'DAVO sales tax set-aside'}]
  },
  {
    group:'Customers',reports:[{key:'satisfaction',label:'Satisfaction'},{key:'customers',label:'Customer activity'},{key:'credit',label:'Credit balances'},{key:'signups',label:'Sign-ups'}]
  },
  {
    group: 'Banking',
    reports: [
      {key:'gratuities',label:'Gratuity by staff and tender'},
      {key:'tronc',label:'Tronc (tip distribution)'},
      {key:'payments',label:'Card payments with PSP reference'},
      {key:'offline-payments',label:'Offline card payments'},
      {key:'payouts',label:'Payouts (estimated)'},
      {key:'lottery',label:'Lottery sales and payouts'},
      { key: 'tenders', label: 'Tenders' },
      { key: 'end-of-day', label: 'End of day' },
      { key: 'float-adjustments', label: 'Float adjustments' },
      { key: 'petty-cash', label: 'Petty cash' },
      { key: 'no-sales', label: 'No sales' },
    ],
  },
  {
    group: 'Audit',
    reports: [
      { key: 'refunds', label: 'Refunds' },
      { key: 'voids', label: 'Voids' },
      { key: 'discounts', label: 'Discounts' },
    ],
  },
]

const isoDate = (d: Date) => {
  const x = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
  return x.toISOString().slice(0, 10)
}

function useRange() {
  const [from, setFrom] = useState(() => isoDate(startOfDay()))
  const [to, setTo] = useState(() => isoDate(new Date()))
  const qs = () => {
    const f = new Date(from + 'T00:00:00')
    const t = new Date(to + 'T00:00:00')
    t.setDate(t.getDate() + 1)
    return 'from=' + encodeURIComponent(f.toISOString()) + '&to=' + encodeURIComponent(t.toISOString())
  }
  const controls = (
    <>
      <label className="inline">
        From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
      </label>
      <label className="inline">
        To <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      </label>
    </>
  )
  return { from, to, qs, controls }
}

function fmt(k: string, v: unknown, currency: string) {
  if (v === null || v === undefined || v === '') return '—'
  if (MONEY_KEYS.has(k) && typeof v === 'number') return money(v, currency)
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  if (typeof v === 'string' && /^\d{4}-\d\d-\d\dT/.test(v)) return new Date(v).toLocaleString()
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v as string | number)
}

function AutoTable({ rows, totals, currency }: { rows: Row[]; totals?: Row; currency: string }) {
  if (!rows.length) return <p className="empty">No data for this period</p>
  const cols = Object.keys(rows[0]).filter((k) => !HIDDEN_KEYS.has(k) && (typeof rows[0][k] !== 'object' || rows[0][k] === null))
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c} className={typeof rows[0][c] === 'number' ? 'num' : ''}>
                {prettify(c)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {cols.map((c) => (
                <td key={c} className={typeof r[c] === 'number' ? 'num' : ''}>
                  {fmt(c, r[c], currency)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {totals && (
          <tfoot>
            <tr>
              {cols.map((c, i) => (
                <td key={c} className={typeof rows[0][c] === 'number' ? 'num' : ''}>
                  {i === 0 ? 'Total' : totals[c] !== undefined ? fmt(c, totals[c], currency) : ''}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}

/** Reports (F146-F148 + banking): pick a report, filter by date & location, export CSV. */
export function Reports({ currency, initial = 'sales-summary' }: { currency: string; initial?: string }) {
  const [key, setKey] = useState(initial)
  const range = useRange()
  const locations = useList('/v1/Location')
  const [locationId, setLocationId] = useState('')
  const query = range.qs() + (locationId ? '&locationId=' + locationId : '')
  const url = '/v1/reports/' + key + '?' + query
  // Results are tagged with the URL they belong to, so stale data is never shown while loading.
  const [result, setResult] = useState<{ url: string; data?: Row; error?: string }>({ url: '' })
  const [downloadError, setDownloadError] = useState('')
  useEffect(() => {
    let live = true
    api
      .get<Row>(url)
      .then((data) => live && setResult({ url, data }))
      .catch((e: Error) => live && setResult({ url, error: e.message }))
    return () => {
      live = false
    }
  }, [url])
  const data = result.url === url ? (result.data ?? null) : null
  const error = (result.url === url ? result.error : '') || downloadError
  const label = REPORT_GROUPS.flatMap((g) => g.reports).find((r) => r.key === key)?.label ?? key
  const m = (v: number) => money(v, currency)
  return (
    <section className="split">
      <nav className="subnav">
        {REPORT_GROUPS.map((g) => (
          <div key={g.group}>
            <h4>{g.group}</h4>
            {g.reports.map((r) => (
              <button key={r.key} className={r.key === key ? 'on' : ''} onClick={() => setKey(r.key)}>
                {r.label}
              </button>
            ))}
          </div>
        ))}
      </nav>
      <div className="grow">
        <div className="page-head">
          <h1>{label}</h1>
          <button className="secondary" onClick={() => !window.matchMedia('(pointer:fine)').matches?alert('Export from a laptop or desktop'):void api.download('/v1/reports/' + key + '?format=csv&' + query, key + '.csv').catch((e: Error) => setDownloadError(e.message))}>
            Export CSV
          </button>
          {data&&['docx','xlsx'].map(ext=><button className="secondary" key={ext} onClick={()=>void import('../lib/office').then(m=>m.exportTable(key,ext,data.items??[data]))}>{ext==='docx'?'Word':'Excel'}</button>)}
        </div>
        <div className="toolbar">
          {range.controls}
          <select value={locationId} onChange={(e) => setLocationId(e.target.value)} aria-label="Location">
            <option value="">All locations</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
        <Notice error={error} />
        {!data && !error && <p className="muted">Loading…</p>}
        {data && key === 'sales-summary' && (
          <div className="stats">
            <Stat label="Net sales" value={m(data.netSales)} />
            <Stat label="Sales" value={m(data.sales)} />
            <Stat label="Refunds" value={m(data.refunds)} sub={data.refundCount + ' refunds'} />
            <Stat label="Discounts" value={m(data.discounts)} />
            <Stat label="Tax" value={m(data.tax)} />
            <Stat label="Transactions" value={data.transactions} />
            <Stat label="Average sale" value={m(data.averageTransaction)} />
            <Stat label="Covers" value={data.covers} />
          </div>
        )}
        {data && key === 'time-comparison' && <TimeComparison data={data} currency={currency} />}
        {key==='end-of-day' && data?.items?.filter((r:Row)=>r.status==='closed').map((r:Row)=><details key={r.id}><summary>{r.referenceCode} · {r.deviceName}</summary><button onClick={()=>window.print()}>Print Z report</button>
          <p>{r.notes} · Net {m(r.report.net)} · Expected cash {m(r.report.expectedCash)}</p><AutoTable rows={r.report.tenders} currency={currency}/></details>)}
        {data?.note && <p className="muted">{String(data.note)}</p>}
        {data?.method && <p className="muted">Shared by {data.method === 'hours' ? 'hours clocked' : 'equal shares'}</p>}
        {data?.totals && data.items?.length > 0 && Object.keys(data.totals).some((k) => !(k in data.items[0])) && (
          <p className="muted">{Object.entries(data.totals as Row).map(([k, v]) => prettify(k) + ': ' + String(fmt(k, v, currency))).join(' · ')}</p>
        )}
        {data && Array.isArray(data.items) && <AutoTable rows={data.items} totals={data.totals} currency={currency} />}
      </div>
    </section>
  )
}

function TimeComparison({ data, currency }: { data: Row; currency: string }) {
  const rows: Row[] = Object.entries(data)
    .filter(([, v]) => v && typeof v === 'object' && !Array.isArray(v) && 'netSales' in (v as Row))
    .map(([k, v]) => ({ period: prettify(k), ...(v as Row) }))
  return <AutoTable rows={rows} currency={currency} />
}

const STATUS_FILTERS = [
  { key: 'completed', label: 'Completed' },
  { key: 'open,held,ordered', label: 'Open / held / ordered' },
  { key: 'cancelled', label: 'Cancelled' },
]

/** Transactions report (F146 "Completed / Held / Ordered" transactions) with detail drawer. */
export function Transactions({ currency }: { currency: string }) {
  const range = useRange()
  const [status, setStatus] = useState('completed')
  const [page, setPage] = useState(0)
  const [data, setData] = useState<{ total: number; items: Row[] } | null>(null)
  const [detail, setDetail] = useState<Row | null>(null)
  const [error, setError] = useState('')
  const query = range.qs()
  const load = useCallback(() => {
    api
      .get<{ total: number; items: Row[] }>('/v1/Transaction?status=' + status + '&' + query + '&limit=50&offset=' + page * 50)
      .then(setData)
      .catch((e: Error) => setError(e.message))
  }, [status, query, page])
  useEffect(load, [load])
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / 50))
  return (
    <section>
      <div className="page-head">
        <h1>Transactions</h1>
        <span className="muted">{data?.total ?? 0} found</span>
      </div>
      <div className="toolbar">
        <div className="segmented">
          {STATUS_FILTERS.map((s) => (
            <button key={s.key} className={status === s.key ? 'on' : ''} onClick={() => { setStatus(s.key); setPage(0) }}>
              {s.label}
            </button>
          ))}
        </div>
        {range.controls}
      </div>
      <Notice error={error} />
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Receipt</th>
              <th>Date</th>
              <th>Status</th>
              <th>Staff</th>
              <th>Device</th>
              <th>Table / tab</th>
              <th>Customer</th>
              <th className="num">Total</th>
            </tr>
          </thead>
          <tbody>
            {data?.items.map((t) => (
              <tr key={t.id} className="clickable" onClick={() => void api.get<Row>('/v1/Transaction/' + t.id).then(setDetail)}>
                <td>
                  {t.barcode}
                  {t.total < 0 && <span className="badge danger">refund</span>}
                </td>
                <td>{new Date(t.completedAt ?? t.createdAt).toLocaleString()}</td>
                <td>
                  <span className={'badge ' + t.status}>{t.status}</span>
                </td>
                <td>{t.staffName ?? '—'}</td>
                <td>{t.deviceName ?? '—'}</td>
                <td>{t.tableName ?? (t.tabNumber ? 'Tab ' + t.tabNumber + (t.tabName ? ' · ' + t.tabName : '') : '—')}</td>
                <td>{t.customerName || '—'}</td>
                <td className="num">{money(t.total, currency)}</td>
              </tr>
            ))}
            {data && !data.items.length && (
              <tr>
                <td colSpan={8} className="empty">
                  No transactions
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="pager">
        <button className="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>
          ‹ Prev
        </button>
        <span>
          Page {page + 1} of {pages}
        </span>
        <button className="secondary" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>
          Next ›
        </button>
      </div>
      {detail && <TransactionDetail t={detail} currency={currency} onClose={() => setDetail(null)} />}
    </section>
  )
}

function TransactionDetail({ t, currency, onClose }: { t: Row; currency: string; onClose: () => void }) {
  const m = (v: number) => money(v, currency)
  return (
    <Drawer title={'Transaction ' + t.barcode} onClose={onClose}>
      {t.customerId&&t.status==='completed'&&t.total>0&&<InvoiceButton transactionId={t.id} currency={currency}/>}
      <dl className="facts">
        <dt>Status</dt>
        <dd>{t.status}</dd>
        <dt>Date</dt>
        <dd>{new Date(t.completedAt ?? t.createdAt).toLocaleString()}</dd>
        <dt>Staff</dt>
        <dd>{t.staffName ?? '—'}</dd>
        <dt>Device</dt>
        <dd>{t.deviceName ?? '—'}</dd>
        <dt>Location</dt>
        <dd>{t.locationName}</dd>
        <dt>Dining option</dt>
        <dd>{prettify(t.diningOption)}</dd>
        {t.ticketNumber && (
          <>
            <dt>Ticket</dt>
            <dd>{t.ticketNumber}</dd>
          </>
        )}
        {t.customerName?.trim() && (
          <>
            <dt>Customer</dt>
            <dd>{t.customerName}</dd>
          </>
        )}
      </dl>
      <table className="lines">
        <tbody>
          {t.items.map((i: Row) => (
            <tr key={i.id} className={i.status === 'voided' ? 'voided' : ''}>
              <td className={i.parentItemId ? 'child' : ''}>
                {i.quantity} × {i.name}
                {i.notes && <small className="block">{i.notes}</small>}
                {i.discountAmount > 0 && <small className="block">Discount −{m(i.discountAmount)}</small>}
                {i.status === 'voided' && <small className="block">Voided</small>}
              </td>
              <td className="num">{m(i.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td>Subtotal</td>
            <td className="num">{m(t.subtotal)}</td>
          </tr>
          {t.discountTotal > 0 && (
            <tr>
              <td>Discounts</td>
              <td className="num">−{m(t.discountTotal)}</td>
            </tr>
          )}
          <tr>
            <td>Tax {t.isIncTax ? '(included)' : ''}</td>
            <td className="num">{m(t.taxTotal)}</td>
          </tr>
          <tr className="total">
            <td>Total</td>
            <td className="num">{m(t.total)}</td>
          </tr>
          {t.tenders.map((x: Row) => (
            <tr key={x.id}>
              <td>{x.name}{x.providerRef&&<small className="block">PSP reference · {x.providerRef}</small>}</td>
              <td className="num">{m(x.amount)}</td>
            </tr>
          ))}
          {t.changeGiven > 0 && (
            <tr>
              <td>Change</td>
              <td className="num">{m(t.changeGiven)}</td>
            </tr>
          )}
        </tfoot>
      </table>
    </Drawer>
  )
}
