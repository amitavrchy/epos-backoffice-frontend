import { useState } from 'react'
import { toMajor, toMinor, type Row } from './api'

export type FieldType = 'password' | 'text' | 'textarea' | 'money' | 'number' | 'int' | 'bool' | 'select' | 'multiselect' | 'colour' | 'date' | 'email'

export interface FieldSpec {
  key: string
  label: string
  type: FieldType
  required?: boolean
  help?: string
  /** Endpoint for select options (rows with id/name). */
  ref?: string
  options?: Array<{ value: string; label: string }>
  /** Only editable on create (e.g. product type). */
  createOnly?: boolean
  /** Shown in Quick Add. */
  quick?: boolean
  group?: string
  placeholder?: string
}

/** Converts API value to an input value and back (money: minor units <-> "3.40"). */
export function toInput(f: FieldSpec, v: unknown): string | boolean | string[] {
  if (f.type === 'bool') return v === true
  if (f.type === 'multiselect') return Array.isArray(v) ? v.map(String) : []
  if (v === null || v === undefined) return f.type === 'colour' ? '#0175A8' : ''
  if (f.type === 'money') return toMajor(v as number)
  if (f.type === 'date') return String(v).slice(0, 10)
  return String(v)
}

export function fromInput(f: FieldSpec, v: string | boolean | string[]): unknown {
  if (f.type === 'bool' || f.type === 'multiselect') return v
  const s = String(v).trim()
  if (s === '') return null
  if (f.type === 'money') return toMinor(s)
  if (f.type === 'int') return Math.round(Number(s))
  if (f.type === 'number') return Number(s)
  return s
}

/** Form state for a list of fields with API value conversion. */
export function useForm(fields: FieldSpec[], initial: Row | null, defaults: Row = {}) {
  const make = () => Object.fromEntries(fields.map((f) => [f.key, toInput(f, initial ? initial[f.key] : defaults[f.key])]))
  const [values, setValues] = useState<Record<string, string | boolean | string[]>>(make)
  const set = (k: string, v: string | boolean | string[]) => setValues((s) => ({ ...s, [k]: v }))
  const payload = (only?: FieldSpec[]) => {
    const out: Row = {}
    for (const f of only ?? fields) {
      if (initial && f.createOnly) continue
      out[f.key] = fromInput(f, values[f.key])
    }
    return out
  }
  return { values, set, payload, reset: () => setValues(make()) }
}

/** Client-side CSV export of visible rows. */
export function exportCsv(filename: string, columns: Array<{ key: string; label: string }>, rows: Row[], fmt: (key: string, row: Row) => string) {
  const esc = (s: string) => (/[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s)
  const csv = [columns.map((c) => esc(c.label)).join(','), ...rows.map((r) => columns.map((c) => esc(fmt(c.key, r))).join(','))].join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  a.download = filename
  a.click()
  URL.revokeObjectURL(a.href)
}
