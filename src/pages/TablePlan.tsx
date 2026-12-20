import { useCallback, useEffect, useRef, useState } from 'react'
import { api, type Row } from '../lib/api'
import { useList } from '../lib/lookups'
import { Notice } from '../components/ui'

const GRID = 10
const snap = (n: number) => Math.max(0, Math.round(n / GRID) * GRID)

/** Table plan editor (F107, BL059): seating areas as tabs, drag tables on a canvas, edit name/shape/seats. */
export function TablePlan() {
  const locations = useList('/v1/Location')
  const [locationId, setLocationId] = useState('')
  const [plan, setPlan] = useState<Row | null>(null)
  const [areaId, setAreaId] = useState('')
  const [selected, setSelected] = useState<string>('')
  const [error, setError] = useState('')
  const canvas = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null)

  const load = useCallback(
    () =>
      api
        .get<Row>('/v1/TablePlan' + (locationId ? '?locationId=' + locationId : ''))
        .then((p) => {
          setPlan(p)
          if (!locationId) setLocationId(p.location.id)
          setAreaId((cur) => (p.seatingAreas.some((a: Row) => a.id === cur) ? cur : (p.seatingAreas[0]?.id ?? '')))
        })
        .catch((e: Error) => setError(e.message)),
    [locationId],
  )
  useEffect(() => {
    void load()
  }, [load])

  const area: Row | undefined = plan?.seatingAreas.find((a: Row) => a.id === areaId)
  const tables: Row[] = area?.tables ?? []
  const table = tables.find((t) => t.id === selected)

  const patchLocal = (id: string, changes: Row) =>
    setPlan((p) => (p ? { ...p, seatingAreas: p.seatingAreas.map((a: Row) => ({ ...a, tables: a.tables.map((t: Row) => (t.id === id ? { ...t, ...changes } : t)) })) } : p))

  const saveTable = async (t: Row, changes: Row) => {
    try {
      await api.put('/v1/TablePlan/SeatingTables/' + t.id, changes)
      setError('')
    } catch (e) {
      setError((e as Error).message)
      void load()
    }
  }

  const addArea = async () => {
    const name = prompt('Seating area name', 'Area ' + ((plan?.seatingAreas.length ?? 0) + 1))
    if (!name) return
    try {
      const a = await api.post<Row>('/v1/TablePlan/SeatingAreas', { name, locationId: plan?.location.id, sortPosition: plan?.seatingAreas.length ?? 0 })
      setAreaId(a.id)
      await load()
    } catch (e) {
      setError((e as Error).message)
    }
  }
  const renameArea = async () => {
    if (!area) return
    const name = prompt('Rename seating area', area.name)
    if (!name) return
    await api.put('/v1/TablePlan/SeatingAreas/' + area.id, { name }).catch((e: Error) => setError(e.message))
    await load()
  }
  const deleteArea = async () => {
    if (!area || !confirm('Delete seating area "' + area.name + '" and its tables?')) return
    try {
      for (const t of tables) await api.del('/v1/TablePlan/SeatingTables/' + t.id)
      await api.del('/v1/TablePlan/SeatingAreas/' + area.id)
      await load()
    } catch (e) {
      setError((e as Error).message)
    }
  }
  const addTable = async () => {
    if (!area) return
    const n = tables.length + 1
    try {
      const t = await api.post<Row>('/v1/TablePlan/SeatingTables', {
        name: 'T' + n,
        seatingAreaId: area.id,
        shape: 'square',
        seats: 4,
        posX: snap(20 + ((n - 1) % 6) * 110),
        posY: snap(20 + Math.floor((n - 1) / 6) * 110),
        width: 80,
        height: 80,
      })
      await load()
      setSelected(t.id)
    } catch (e) {
      setError((e as Error).message)
    }
  }
  const deleteTable = async () => {
    if (!table || !confirm('Delete table ' + table.name + '?')) return
    try {
      await api.del('/v1/TablePlan/SeatingTables/' + table.id)
      setSelected('')
      await load()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || !canvas.current) return
    const r = canvas.current.getBoundingClientRect()
    patchLocal(d.id, { posX: snap(e.clientX - r.left - d.dx), posY: snap(e.clientY - r.top - d.dy) })
  }
  const onPointerUp = () => {
    const d = drag.current
    drag.current = null
    const t = tables.find((x) => x.id === d?.id)
    if (t) void saveTable(t, { posX: t.posX, posY: t.posY })
  }

  return (
    <section>
      <div className="page-head">
        <h1>Table plan</h1>
        <select value={locationId} onChange={(e) => setLocationId(e.target.value)} aria-label="Location">
          {locations.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
      </div>
      <Notice error={error} />
      <div className="tabs">
        {plan?.seatingAreas.map((a: Row) => (
          <button key={a.id} className={a.id === areaId ? 'on' : ''} onClick={() => { setAreaId(a.id); setSelected('') }}>
            {a.name}
          </button>
        ))}
        <button className="ghost" onClick={() => void addArea()}>
          + Seating area
        </button>
      </div>
      {area ? (
        <div className="plan-layout">
          <div>
            <div className="toolbar">
              <button className="primary" onClick={() => void addTable()}>
                + Table
              </button>
              <button className="secondary" onClick={() => void renameArea()}>
                Rename area
              </button>
              <button className="danger-outline" onClick={() => void deleteArea()}>
                Delete area
              </button>
              <span className="muted">Drag tables to position them. Tables with an open order show as occupied.</span>
            </div>
            <div className="plan-canvas" ref={canvas} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerLeave={onPointerUp} onClick={() => setSelected('')}>
              {tables.map((t) => (
                <div
                  key={t.id}
                  className={'plan-table ' + (t.shape ?? 'square') + (t.status === 'occupied' ? ' occupied' : '') + (t.id === selected ? ' selected' : '')}
                  style={{ left: t.posX ?? 0, top: t.posY ?? 0, width: t.width ?? 80, height: t.height ?? 80 }}
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => {
                    e.stopPropagation()
                    setSelected(t.id)
                    const r = (e.currentTarget as HTMLDivElement).getBoundingClientRect()
                    drag.current = { id: t.id, dx: e.clientX - r.left, dy: e.clientY - r.top }
                  }}
                >
                  <strong>{t.name}</strong>
                  <small>{t.seats ?? '-'} seats</small>
                </div>
              ))}
            </div>
          </div>
          <aside className="card plan-side">
            {table ? (
              <TableEditor key={table.id} table={table} onSave={(c) => { patchLocal(table.id, c); void saveTable(table, c) }} onDelete={() => void deleteTable()} />
            ) : (
              <p className="muted">Select a table to edit it.</p>
            )}
          </aside>
        </div>
      ) : (
        <p className="empty">Add a seating area to start building the table plan.</p>
      )}
    </section>
  )
}

function TableEditor({ table, onSave, onDelete }: { table: Row; onSave: (c: Row) => void; onDelete: () => void }) {
  const [name, setName] = useState<string>(table.name)
  const [seats, setSeats] = useState<string>(String(table.seats ?? 4))
  return (
    <>
      <h3>Table {table.name}</h3>
      <div className="field">
        <label htmlFor="tp-name">Name</label>
        <input id="tp-name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} onBlur={() => name && name !== table.name && onSave({ name })} />
      </div>
      <div className="field">
        <label htmlFor="tp-seats">Seats</label>
        <input id="tp-seats" type="number" min={1} max={100} value={seats} onChange={(e) => setSeats(e.target.value)} onBlur={() => Number(seats) >= 1 && onSave({ seats: Number(seats) })} />
      </div>
      <div className="field">
        <label>Shape</label>
        <div className="segmented">
          {['square', 'circle', 'star'].map((s) => (
            <button key={s} className={(table.shape ?? 'square') === s ? 'on' : ''} onClick={() => onSave({ shape: s })}>
              {s}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <label>Size</label>
        <div className="segmented">
          {[60, 80, 120].map((w) => (
            <button key={w} className={table.width === w ? 'on' : ''} onClick={() => onSave({ width: w, height: w })}>
              {w === 60 ? 'S' : w === 80 ? 'M' : 'L'}
            </button>
          ))}
        </div>
      </div>
      {table.status === 'occupied' && <p className="muted">Occupied by {table.staffName ?? 'staff'} — open order.</p>}
      <button className="danger-outline" onClick={onDelete}>
        Delete table
      </button>
    </>
  )
}
