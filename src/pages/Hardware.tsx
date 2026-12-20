import { useCallback, useEffect, useState } from 'react'
import { config } from '../config'
import { api, type Row } from '../lib/api'
import { Notice } from '../components/ui'

interface BridgeDevice {
  id: string
  name: string
  type: string
  driver?: string
  status: string
  connection: { kind: string; host?: string; port?: number; path?: string; printerId?: string }
}

/**
 * Hardware status (F172-F175 support): live devices reported by the local device bridge, plus the
 * peripheral configuration saved for this business. The bridge ships with simulators; real hardware
 * has not been verified.
 */
export function Hardware() {
  const [live, setLive] = useState<BridgeDevice[] | null>(null)
  const [saved, setSaved] = useState<Row[] | null>(null)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')

  const load = useCallback(() => {
    api
      .get<Row[]>('/v1/peripherals')
      .then(setSaved)
      .catch(() => setSaved(null))
    fetch(config.deviceServiceUrl + '/api/devices')
      .then((r) => (r.ok ? (r.json() as Promise<BridgeDevice[]>) : Promise.reject(new Error(r.statusText))))
      .then((d) => {
        setLive(d)
        setError('')
      })
      .catch((e: Error) => {
        setLive(null)
        setError('Device bridge not reachable at ' + config.deviceServiceUrl + ': ' + e.message)
      })
  }, [])
  useEffect(load, [load])

  const testPrint = async (id: string) => {
    setOk('')
    try {
      const r = await fetch(config.deviceServiceUrl + '/api/printers/' + id + '/test', { method: 'POST' })
      if (!r.ok) throw new Error(r.statusText)
      setOk('Test page sent to ' + id)
    } catch (e) {
      setError('Test print failed: ' + (e as Error).message)
    }
  }

  return (
    <section>
      <div className="page-head">
        <h1>Hardware</h1>
        <button className="secondary" onClick={load}>
          Refresh
        </button>
      </div>
      <Notice error={error} ok={ok} />
      <p className="muted">Live status from the device bridge on this computer. Order printer routing per device is configured under Setup → Printers.</p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Type</th>
              <th>Driver</th>
              <th>Connection</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {(live ?? []).map((d) => (
              <tr key={d.id}>
                <td>{d.name}</td>
                <td>{d.type}</td>
                <td>{d.driver ?? '—'}</td>
                <td>
                  {d.connection.kind}
                  {d.connection.host ? ' ' + d.connection.host + ':' + d.connection.port : ''}
                  {d.connection.path ? ' ' + d.connection.path : ''}
                </td>
                <td>
                  <span className={'badge ' + d.status}>{d.status}</span>
                </td>
                <td className="right">
                  {d.type.includes('printer') && d.type !== 'label-printer' && (
                    <button className="pill" onClick={() => void testPrint(d.id)}>
                      Test print
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {live && !live.length && (
              <tr>
                <td colSpan={6} className="empty">
                  No devices configured in the bridge
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <h3>Saved peripheral configuration</h3>
      {saved === null ? (
        <p className="muted">Could not load saved configuration.</p>
      ) : saved.length ? (
        <ul>
          {saved.map((p) => (
            <li key={p.id}>
              {p.name} ({p.type})
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">No peripheral configuration saved yet.</p>
      )}
    </section>
  )
}
