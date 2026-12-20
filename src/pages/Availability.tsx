import { useEffect, useState } from 'react'
import { api, type Row } from '../lib/api'
import { useList } from '../lib/lookups'
import { Notice } from '../components/ui'

/** Item availability ("86", F086) per location: products marked unavailable are blocked on that location's tills. */
export function Availability() {
  const locations = useList('/v1/Location')
  const [locationId, setLocationId] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const [products, setProducts] = useState<Row[]>([])
  const [term, setTerm] = useState('')
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const loc = locationId || locations[0]?.id || ''

  const load = (l: string) =>
    api
      .get<Row[]>('/v1/ProductAvailability?locationId=' + l)
      .then(setRows)
      .catch((e: Error) => setMsg({ error: e.message }))

  useEffect(() => {
    if (!loc) return
    let alive = true
    api
      .get<Row[]>('/v1/ProductAvailability?locationId=' + loc)
      .then((r) => alive && setRows(r))
      .catch((e: Error) => alive && setMsg({ error: e.message }))
    return () => {
      alive = false
    }
  }, [loc])

  useEffect(() => {
    if (!term.trim()) return
    let alive = true
    const t = setTimeout(() => {
      api
        .get<{ items: Row[] } | Row[]>('/v1/Product?limit=20&search=' + encodeURIComponent(term.trim()))
        .then((r) => alive && setProducts(Array.isArray(r) ? r : r.items))
        .catch(() => undefined)
    }, 250)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [term])

  const set = async (productId: string, available: boolean) => {
    try {
      await api.put('/v1/ProductAvailability/' + productId, { available, locationId: loc })
      setMsg({ ok: available ? 'Product is available again' : "Product 86'd" })
      await load(loc)
    } catch (e) {
      setMsg({ error: (e as Error).message })
    }
  }

  const off = new Set(rows.map((r) => r.productId))
  return (
    <div className="page">
      <div className="page-head">
        <h1>Item availability (86)</h1>
        <select value={loc} onChange={(e) => setLocationId(e.target.value)}>
          {locations.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </div>
      <p className="muted">Products marked unavailable cannot be sold on this location's tills until they are made available again. Staff can also do this on the till.</p>
      <Notice {...msg} />
      <h2>Unavailable now</h2>
      <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Product</th>
            <th>Since</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.productId}>
              <td>{r.name}</td>
              <td>{new Date(r.since).toLocaleString()}</td>
              <td>
                <button className="secondary" onClick={() => void set(r.productId, true)}>
                  Make available
                </button>
              </td>
            </tr>
          ))}
          {!rows.length && (
            <tr>
              <td colSpan={3} className="muted">
                Everything is available.
              </td>
            </tr>
          )}
        </tbody>
      </table>
      </div>
      <h2>Mark a product unavailable</h2>
      <input placeholder="Search products" value={term} onChange={(e) => setTerm(e.target.value)} />
      <ul className="plain-list">
        {term.trim() &&
          products.map((p) => (
            <li key={p.id}>
              <span>{p.name}</span>
              <button className="danger" disabled={off.has(p.id)} onClick={() => void set(p.id, false)}>
                {off.has(p.id) ? "86'd" : '86 it'}
              </button>
            </li>
          ))}
      </ul>
    </div>
  )
}
