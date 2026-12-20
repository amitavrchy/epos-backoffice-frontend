import { useEffect, useState } from 'react'
import { api, money, type Row } from '../lib/api'
import { canPrintA4, printInvoice } from '../lib/invoice'
import { Notice } from '../components/ui'

/** Issue (or re-open) the numbered invoice for a completed customer sale, then print it. */
export function InvoiceButton({ transactionId, currency }: { transactionId: string; currency: string }) {
  const [error, setError] = useState('')
  const [number, setNumber] = useState('')
  const go = async () => {
    setError('')
    if (!canPrintA4()) return setError('Print invoices from a laptop or desktop')
    try {
      const inv = await api.post<Row>('/v1/Transaction/' + transactionId + '/invoice', {})
      setNumber(inv.number)
      printInvoice(inv, currency)
    } catch (e) {
      setError((e as Error).message)
    }
  }
  return (
    <p>
      <button className="primary" onClick={() => void go()}>
        {number ? 'Reprint invoice ' + number : 'Invoice (A4)'}
      </button>
      {error && <span role="alert"> {error}</span>}
    </p>
  )
}

export function InvoicesPage({ currency }: { currency: string }) {
  const [rows, setRows] = useState<Row[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    api.get<Row[]>('/v1/invoices').then(setRows).catch((e: Error) => setError(e.message))
  }, [])
  const open = async (id: string) => {
    if (!canPrintA4()) return setError('Print invoices from a laptop or desktop')
    try {
      printInvoice(await api.get<Row>('/v1/invoices/' + id), currency)
    } catch (e) {
      setError((e as Error).message)
    }
  }
  return (
    <section>
      <div className="page-head">
        <h1>Invoices</h1>
      </div>
      <p className="muted">Issue invoices from a completed customer sale under Reports › Transactions. Invoice numbers are not printed on receipts.</p>
      <Notice error={error} />
      {!rows ? (
        <p className="muted">Loading…</p>
      ) : (
        <table className="data">
          <thead>
            <tr>
              <th>Number</th>
              <th>Customer</th>
              <th>Issued</th>
              <th>Due</th>
              <th className="num">Total</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{r.number}</td>
                <td>{r.businessName || r.customerName}</td>
                <td>{new Date(r.issuedAt).toLocaleDateString()}</td>
                <td>{new Date(r.dueAt).toLocaleDateString()}</td>
                <td className="num">{money(r.total, currency)}</td>
                <td>
                  <button className="secondary" onClick={() => void open(r.id)}>
                    Print
                  </button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="muted">
                  No invoices yet
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}
    </section>
  )
}
