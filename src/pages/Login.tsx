import { useEffect, useRef, useState } from 'react'
import { browserSupportsWebAuthn, startAuthentication } from '@simplewebauthn/browser'
import QRCode from 'qrcode'
import { api, setSession, type Row, type Session } from '../lib/api'
import { Notice } from '../components/ui'

declare global {
  interface Window {
    google?: { accounts: { id: { initialize: (o: { client_id: string; callback: (r: { credential: string }) => void }) => void; renderButton: (el: HTMLElement, o: Row) => void } } }
    AppleID?: { auth: { init: (o: Row) => void; signIn: () => Promise<{ authorization: { id_token: string } }> } }
  }
}

const loadScript = (src: string) =>
  new Promise<void>((resolve, reject) => {
    if (document.querySelector('script[src="' + src + '"]')) return resolve()
    const el = document.createElement('script')
    el.src = src
    el.async = true
    el.onload = () => resolve()
    el.onerror = () => reject(new Error('Could not load ' + src))
    document.head.appendChild(el)
  })

const startSession = (s: Session) => setSession({ accessToken: s.accessToken, refreshToken: s.refreshToken, user: s.user, business: s.business })

/**
 * F135 sign-in alternatives: passkey, QR code approved from a signed-in phone, and Google / Apple when the server
 * has client IDs configured (buttons stay hidden otherwise).
 */
function PasswordlessOptions({ code, onError }: { code: string; onError: (e: string) => void }) {
  const [qr, setQr] = useState<{ id: string; pollSecret: string; image: string } | null>(null)
  const [sso, setSso] = useState<Row>({})
  const googleRef = useRef<HTMLDivElement>(null)
  const codeRef = useRef(code)
  useEffect(() => {
    codeRef.current = code
  }, [code])

  useEffect(() => {
    api.get<Row>('/v1/auth/sso/config').then(setSso).catch(() => setSso({}))
  }, [])

  useEffect(() => {
    const clientId = sso.google?.clientId as string | undefined
    if (!clientId || !googleRef.current) return
    const el = googleRef.current
    loadScript('https://accounts.google.com/gsi/client')
      .then(() => {
        window.google?.accounts.id.initialize({
          client_id: clientId,
          callback: (r) => void api.post<Session>('/v1/auth/sso/google', { idToken: r.credential, code: codeRef.current }).then(startSession, (e: Error) => onError(e.message)),
        })
        window.google?.accounts.id.renderButton(el, { theme: 'outline', size: 'large', text: 'signin_with' })
      })
      .catch((e: Error) => onError(e.message))
  }, [sso, onError])

  useEffect(() => {
    if (!qr) return
    let stopped = false
    const timer = setInterval(() => {
      api
        .post<Row>('/v1/auth/qr/' + qr.id + '/poll', { pollSecret: qr.pollSecret, code: codeRef.current })
        .then((r) => {
          if (!stopped && r.status === 'approved') startSession(r as unknown as Session)
        })
        .catch((e: Error) => {
          // Keep polling while the approver's account still needs the authenticator code typed here.
          if (/authenticator/i.test(e.message)) return onError(e.message + ' (type it above)')
          stopped = true
          clearInterval(timer)
          setQr(null)
          onError(e.message)
        })
    }, 2000)
    return () => {
      stopped = true
      clearInterval(timer)
    }
  }, [qr, onError])

  const passkey = async () => {
    try {
      const options = await api.post<Row>('/v1/auth/passkeys/login/options')
      const { challengeId, ...optionsJSON } = options
      const response = await startAuthentication({ optionsJSON: optionsJSON as Parameters<typeof startAuthentication>[0]['optionsJSON'] })
      startSession(await api.post<Session>('/v1/auth/passkeys/login', { challengeId, response }))
    } catch (e) {
      onError((e as Error).message)
    }
  }
  const startQr = async () => {
    try {
      const r = await api.post<Row>('/v1/auth/qr/start')
      const url = window.location.origin + window.location.pathname + '#/qr-approve/' + r.id
      setQr({ id: r.id, pollSecret: r.pollSecret, image: await QRCode.toDataURL(url, { width: 220 }) })
    } catch (e) {
      onError((e as Error).message)
    }
  }
  const apple = async () => {
    try {
      await loadScript('https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js')
      window.AppleID?.auth.init({ clientId: sso.apple.clientId, scope: 'email', redirectURI: window.location.origin, usePopup: true })
      const r = await window.AppleID!.auth.signIn()
      startSession(await api.post<Session>('/v1/auth/sso/apple', { idToken: r.authorization.id_token, code: codeRef.current }))
    } catch (e) {
      onError((e as Error).message)
    }
  }
  return (
    <div className="passwordless">
      <p className="muted center">or</p>
      {browserSupportsWebAuthn() && (
        <button type="button" className="secondary wide" onClick={() => void passkey()}>
          Sign in with a passkey
        </button>
      )}
      {qr ? (
        <div className="center">
          <img src={qr.image} alt="QR code to approve this sign-in from a signed-in phone" width={220} height={220} />
          <p className="muted">Scan with a phone already signed in to Back Office, then approve. The code expires in 2 minutes.</p>
          <button type="button" className="link" onClick={() => setQr(null)}>
            Cancel
          </button>
        </div>
      ) : (
        <button type="button" className="secondary wide" onClick={() => void startQr()}>
          Sign in with QR code
        </button>
      )}
      {sso.google && <div ref={googleRef} className="center" />}
      {sso.apple && (
        <button type="button" className="secondary wide" onClick={() => void apple()}>
          Sign in with Apple
        </button>
      )}
    </div>
  )
}

export function Login({ qrApprove }: { qrApprove?: string | null }) {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [code,setCode]=useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [currency, setCurrency] = useState('GBP')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const s =
        mode === 'login'
          ? await api.post<Session>('/v1/auth/login', {email,password,code})
          : await api.post<Session>('/v1/auth/register', { email, password, businessName, currency })
      startSession(s)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="login">
      <form className="login-card" onSubmit={(e) => void submit(e)}>
        <div className="logo-mark" aria-hidden>
          BO
        </div>
        <h1>{mode === 'login' ? 'Sign in to Back Office' : 'Create your business'}</h1>
        {qrApprove && <p className="notice">Sign in on this device to approve the QR sign-in request.</p>}
        <Notice error={error} />
        {mode === 'register' && (
          <>
            <div className="field">
              <label htmlFor="biz">Business name</label>
              <input id="biz" value={businessName} onChange={(e) => setBusinessName(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="cur">Currency</label>
              <select id="cur" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                {['GBP', 'USD', 'EUR', 'AUD', 'CAD'].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
          </>
        )}
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="pw">Password</label>
          <input id="pw" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        {mode==='login'&&<label>Authenticator code (if enabled)<input inputMode="numeric" autoComplete="one-time-code" value={code} onChange={e=>setCode(e.target.value)}/></label>}
        <button className="primary wide" disabled={busy}>
          {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}
        </button>
        {mode === 'login' && <PasswordlessOptions code={code} onError={setError} />}
        <button type="button" className="link" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>
          {mode === 'login' ? 'New here? Create a business' : 'Already registered? Sign in'}
        </button>
      </form>
    </div>
  )
}
