import { useCallback, useEffect, useState } from 'react'
import { browserSupportsWebAuthn, startRegistration } from '@simplewebauthn/browser'
import { api, getSession, type Row } from '../lib/api'
import { Notice } from '../components/ui'

/** F135: manage passkeys for the signed-in Back Office user. */
export function Security() {
  const [keys, setKeys] = useState<Row[]>([])
  const [name, setName] = useState('')
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const load = useCallback(() => {
    api.get<Row[]>('/v1/auth/passkeys').then(setKeys).catch((e: Error) => setMsg({ error: e.message }))
  }, [])
  useEffect(load, [load])
  const add = async () => {
    setMsg({})
    try {
      const options = await api.post<Row>('/v1/auth/passkeys/register/options')
      const response = await startRegistration({ optionsJSON: options as Parameters<typeof startRegistration>[0]['optionsJSON'] })
      await api.post('/v1/auth/passkeys/register', { response, name: name || 'Passkey' })
      setName('')
      setMsg({ ok: 'Passkey added. You can now sign in without a password on this device.' })
      load()
    } catch (e) {
      setMsg({ error: (e as Error).message })
    }
  }
  const remove = async (id: string) => {
    if (!confirm('Remove this passkey?')) return
    try {
      await api.del('/v1/auth/passkeys/' + encodeURIComponent(id))
      load()
    } catch (e) {
      setMsg({ error: (e as Error).message })
    }
  }
  return (
    <section>
      <div className="page-head">
        <h1>Passkeys and sign-in</h1>
      </div>
      <Notice {...msg} />
      <div className="card">
        <h2>Passkeys</h2>
        <p className="muted">Sign in with your device's screen lock or a security key instead of a password. Passkeys also satisfy the authenticator check.</p>
        {!browserSupportsWebAuthn() && <p className="notice warn">This browser does not support passkeys.</p>}
        <table className="data">
          <tbody>
            {keys.map((k) => (
              <tr key={k.id}>
                <td>{k.name}</td>
                <td className="muted">Added {new Date(k.createdAt).toLocaleDateString()}</td>
                <td className="muted">{k.lastUsedAt ? 'Last used ' + new Date(k.lastUsedAt).toLocaleString() : 'Never used'}</td>
                <td>
                  <button className="pill danger" onClick={() => void remove(k.id)}>
                    Remove
                  </button>
                </td>
              </tr>
            ))}
            {keys.length === 0 && (
              <tr>
                <td className="muted">No passkeys yet</td>
              </tr>
            )}
          </tbody>
        </table>
        <div className="row">
          <input placeholder="Name, e.g. Office laptop" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
          <button className="primary" disabled={!browserSupportsWebAuthn()} onClick={() => void add()}>
            Add passkey
          </button>
        </div>
      </div>
      <div className="card">
        <h2>Sign in with a QR code</h2>
        <p className="muted">On the sign-in screen of another computer choose "Sign in with QR code" and scan it with this signed-in phone or tablet. You will be asked to approve the sign-in here.</p>
      </div>
    </section>
  )
}

/** Opened from the QR code on another browser's sign-in screen (#/qr-approve/<id>). */
export function QrApprove({ id }: { id: string }) {
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const session = getSession()
  const approve = async () => {
    try {
      await api.post('/v1/auth/qr/' + encodeURIComponent(id) + '/approve')
      setMsg({ ok: 'Approved. The other screen is now signed in.' })
    } catch (e) {
      setMsg({ error: (e as Error).message })
    }
  }
  return (
    <div className="login">
      <div className="login-card">
        <h1>Approve sign-in?</h1>
        <p>
          Another browser is asking to sign in to Back Office as <strong>{session?.user.email}</strong>. Only approve if you started this sign-in yourself.
        </p>
        <Notice {...msg} />
        {!msg.ok && (
          <button className="primary wide" onClick={() => void approve()}>
            Approve sign-in
          </button>
        )}
        <a href="#/dashboard">Back to Back Office</a>
      </div>
    </div>
  )
}

/** F060 Payments Lite vs full setup, and the card tenders it affects. */
export function PaymentsSetup() {
  const [data, setData] = useState<Row | null>(null)
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  useEffect(() => {
    api.get<Row>('/v1/payments/setup').then(setData).catch((e: Error) => setMsg({ error: e.message }))
  }, [])
  const choose = async (mode: 'lite' | 'full') => {
    try {
      setData(await api.post<Row>('/v1/payments/setup', { mode }))
      setMsg({ ok: mode === 'lite' ? 'Payments Lite is on' : 'Full payments setup is on' })
    } catch (e) {
      setMsg({ error: (e as Error).message })
    }
  }
  if (!data) return <Notice {...msg} />
  return (
    <section>
      <div className="page-head">
        <h1>Payments setup</h1>
      </div>
      <Notice {...msg} />
      <div className="grid2">
        <div className={'card' + (data.paymentsMode === 'lite' ? ' selected' : '')}>
          <h2>Payments Lite</h2>
          <p>No terminal pairing. Take card payments on a card machine and record them with the Standalone Payments tender. Integrated card tenders are switched off.</p>
          <button className="primary" disabled={data.paymentsMode === 'lite'} onClick={() => void choose('lite')}>
            {data.paymentsMode === 'lite' ? 'Current setup' : 'Use Payments Lite'}
          </button>
        </div>
        <div className={'card' + (data.paymentsMode === 'full' ? ' selected' : '')}>
          <h2>Full payments</h2>
          <p>Integrated card terminal paired through the device bridge, with card refunds, tipping, pre-authorisation and store-and-forward.</p>
          <button className="primary" disabled={data.paymentsMode === 'full'} onClick={() => void choose('full')}>
            {data.paymentsMode === 'full' ? 'Current setup' : 'Use full payments'}
          </button>
        </div>
      </div>
      <div className="card">
        <h2>Card tenders</h2>
        <table className="data">
          <tbody>
            {(data.tenders as Row[]).map((t) => (
              <tr key={t.id}>
                <td>{t.name}</td>
                <td>{t.isIntegrated ? 'Integrated' : t.standalone ? 'Standalone Payments' : 'Card machine'}</td>
                <td>{t.isEnabled ? 'Enabled' : 'Disabled'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted">
          Payouts: {data.payoutSchedule === 'next_day' ? 'next day' : 'standard'}
          {data.payoutAccountLast4 ? ' to account ending ' + data.payoutAccountLast4 : ''}. Change these under Company & receipts. See Reports › Banking for payouts
          {' '}and card payments with PSP references. No live payment provider is connected, so payout figures are estimates.
        </p>
      </div>
    </section>
  )
}
