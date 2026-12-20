import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, money, type Row } from '../lib/api'
import { invalidate, label, loadList } from '../lib/lookups'
import { Drawer, Field, Notice } from './ui'
import { exportCsv, useForm, type FieldSpec } from '../lib/form'

export interface ColumnSpec {
  key: string
  label: string
  /** Default visible in the table. */
  show?: boolean
  render?: (row: Row) => ReactNode
  /** Plain text for CSV export / search. */
  text?: (row: Row) => string
  /** Inline editable field (F068 inline editable product list). */
  inline?: FieldSpec
  money?: boolean
  ref?: string
}

export interface ResourceSpec {
  title: string
  endpoint: string
  singular: string
  columns: ColumnSpec[]
  fields: FieldSpec[]
  defaults?: Row
  canCreate?:boolean
  canDelete?: boolean
  deleteLabel?: string
  quickAdd?: boolean
  description?: ReactNode
  /** Extra content inside the edit drawer (e.g. modifier groups). */
  extraEdit?: (row: Row, reload: () => void) => ReactNode
  rowActions?: (row: Row, reload: () => void) => ReactNode
  customFields?: (values:Row, set:(k:string,v:string)=>void)=>ReactNode
  transformPayload?: (p: Row, existing: Row | null) => Row
}

const PAGE = 25

function Editor({ spec, row, quick, onClose, onSaved }: { spec: ResourceSpec; row: Row | null; quick: boolean; onClose: () => void; onSaved: () => void }) {
  const fields = quick ? spec.fields.filter((f) => f.quick) : spec.fields
  const form = useForm(spec.fields, row, spec.defaults)
  const [meals,setMeals]=useState(()=>JSON.stringify(row?.mealGroups??[]))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    setError('')
    try {
      let p = form.payload(fields)
      if(spec.customFields) p.mealGroups=JSON.parse(meals)
      if (spec.transformPayload) p = spec.transformPayload(p, row)
      if (row) await api.put(spec.endpoint + '/' + row.id, p)
      else await api.post(spec.endpoint, { ...(spec.defaults ?? {}), ...p })
      invalidate(spec.endpoint)
      onSaved()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const groups = [...new Set(fields.map((f) => f.group ?? ''))]
  return (
    <Drawer
      title={(row ? 'Edit ' : quick ? 'Quick add ' : 'Add ') + spec.singular}
      onClose={onClose}
      footer={
        <>
          <button className="secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" disabled={busy} onClick={() => void save()}>
            {busy ? 'Saving…' : 'Save'}
          </button>
        </>
      }
    >
      <Notice error={error} />
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        {groups.map((g) => (
          <fieldset key={g || 'main'}>
            {g && <legend>{g}</legend>}
            {fields
              .filter((f) => (f.group ?? '') === g)
              .map((f) => (
                <Field key={f.key} f={f} value={form.values[f.key]} disabled={!!row && f.createOnly} onChange={(v) => form.set(f.key, v)} />
              ))}
          </fieldset>
        ))}
        {spec.customFields?.({...form.values,meals},(_,value)=>setMeals(value))}
        <button type="submit" hidden />
      </form>
      {row && spec.extraEdit?.(row, onSaved)}
    </Drawer>
  )
}

function InlineCell({ col, row, endpoint, onSaved }: { col: ColumnSpec; row: Row; endpoint: string; onSaved: () => void }) {
  const f = col.inline!
  const form = useForm([f], row)
  const [editing, setEditing] = useState(false)
  const [err, setErr] = useState('')
  const commit = async () => {
    try {
      await api.put(endpoint + '/' + row.id, form.payload())
      setEditing(false)
      setErr('')
      onSaved()
    } catch (e) {
      setErr((e as Error).message)
    }
  }
  if (!editing)
    return (
      <button className="cell-edit" title="Click to edit" onClick={() => setEditing(true)}>
        {col.render ? col.render(row) : col.money ? money(row[col.key]) : String(row[col.key] ?? '—')}
      </button>
    )
  return (
    <span className="inline-edit" title={err}>
      <input
        autoFocus
        className={err ? 'invalid' : ''}
        type={f.type === 'money' ? 'number' : 'text'}
        step="0.01"
        value={form.values[f.key] as string}
        onChange={(e) => form.set(f.key, e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') void commit()
          if (e.key === 'Escape') setEditing(false)
        }}
        onBlur={() => void commit()}
      />
    </span>
  )
}

export function ResourcePage({ spec }: { spec: ResourceSpec }) {
  const [rows, setRows] = useState<Row[]>([])
  const [refs, setRefs] = useState<Record<string, Map<string, Row>>>({})
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [editing, setEditing] = useState<{ row: Row | null; quick: boolean } | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const colKey = 'bo.cols.' + spec.endpoint
  const [visible, setVisible] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(colKey) ?? 'null') as string[] | null
      if (saved) return saved
    } catch {
      /* ignore */
    }
    return spec.columns.filter((c) => c.show !== false).map((c) => c.key)
  })
  const [showCols, setShowCols] = useState(false)

  const fetchRows = useCallback(() => {
    api
      .get<Row[]>(spec.endpoint)
      .then((r) => {
        setRows(r)
        setError('')
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false))
    const refEndpoints = [...new Set(spec.columns.map((c) => c.ref).filter((x): x is string => !!x))]
    void Promise.all(refEndpoints.map((e) => loadList(e, true).then((list) => [e, new Map(list.map((x) => [x.id as string, x]))] as const))).then((pairs) => setRefs(Object.fromEntries(pairs)))
  }, [spec])
  const reload = useCallback(() => {
    setLoading(true)
    fetchRows()
  }, [fetchRows])

  // The page is keyed by resource in App, so a new spec remounts with fresh paging/search state.
  useEffect(fetchRows, [fetchRows])

  const cols = spec.columns.filter((c) => visible.includes(c.key))
  const text = useCallback(
    (key: string, r: Row) => {
      const c = spec.columns.find((x) => x.key === key)!
      if (c.text) return c.text(r)
      if (c.ref) return label(refs[c.ref]?.get(r[key]))
      if (c.money) return money(r[key])
      const v = r[key]
      if (typeof v === 'boolean') return v ? 'Yes' : 'No'
      if (Array.isArray(v)) return v.join(', ')
      return v === null || v === undefined ? '' : String(v)
    },
    [spec, refs],
  )
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return rows
    return rows.filter((r) => spec.columns.some((c) => text(c.key, r).toLowerCase().includes(q)))
  }, [rows, search, spec, text])
  const pageRows = filtered.slice(page * PAGE, page * PAGE + PAGE)

  const remove = async (r: Row) => {
    if (!confirm((spec.deleteLabel ?? 'Delete') + ' ' + label(r) + '?')) return
    try {
      await api.del(spec.endpoint + '/' + r.id)
      invalidate(spec.endpoint)
      reload()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <section>
      <div className="page-head">
        <div>
          <h1>{spec.title}</h1>
          {spec.description && <p className="muted">{spec.description}</p>}
        </div>
        <div className="actions">
          {spec.quickAdd && (
            <button className="secondary" onClick={() => setEditing({ row: null, quick: true })}>
              Quick add
            </button>
          )}
          {spec.canCreate!==false && <button className="primary" onClick={() => setEditing({ row: null, quick: false })}>
            {spec.quickAdd ? 'Advanced add' : 'Add ' + spec.singular}
          </button>}
        </div>
      </div>
      <Notice error={error} />
      <div className="toolbar">
        <input
          type="search"
          placeholder="Search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            setPage(0)
          }}
        />
        <span className="spacer" />
        <button className="secondary" onClick={() => exportCsv(spec.endpoint.split('/').pop() + '.csv', cols, filtered, text)}>
          Export
        </button>
        <div className="popover-wrap">
          <button className="secondary" onClick={() => setShowCols((v) => !v)}>
            Columns
          </button>
          {showCols && (
            <div className="popover">
              {spec.columns.map((c) => (
                <label key={c.key} className="check">
                  <input
                    type="checkbox"
                    checked={visible.includes(c.key)}
                    onChange={(e) => {
                      const next = e.target.checked ? [...visible, c.key] : visible.filter((k) => k !== c.key)
                      setVisible(next)
                      localStorage.setItem(colKey, JSON.stringify(next))
                    }}
                  />
                  {c.label}
                </label>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {cols.map((c) => (
                <th key={c.key}>{c.label}</th>
              ))}
              <th className="right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {pageRows.map((r) => (
              <tr key={r.id}>
                {cols.map((c) => (
                  <td key={c.key} className={c.money ? 'num' : ''}>
                    {c.inline ? <InlineCell col={c} row={r} endpoint={spec.endpoint} onSaved={reload} /> : c.render ? c.render(r) : text(c.key, r)}
                  </td>
                ))}
                <td className="right nowrap">
                  {spec.rowActions?.(r, reload)}
                  <button className="pill" onClick={() => setEditing({ row: r, quick: false })}>
                    Edit
                  </button>
                  {spec.canDelete !== false && (
                    <button className="pill danger" onClick={() => void remove(r)}>
                      {spec.deleteLabel ?? 'Delete'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {!loading && !pageRows.length && (
              <tr>
                <td colSpan={cols.length + 1} className="empty">
                  Nothing here yet
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="pager">
        <span className="muted">
          {filtered.length ? page * PAGE + 1 : 0} - {Math.min(filtered.length, (page + 1) * PAGE)} of {filtered.length}
        </span>
        <button className="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>
          Previous
        </button>
        <button className="secondary" disabled={(page + 1) * PAGE >= filtered.length} onClick={() => setPage(page + 1)}>
          Next
        </button>
      </div>
      {editing && (
        <Editor
          spec={spec}
          row={editing.row}
          quick={editing.quick}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            reload()
          }}
        />
      )}
    </section>
  )
}
