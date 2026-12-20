import { useEffect, useState } from 'react'
import { api, type Row } from './api'

const cache = new Map<string, Promise<Row[]>>()

/** Cached reference lists (categories, suppliers, tax groups...) for selects and labels. */
export function loadList(endpoint: string, force = false): Promise<Row[]> {
  if (force || !cache.has(endpoint)) cache.set(endpoint, api.get<Row[]>(endpoint).catch(() => []))
  return cache.get(endpoint)!
}

export function invalidate(endpoint?: string) {
  if (endpoint) cache.delete(endpoint)
  else cache.clear()
}

export function useList(endpoint: string | undefined, version = 0): Row[] {
  const [rows, setRows] = useState<Row[]>([])
  useEffect(() => {
    let alive = true
    if (endpoint) void loadList(endpoint, version > 0).then((r) => alive && setRows(r))
    return () => {
      alive = false
    }
  }, [endpoint, version])
  return rows
}

export const label = (r: Row | undefined) => (r ? String(r.name ?? ([r.forename, r.surname].filter(Boolean).join(' ') || r.id)) : '')
