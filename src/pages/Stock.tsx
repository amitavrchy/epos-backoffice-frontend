import { useCallback, useEffect, useState } from 'react'
import { api, money, type Row } from '../lib/api'
import { useList } from '../lib/lookups'
import { Drawer, Notice } from '../components/ui'
import { exportCsv } from '../lib/form'

/** Stock levels per location (F089) with Adjust Stock (F090). */
export function StockLevels({ currency }: { currency: string }) {
  const locations = useList('/v1/Location')
  const [locationId, setLocationId] = useState('')
  const [search, setSearch] = useState('')
  const [lowOnly, setLowOnly] = useState(false)
  const [data, setData] = useState<Row | null>(null)
  const [adjust, setAdjust] = useState<Row | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    const qs = new URLSearchParams()
    if (locationId) qs.set('locationId', locationId)
    if (search) qs.set('search', search)
    if (lowOnly) qs.set('lowOnly', 'true')
    api
      .get<Row>('/v1/Inventory/stocks?' + qs.toString())
      .then((d) => {
        setData(d)
        if (!locationId) setLocationId(d.location.id)
      })
      .catch((e: Error) => setError(e.message))
  }, [locationId, search, lowOnly])
  useEffect(() => {
    const t = setTimeout(load, 200)
    return () => clearTimeout(t)
  }, [load])

  const items: Row[] = data?.items ?? []
  const value = items.reduce((s, i) => s + Math.max(0, i.stockValue), 0)
  return (
    <section>
      <div className="page-head">
        <h1>Stock levels</h1>
        <span className="muted">Stock value at cost: {money(value, currency)}</span>
      </div>
      <Notice error={error} />
      <div className="toolbar">
        <select value={locationId} onChange={(e) => setLocationId(e.target.value)} aria-label="Location">
          {locations.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
        <input type="search" placeholder="Search name, barcode, SKU" value={search} onChange={(e) => setSearch(e.target.value)} />
        <label className="check inline">
          <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} /> Low stock only
        </label>
        <span className="spacer" />
        <button
          className="secondary"
          onClick={() =>
            exportCsv(
              'stock.csv',
              [
                { key: 'name', label: 'Product' },
                { key: 'currentStock', label: 'Stock' },
                { key: 'minStock', label: 'Min' },
                { key: 'maxStock', label: 'Max' },
              ],
              items,
              (k, r) => String(r[k] ?? ''),
            )
          }
        >
          Export
        </button>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>Category</th>
              <th>Supplier</th>
              <th className="num">Stock</th>
              <th className="num">Min</th>
              <th className="num">Max</th>
              <th className="num">Value</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.productId} className={i.isNegative ? 'row-danger' : i.isLow ? 'row-warn' : ''}>
                <td>{i.name}</td>
                <td>{i.categoryName ?? '—'}</td>
                <td>{i.supplierName ?? '—'}</td>
                <td className="num">
                  {i.currentStock} {i.isLow && <span className="badge warn">low</span>}
                  {i.isNegative && <span className="badge danger">negative</span>}
                </td>
                <td className="num">{i.minStock ?? '—'}</td>
                <td className="num">{i.maxStock ?? '—'}</td>
                <td className="num">{money(i.stockValue, currency)}</td>
                <td className="right">
                  <button className="pill" onClick={() => setAdjust(i)}>
                    Adjust
                  </button>
                </td>
              </tr>
            ))}
            {!items.length && (
              <tr>
                <td colSpan={8} className="empty">
                  No stock-tracked products
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {adjust && <AdjustDrawer item={adjust} locationId={locationId} onClose={() => setAdjust(null)} onSaved={() => { setAdjust(null); load() }} />}
    </section>
  )
}

function AdjustDrawer({ item, locationId, onClose, onSaved }: { item: Row; locationId: string; onClose: () => void; onSaved: () => void }) {
  const [mode, setMode] = useState<'add' | 'set'>('add')
  const [qty, setQty] = useState('')
  const [reason, setReason] = useState('')
  const [cost, setCost] = useState('')
  const [min, setMin] = useState(item.minStock ?? '')
  const [max, setMax] = useState(item.maxStock ?? '')
  const [alerts, setAlerts] = useState<boolean>(item.alerts)
  const [review, setReview] = useState(false)
  const [error, setError] = useState('')
  const next = qty === '' ? item.currentStock : mode === 'add' ? item.currentStock + Number(qty) : Number(qty)
  const save = async () => {
    try {
      const body: Row = { locationId, mode, reason: reason || undefined, alerts, minStock: min === '' ? null : Number(min), maxStock: max === '' ? null : Number(max) }
      if (qty !== '') body.quantity = Number(qty)
      if (cost !== '') body.costPrice = Math.round(Number(cost) * 100)
      await api.post('/v1/Inventory/' + item.productId + '/Update', body)
      onSaved()
    } catch (e) {
      setError((e as Error).message)
      setReview(false)
    }
  }
  return (
    <Drawer
      title={'Adjust stock: ' + item.name}
      onClose={onClose}
      footer={
        review ? (
          <>
            <button className="secondary" onClick={() => setReview(false)}>
              Back
            </button>
            <button className="primary" onClick={() => void save()}>
              Confirm adjustment
            </button>
          </>
        ) : (
          <button className="primary" onClick={() => setReview(true)}>
            Review
          </button>
        )
      }
    >
      <Notice error={error} />
      {review ? (
        <div className="review">
          <p>
            Stock <strong>{item.currentStock}</strong> → <strong>{next}</strong>
          </p>
          {reason && <p>Reason: {reason}</p>}
          <p>
            Min {min === '' ? '—' : min} / Max {max === '' ? '—' : max} · Alerts {alerts ? 'on' : 'off'}
          </p>
        </div>
      ) : (
        <>
          <div className="segmented">
            <button className={mode === 'add' ? 'on' : ''} onClick={() => setMode('add')}>
              Add / remove
            </button>
            <button className={mode === 'set' ? 'on' : ''} onClick={() => setMode('set')}>
              Set to
            </button>
          </div>
          <div className="field">
            <label htmlFor="adj-q">{mode === 'add' ? 'Quantity to add (negative to remove)' : 'New stock level'}</label>
            <input id="adj-q" type="number" step={item.productType === 'standard' ? '1' : '0.001'} value={qty} onChange={(e) => setQty(e.target.value)} />
            <small>Current: {item.currentStock}</small>
          </div>
          <div className="field">
            <label htmlFor="adj-r">Reason (optional)</label>
            <input id="adj-r" value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="adj-c">Cost price (optional)</label>
            <input id="adj-c" type="number" step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="adj-min">Min stock</label>
            <input id="adj-min" type="number" value={min} onChange={(e) => setMin(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="adj-max">Max stock</label>
            <input id="adj-max" type="number" value={max} onChange={(e) => setMax(e.target.value)} />
          </div>
          <label className="check">
            <input type="checkbox" checked={alerts} onChange={(e) => setAlerts(e.target.checked)} /> Low-stock email alerts
          </label>
        </>
      )}
    </Drawer>
  )
}

/** Stock takes (F091): create by category/supplier/wet-dry, count with Add To / Set, quick scan, complete. */
export function StockTakes({ currency }: { currency: string }) {
  const [list, setList] = useState<Row[]>([])
  const [active, setActive] = useState<Row | null>(null)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')
  const load = useCallback(() => {
    void api.get<Row[]>('/v1/StockTake').then(setList).catch((e: Error) => setError(e.message))
  }, [])
  useEffect(load, [load])
  const open = async (id: string) => setActive(await api.get<Row>('/v1/StockTake/' + id))
  if (active) return <StockTakeSheet st={active} currency={currency} onBack={() => { setActive(null); load() }} onChange={setActive} />
  return (
    <section>
      <div className="page-head">
        <h1>Stock takes</h1>
        <button className="primary" onClick={() => setCreating(true)}>
          New stock take
        </button>
      </div>
      <Notice error={error} />
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Reference</th>
              <th>Location</th>
              <th>Items</th>
              <th>Status</th>
              <th>Created</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((s) => (
              <tr key={s.id}>
                <td>{s.referenceNumber}</td>
                <td>{s.locationName}</td>
                <td>{s.itemCount}</td>
                <td>
                  <span className={'badge ' + s.status}>{s.status}</span>
                </td>
                <td>{new Date(s.createdAt).toLocaleString()}</td>
                <td className="right">
                  <button className="pill" onClick={() => void open(s.id)}>
                    {s.status === 'open' ? 'Count' : 'View'}
                  </button>
                </td>
              </tr>
            ))}
            {!list.length && (
              <tr>
                <td colSpan={6} className="empty">
                  No stock takes yet
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {creating && (
        <NewStockTake
          onClose={() => setCreating(false)}
          onCreated={(st) => {
            setCreating(false)
            setActive(st)
          }}
        />
      )}
    </section>
  )
}

function NewStockTake({ onClose, onCreated }: { onClose: () => void; onCreated: (st: Row) => void }) {
  const locations = useList('/v1/Location')
  const categories = useList('/v1/Category')
  const suppliers = useList('/v1/Supplier')
  const [f, setF] = useState<Row>({ locationId: '', categoryId: '', supplierId: '', wet: '', note: '' })
  const [error, setError] = useState('')
  const create = async () => {
    try {
      const body: Row = { note: f.note || undefined }
      if (f.locationId) body.locationId = f.locationId
      if (f.categoryId) body.categoryId = f.categoryId
      if (f.supplierId) body.supplierId = f.supplierId
      if (f.wet) body.isWet = f.wet === 'wet'
      onCreated(await api.post<Row>('/v1/StockTake', body))
    } catch (e) {
      setError((e as Error).message)
    }
  }
  const sel = (key: string, labelText: string, rows: Row[]) => (
    <div className="field">
      <label htmlFor={'st-' + key}>{labelText}</label>
      <select id={'st-' + key} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })}>
        <option value="">— any —</option>
        {rows.map((r) => (
          <option key={r.id} value={r.id}>
            {r.name}
          </option>
        ))}
      </select>
    </div>
  )
  return (
    <Drawer
      title="New stock take"
      onClose={onClose}
      footer={
        <button className="primary" onClick={() => void create()}>
          Create list
        </button>
      }
    >
      <Notice error={error} />
      {sel('locationId', 'Location', locations)}
      {sel('categoryId', 'Category', categories)}
      {sel('supplierId', 'Supplier', suppliers)}
      <div className="field">
        <label htmlFor="st-wet">Wet / dry</label>
        <select id="st-wet" value={f.wet} onChange={(e) => setF({ ...f, wet: e.target.value })}>
          <option value="">— any —</option>
          <option value="wet">Wet</option>
          <option value="dry">Dry</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor="st-note">Note</label>
        <input id="st-note" value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} />
      </div>
    </Drawer>
  )
}

function StockTakeSheet({ st, currency, onBack, onChange }: { st: Row; currency: string; onBack: () => void; onChange: (s: Row) => void }) {
  const [mode, setMode] = useState<'add' | 'set'>('set')
  const [scan, setScan] = useState('')
  const [error, setError] = useState('')
  const editable = st.status === 'open'
  const count = async (items: Row[]) => {
    try {
      onChange(await api.put<Row>('/v1/StockTake/' + st.id + '/items', { items }))
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }
  return (
    <section>
      <div className="page-head">
        <div>
          <button className="link" onClick={onBack}>
            ← Stock takes
          </button>
          <h1>
            {st.referenceNumber} · {st.locationName}
          </h1>
          <span className="muted">
            Counted {st.totals.counted} of {st.totals.items} · Variance value {money(st.totals.varianceValue, currency)}
          </span>
        </div>
        {editable && (
          <div className="actions">
            <button className="secondary" onClick={() => void api.post('/v1/StockTake/' + st.id + '/cancel').then(onBack)}>
              Cancel stock take
            </button>
            <button
              className="primary"
              onClick={() => {
                if (confirm('Complete the stock take? Counted lines will set stock levels.')) void api.post<Row>('/v1/StockTake/' + st.id + '/complete').then(onChange).catch((e: Error) => setError(e.message))
              }}
            >
              Complete
            </button>
          </div>
        )}
      </div>
      <Notice error={error} />
      {editable && (
        <div className="toolbar">
          <div className="segmented">
            <button className={mode === 'set' ? 'on' : ''} onClick={() => setMode('set')}>
              Set
            </button>
            <button className={mode === 'add' ? 'on' : ''} onClick={() => setMode('add')}>
              Add to
            </button>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (scan.trim()) void count([{ barcode: scan.trim(), quantity: 1, mode: 'add' }])
              setScan('')
            }}
          >
            <input placeholder="Quick scan barcode (+1)" value={scan} onChange={(e) => setScan(e.target.value)} />
          </form>
        </div>
      )}
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>Barcode</th>
              <th className="num">Expected</th>
              <th className="num">Actual</th>
              <th className="num">Variance</th>
              <th className="num">Value</th>
            </tr>
          </thead>
          <tbody>
            {st.items.map((i: Row) => (
              <tr key={i.id} className={i.variance ? (i.variance < 0 ? 'row-danger' : 'row-warn') : ''}>
                <td>{i.name}</td>
                <td>{i.barcode ?? '—'}</td>
                <td className="num">{i.expected}</td>
                <td className="num">
                  {editable ? (
                    <input
                      className="qty-input"
                      type="number"
                      defaultValue={mode === 'set' ? (i.counted ?? '') : ''}
                      key={i.counted + mode}
                      placeholder={mode === 'add' ? '+' : ''}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                      }}
                      onBlur={(e) => {
                        if (e.target.value !== '' && !(mode === 'set' && Number(e.target.value) === i.counted)) void count([{ productId: i.productId, quantity: Number(e.target.value), mode }])
                      }}
                    />
                  ) : (
                    (i.counted ?? '—')
                  )}
                </td>
                <td className="num">{i.variance ?? '—'}</td>
                <td className="num">{i.varianceValue === null ? '—' : money(i.varianceValue, currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
