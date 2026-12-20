import {Widget} from './Apps'
import {useList} from '../lib/lookups'
import { useEffect, useState } from 'react'
import { api, money, type Row } from '../lib/api'
import { Notice, Stat } from '../components/ui'
import { startOfDay } from '../lib/dates'


const pct = (a: number, b: number) => (b ? Math.round(((a - b) / Math.abs(b)) * 100) : null)

/** Back Office home dashboard (F145): today vs yesterday, hourly sales, top products, tenders. */
export function Dashboard({ currency }: { currency: string }) {
  const widgets=useList('/v1/Widget')
  const [data, setData] = useState<Row | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    api
      .get<Row>('/v1/reports/dashboard?from=' + startOfDay().toISOString())
      .then(setData)
      .catch((e: Error) => setError(e.message))
  }, [])
  if (error) return <Notice error={error} />
  if (!data) return <p className="muted">Loading…</p>
  const c = data.current
  const p = data.previous
  const change = pct(c.netSales, p.netSales)
  const maxHour = Math.max(1, ...data.hourly.map((h: Row) => h.sales))
  const m = (v: number) => money(v, currency)
  return (
    <section>
      <div className="page-head">
        <h1>Dashboard</h1>
        <span className="muted">Today since midnight</span>
      </div>
      <div className="stats">
        <Stat label="Net sales" value={m(c.netSales)} sub={change === null ? 'no sales yesterday' : (change >= 0 ? '▲ ' : '▼ ') + Math.abs(change) + '% vs yesterday'} tone={change !== null && change < 0 ? 'down' : 'up'} />
        <Stat label="Transactions" value={c.transactions} sub={p.transactions + ' yesterday'} />
        <Stat label="Average sale" value={m(c.averageTransaction)} />
        <Stat label="Discounts" value={m(c.discounts)} />
        <Stat label="Refunds" value={m(c.refunds)} sub={c.refundCount + ' refunds'} />
        <Stat label="Open orders / tabs" value={data.openOrders.n} sub={m(data.openOrders.value)} />
        <Stat label="Low stock items" value={data.lowStockCount} tone={data.lowStockCount ? 'down' : undefined} sub={data.lowStockCount ? 'needs reordering' : 'all good'} />
      </div>
      <div className="grid2">
        <div className="card">
          <h3>Sales by hour</h3>
          {data.hourly.length === 0 && <p className="muted">No sales yet today.</p>}
          <div className="bars" role="list">
            {data.hourly.map((h: Row) => (
              <div key={h.key} className="bar-row" role="listitem">
                <span className="bar-label">{h.label}</span>
                <span className="bar" style={{ width: (h.sales / maxHour) * 100 + '%' }} />
                <span className="bar-value">{m(h.sales)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <h3>Top products</h3>
          <table className="compact">
            <thead>
              <tr>
                <th>Product</th>
                <th className="num">Qty</th>
                <th className="num">Sales</th>
              </tr>
            </thead>
            <tbody>
              {data.topProducts.map((t: Row) => (
                <tr key={t.key}>
                  <td>{t.label}</td>
                  <td className="num">{t.quantity}</td>
                  <td className="num">{m(t.sales)}</td>
                </tr>
              ))}
              {!data.topProducts.length && (
                <tr>
                  <td colSpan={3} className="empty">
                    No sales yet
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="card">
          <h3>Tenders</h3>
          <table className="compact">
            <tbody>
              {data.tenders.map((t: Row) => (
                <tr key={t.key}>
                  <td>{t.label}</td>
                  <td className="num">{t.count}</td>
                  <td className="num">{m(t.amount)}</td>
                </tr>
              ))}
              {!data.tenders.length && (
                <tr>
                  <td className="empty">No payments yet</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="card">
          <h3>Tax collected</h3>
          <p className="big">{m(c.tax)}</p>
          <p className="muted">Covers today: {c.covers}</p>
        </div>
      </div>
      {widgets.map(w=><Widget key={w.id} widget={w} currency={currency}/>)}
    </section>
  )
}
