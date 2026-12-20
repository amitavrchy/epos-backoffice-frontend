import { useEffect, type ReactNode } from 'react'
import type { Row } from '../lib/api'
import type { FieldSpec } from '../lib/form'
import { label, useList } from '../lib/lookups'

export function Drawer({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="drawer-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="drawer" role="dialog" aria-label={title}>
        <header>
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={onClose}>
            ×
          </button>
        </header>
        <div className="drawer-body">{children}</div>
        {footer && <footer>{footer}</footer>}
      </aside>
    </div>
  )
}

export function Notice({ error, ok }: { error?: string; ok?: string }) {
  if (error) return <div className="notice error">{error}</div>
  if (ok) return <div className="notice ok">{ok}</div>
  return null
}

export function Field({ f, value, onChange, disabled }: { f: FieldSpec; value: string | boolean | string[]; onChange: (v: string | boolean | string[]) => void; disabled?: boolean }) {
  const refRows = useList(f.ref)
  const options = f.options ?? refRows.map((r: Row) => ({ value: r.id as string, label: label(r) }))
  const id = 'f-' + f.key
  const common = { id, disabled, required: f.required }
  let input: ReactNode
  switch (f.type) {
    case 'bool':
      return (
        <label className="check">
          <input type="checkbox" checked={value === true} disabled={disabled} onChange={(e) => onChange(e.target.checked)} /> {f.label}
          {f.help && <small>{f.help}</small>}
        </label>
      )
    case 'textarea':
      input = <textarea {...common} value={value as string} onChange={(e) => onChange(e.target.value)} rows={3} />
      break
    case 'select':
      input = (
        <select {...common} value={value as string} onChange={(e) => onChange(e.target.value)}>
          <option value="">{f.required ? 'Select…' : '— none —'}</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )
      break
    case 'multiselect': {
      const vals = value as string[]
      input = (
        <div className="multi">
          {options.map((o) => (
            <label key={o.value} className="check inline">
              <input type="checkbox" disabled={disabled} checked={vals.includes(o.value)} onChange={(e) => onChange(e.target.checked ? [...vals, o.value] : vals.filter((x) => x !== o.value))} />
              {o.label}
            </label>
          ))}
          {!options.length && <span className="muted">No options yet</span>}
        </div>
      )
      break
    }
    case 'colour':
      input = (
        <div className="colour">
          <input {...common} type="color" value={(value as string) || '#0175A8'} onChange={(e) => onChange(e.target.value.toUpperCase())} />
          <code>{value as string}</code>
        </div>
      )
      break
    default:
      input = (
        <input
          {...common}
          type={f.type === 'money' || f.type === 'number' || f.type === 'int' ? 'number' : f.type === 'date' ? 'date' : f.type === 'email' || f.type==='password' ? f.type : 'text'}
          step={f.type === 'money' ? '0.01' : f.type === 'int' ? '1' : 'any'}
          inputMode={f.type === 'money' || f.type === 'number' ? 'decimal' : undefined}
          placeholder={f.placeholder}
          value={value as string}
          onChange={(e) => onChange(e.target.value)}
        />
      )
  }
  return (
    <div className="field">
      <label htmlFor={id}>
        {f.label}
        {f.required && <span className="req">*</span>}
      </label>
      {input}
      {f.help && <small>{f.help}</small>}
    </div>
  )
}

export function Stat({ label: l, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'up' | 'down' }) {
  return (
    <div className="stat">
      <span className="stat-label">{l}</span>
      <strong className="stat-value">{value}</strong>
      {sub !== undefined && <span className={'stat-sub ' + (tone ?? '')}>{sub}</span>}
    </div>
  )
}

export type { FieldSpec, FieldType } from '../lib/form'
