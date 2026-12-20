import { useEffect, useState } from 'react'
import './App.css'
import { config } from './config'

type Section = 'Dashboard' | 'Products' | 'Inventory' | 'Staff' | 'Reports' | 'Devices' | 'Settings'
const SECTIONS: Section[] = ['Dashboard', 'Products', 'Inventory', 'Staff', 'Reports', 'Devices', 'Settings']

interface Peripheral {
  id: string
  name: string
  type: string
  driver?: string
  enabled?: boolean
}

interface BridgeDevice extends Peripheral {
  status: string
  connection: { kind: string; host?: string; port?: number; path?: string; printerId?: string }
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(res.statusText)
  return (await res.json()) as T
}

function Devices() {
  const [saved, setSaved] = useState<Peripheral[] | null>(null)
  const [live, setLive] = useState<BridgeDevice[] | null>(null)
  const [error, setError] = useState('')

  const load = () => {
    getJson<Peripheral[]>(config.apiUrl + '/peripherals')
      .then(setSaved)
      .catch(() => setSaved(null))
    getJson<BridgeDevice[]>(config.deviceServiceUrl + '/api/devices')
      .then(setLive)
      .catch((e: Error) => {
        setLive(null)
        setError('Device bridge not reachable: ' + e.message)
      })
  }

  useEffect(() => { load() }, [])

  const testPrint = async (id: string) => {
    await fetch(config.deviceServiceUrl + '/api/printers/' + id + '/test', { method: 'POST' })
  }

  return (
    <div>
      <div className="row">
        <h2>Devices & peripherals</h2>
        <button onClick={load}>Refresh</button>
      </div>
      {error && <p className="muted">{error}</p>}
      <h3>Live status from device bridge ({config.deviceServiceUrl})</h3>
      <table>
        <thead><tr><th>Name</th><th>Type</th><th>Driver</th><th>Connection</th><th>Status</th><th /></tr></thead>
        <tbody>
          {(live ?? []).map((d) => (
            <tr key={d.id}>
              <td>{d.name}</td><td>{d.type}</td><td>{d.driver}</td>
              <td>{d.connection.kind}{d.connection.host ? ' ' + d.connection.host + ':' + d.connection.port : ''}{d.connection.path ? ' ' + d.connection.path : ''}</td>
              <td><span className={'badge ' + d.status}>{d.status}</span></td>
              <td>{d.type.includes('printer') && d.type !== 'label-printer' && <button onClick={() => void testPrint(d.id)}>Test print</button>}</td>
            </tr>
          ))}
          {live && live.length === 0 && <tr><td colSpan={6}>No devices configured</td></tr>}
        </tbody>
      </table>
      <h3>Saved peripheral configuration from backend ({config.apiUrl})</h3>
      {saved === null ? <p className="muted">Backend not reachable or no configuration saved yet.</p> : (
        <ul>{saved.map((p) => <li key={p.id}>{p.name} ({p.type})</li>)}</ul>
      )}
    </div>
  )
}

function Placeholder({ title }: { title: string }) {
  const cards: Record<string, string[]> = {
    Dashboard: ['Today sales', 'Transactions', 'Average sale', 'Low stock items'],
    Products: ['Product list', 'Categories', 'Modifiers', 'Price bands'],
    Inventory: ['Stock levels', 'Stock adjustments', 'Purchase orders', 'Stock transfers'],
    Staff: ['Staff list', 'Roles & permissions', 'Clock in / out', 'Timesheets'],
    Reports: ['Sales report', 'Product report', 'Staff report', 'End of day'],
    Settings: ['Business details', 'Taxes', 'Receipts', 'Locations & devices'],
  }
  return (
    <div>
      <h2>{title}</h2>
      <div className="cards">
        {(cards[title] ?? []).map((c) => (
          <div className="card" key={c}><h3>{c}</h3><p className="muted">Placeholder - to be implemented</p></div>
        ))}
      </div>
    </div>
  )
}

export default function App() {
  const [section, setSection] = useState<Section>('Dashboard')
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">Back Office</div>
        <nav>
          {SECTIONS.map((s) => (
            <button key={s} className={s === section ? 'active' : ''} onClick={() => setSection(s)}>{s}</button>
          ))}
        </nav>
      </aside>
      <main className="content">
        {section === 'Devices' ? <Devices /> : <Placeholder title={section} />}
      </main>
    </div>
  )
}
