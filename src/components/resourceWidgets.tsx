import {config} from '../config'
import { useEffect, useState } from 'react'
import { api, toMajor, toMinor, type Row } from '../lib/api'
import { invalidate, useList } from '../lib/lookups'
import { Notice } from './ui'

/** Modifier groups assigned to a product (Advanced edit). */
export function ProductModifierGroups({ row }: { row: Row }) {
  const groups = useList('/v1/MultipleChoiceGroup')
  const [selected, setSelected] = useState<string[]>([])
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  useEffect(() => {
    void api.get<Row[]>('/v1/Product/' + row.id + '/MultipleChoiceGroups').then((g) => setSelected(g.map((x) => x.id as string)))
  }, [row.id])
  const save = async () => {
    try {
      await api.post('/v1/Product/' + row.id + '/MultipleChoiceGroups', { groupIds: selected })
      setMsg({ ok: 'Modifier groups saved' })
    } catch (e) {
      setMsg({ error: (e as Error).message })
    }
  }
  return (
    <fieldset>
      <legend>Multiple choice (modifier) groups</legend>
      <Notice {...msg} />
      {groups.map((g) => (
        <label key={g.id} className="check">
          <input type="checkbox" checked={selected.includes(g.id)} onChange={(e) => setSelected(e.target.checked ? [...selected, g.id] : selected.filter((x) => x !== g.id))} />
          {g.name} <small className="muted">(min {g.minSelection}, max {g.maxSelection})</small>
        </label>
      ))}
      {!groups.length && <p className="muted">Create groups under Products › Modifiers first.</p>}
      <button className="secondary" onClick={() => void save()}>
        Save groups
      </button>
    </fieldset>
  )
}

/** Options editor for a multiple choice group (F075). */
export function ModifierOptions({ row, reload }: { row: Row; reload: () => void }) {
  const products = useList('/v1/Product')
  const [opts, setOpts] = useState<Row[]>(() => (row.options as Row[]) ?? [])
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({})
  const update = (i: number, patch: Row) => setOpts(opts.map((o, j) => (j === i ? { ...o, ...patch } : o)))
  const save = async () => {
    try {
      await api.put('/v1/MultipleChoiceGroup/' + row.id, { options: opts })
      setMsg({ ok: 'Options saved' })
      reload()
    } catch (e) {
      setMsg({ error: (e as Error).message })
    }
  }
  return (
    <fieldset>
      <legend>Options</legend>
      <Notice {...msg} />
      <table className="compact">
        <thead>
          <tr>
            <th>Name</th>
            <th>Price</th>
            <th>Eat out</th>
            <th>Stock product</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {opts.map((o, i) => (
            <tr key={o.id ?? i}>
              <td>
                <input value={o.name ?? ''} onChange={(e) => update(i, { name: e.target.value })} />
              </td>
              <td>
                <input type="number" step="0.01" value={toMajor(o.salePrice ?? 0)} onChange={(e) => update(i, { salePrice: toMinor(e.target.value || 0) })} />
              </td>
              <td>
                <input type="number" step="0.01" value={o.eatOutPrice === null || o.eatOutPrice === undefined ? '' : toMajor(o.eatOutPrice)} onChange={(e) => update(i, { eatOutPrice: e.target.value === '' ? null : toMinor(e.target.value) })} />
              </td>
              <td>
                <select value={o.productId ?? ''} onChange={(e) => update(i, { productId: e.target.value || null })}>
                  <option value="">—</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </td>
              <td>
                <button className="pill danger" onClick={() => setOpts(opts.filter((_, j) => j !== i))}>
                  Remove
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="row">
        <button className="secondary" onClick={() => setOpts([...opts, { name: '', salePrice: 0 }])}>
          Add option
        </button>
        <button className="primary" onClick={() => void save()}>
          Save options
        </button>
      </div>
    </fieldset>
  )
}

export function DeviceActions({ row, reload }: { row: Row; reload: () => void }) {
  if (row.licenceStatus !== 'bound') return null
  return (
    <button
      className="pill"
      onClick={() => {
        if (!confirm('Unassign the licence from its terminal? Transactions not synced since the last End of Day may be lost.')) return
        void api.post('/v1/Device/' + row.id + '/unbind').then(reload)
      }}
    >
      Unassign licence
    </button>
  )
}

/** Duplicate a product (F070). Archive / delete is the row's standard Archive action. */
export function ProductActions({ row, reload }: { row: Row; reload: () => void }) {
  async function labels(){
    try{
      const copies=Number(prompt('Barcode labels to print (1–100)','1'))
      if(!Number.isInteger(copies)||copies<1||copies>100)return
      const res=await fetch(config.deviceServiceUrl+'/api/devices?type=label-printer')
      if(!res.ok)throw Error('Cannot list label printers')
      const printers=(await res.json() as Row[]).filter(p=>p.enabled)
      const id=prompt('Barcode printer ID · '+printers.map(p=>p.name+' ['+p.id+']').join(', '),printers[0]?.id??'')
      if(!id||!printers.some(p=>p.id===id))return
      const result=await fetch(config.deviceServiceUrl+'/api/labels/'+encodeURIComponent(id)+'/print',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({label:{name:row.name,barcode:row.barcode,sku:row.sku,price:row.salePrice/100,copies}})})
      if(!result.ok)throw Error('Label printer rejected the job')
      alert('Label job accepted by the device bridge')
    }catch(e){alert((e as Error).message)}
  }
  async function generate(matrix:boolean) {
    let payload={}
    if(matrix){
      const list=(s:string)=>s.split(',').map(v=>v.trim()).filter(Boolean)
      const sizes=prompt('Sizes, separated by commas (leave blank for colours only)')
      if(sizes===null)return
      const colours=prompt('Colours, separated by commas (leave blank for sizes only)')
      if(colours===null)return
      payload={sizes:list(sizes),colours:list(colours)}
      if(!confirm('Create one product per combination at the current price and archive '+row.name+'? Edit individual prices afterwards.')) return
    }
    try {
      await api.post('/v1/Product/'+row.id+(matrix?'/GenerateProductVariants':'/GenerateBarcode'),payload)
      invalidate('/v1/Product')
      reload()
    }catch(e){alert((e as Error).message)}
  }
  return (<>
    {row.barcode&&<button className="pill" onClick={()=>void labels()}>Print labels</button>}
    {!row.variantGroupId && <button className="pill" onClick={()=>void generate(true)}>Variants</button>}
    {!row.barcode && <button className="pill" onClick={()=>void generate(false)}>Generate barcode</button>}
    <button
      className="pill"
      title="Copy this product with all its settings (barcode is left empty)"
      onClick={() => void api.post('/v1/Product/' + row.id + '/Duplicate').then(reload, (e: Error) => alert(e.message))}
    >
      Duplicate
    </button></>
  )
}
