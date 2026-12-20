import {useState,useEffect,useCallback} from 'react'
import {api,money,toMinor,toMajor,type Row} from '../lib/api'
import {invalidate,useList} from '../lib/lookups'
import {Drawer,Notice} from '../components/ui'
import {exportCsv} from '../lib/form'

export function Documents({purchase=false}:{purchase?:boolean}){
 const locations=useList('/v1/Location')
 const suppliers=useList('/v1/Supplier')
 const products=useList('/v1/Product')
 const [rows,setRows]=useState<Row[]>([])
 const [draft,setDraft]=useState<Row|null>(null)
 const [error,setError]=useState('')
 const [busy,setBusy]=useState(false)
 const endpoint=purchase?'/v1/PurchaseOrder':'/v1/StockTransfer'
 const load=useCallback(()=>{void api.get<Row[]>(endpoint+(purchase?'/GetByDate':'')).then(setRows,e=>setError(e.message))},[endpoint,purchase])
 useEffect(load,[load])
 const run=async(request:()=>Promise<unknown>)=>{
   setBusy(true);setError('')
   try{await request();invalidate('/v1/Product');setDraft(null);load()}catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 function save(){
 if(!draft)return
 if(!purchase&&!confirm('Send stock now? Transfers cannot be cancelled.'))return
 const payload={...draft,lines:draft.lines.map((r:Row)=>({...r,quantity:Number(r.quantity),costPrice:purchase?toMinor(r.cost):undefined}))}
 void run(()=>purchase?(draft.id?api.put(endpoint+'/'+draft.id,payload):api.post(endpoint,payload)):api.post(endpoint+'/Send',payload))
 }
 const field=(key:string,label:string,options:Row[])=> <label>{label}<select value={draft?.[key]??''} onChange={e=>setDraft({...draft,[key]:e.target.value,...(key==='supplierId'?{lines:[]}: {})})}><option value="">Select…</option>{options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
 const patch=(i:number,p:Row)=>setDraft({...draft,lines:draft?.lines.map((r:Row,j:number)=>i===j?{...r,...p}:r)})
 const title=purchase?'Purchase orders':'Stock transfers'
 const source=purchase?suppliers:locations
 return <section>
 <div className="page-head"><h1>{title}</h1><button className="primary" onClick={()=>{setError('');setDraft({lines:[]})}}>{purchase?'New order':'Send stock'}</button></div>
 {!draft&&<Notice error={error}/>}
 <table><thead><tr><th>Created</th><th>From</th><th>To</th><th>Contents</th><th>Status</th><th>Actions</th></tr></thead>
 <tbody>{rows.map(r=><tr key={r.id}><td>{new Date(r.createdAt).toLocaleDateString()}<br/>{r.id.slice(0,8)}</td>
 <td>{source.find(x=>x.id===(r.sourceId??r.supplierId))?.name}</td><td>{locations.find(x=>x.id===r.locationId)?.name}<br/>{r.expectedDate?.slice(0,10)}</td>
 <td>{r.lines.map((l:Row)=><div key={l.productId}>{l.quantity} × {l.name} {purchase&&money(l.costPrice*l.quantity)}</div>)}{r.note}</td>
 <td>{r.status}<br/>{r.grn}</td><td>
 {purchase&&r.status!=='received'&&<button onClick={()=>setDraft({...r,expectedDate:r.expectedDate.slice(0,10),lines:r.lines.map((x:Row)=>({...x,cost:toMajor(x.costPrice)}))})}>Amend</button>}
 {r.status==='draft'&&<button disabled={busy} onClick={()=>void run(()=>api.put(endpoint+'/'+r.id+'/Generate'))}>Generate order</button>}
 {purchase&&r.status==='sent'&&<button onClick={()=>void api.post(endpoint+'/'+r.id+'/Email').then(()=>alert('Queued locally. Delivery pending.'),e=>setError(e.message))}>Queue supplier email</button>}
 {purchase&&r.status==='sent'&&<button onClick={()=>exportCsv('order-'+r.id+'.csv',['name','quantity','costPrice','isCostPriceIncTax','expectedDate'].map(key=>({key,label:key})),r.lines,(k,x)=>k==='expectedDate'?r.expectedDate.slice(0,10):k==='costPrice'?toMajor(x.costPrice):String(x[k]))}>Download order</button>}
 {r.status==='sent'&&<button disabled={busy} className="primary" onClick={()=>{if(confirm('Receive all lines and update stock?'))void run(()=>purchase?api.put(endpoint+'/'+r.id+'/Receive'):api.put(endpoint+'/Receive',{id:r.id}))}}>Receive</button>}</td></tr>)}</tbody></table>
 {draft&&<Drawer title={title} onClose={()=>setDraft(null)} footer={<button disabled={busy||!draft.lines.length} className="primary" onClick={save}>{purchase?'Save order':'Send stock'}</button>}>
 <Notice error={error}/><fieldset>
 {purchase?field('supplierId','Supplier',suppliers):field('sourceId','From',locations)}
 {field('locationId','Deliver to',locations.filter(l=>l.id!==draft.sourceId))}
 {purchase&&<label>Expected delivery<input type="date" value={draft.expectedDate??''} onChange={e=>setDraft({...draft,expectedDate:e.target.value})}/></label>}
 <label>Note<input value={draft.note??''} onChange={e=>setDraft({...draft,note:e.target.value})}/></label>
 <label>Add product<select value="" onChange={e=>{
 const p=products.find(x=>x.id===e.target.value)
 if(p)setDraft({...draft,lines:[...draft.lines,{productId:p.id,name:p.name,quantity:1,cost:toMajor(p.costPrice),isCostPriceIncTax:p.isCostPriceIncTax}]})
 }}><option value="">Choose product…</option>{products.filter(p=>!p.masterProductId&&p.trackStock&&(!purchase||p.supplierId===draft.supplierId)&&!draft.lines.some((r:Row)=>r.productId===p.id)).map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label></fieldset>
 {draft.lines.map((l:Row,i:number)=><fieldset key={l.productId}><legend>{l.name}</legend>
 <label>Units<input type="number" min="0.001" step="0.001" value={l.quantity} onChange={e=>patch(i,{quantity:e.target.value})}/></label>
 {purchase&&<><label>Unit cost<input type="number" min="0" step="0.01" value={l.cost} onChange={e=>patch(i,{cost:e.target.value})}/></label><label className="check"><input type="checkbox" checked={l.isCostPriceIncTax} onChange={e=>patch(i,{isCostPriceIncTax:e.target.checked})}/>Includes tax</label></>}
 <button onClick={()=>setDraft({...draft,lines:draft.lines.filter((_:Row,j:number)=>i!==j)})}>Remove</button></fieldset>)}
 </Drawer>}
 </section>
}

export function StockReports(){
 const locations=useList('/v1/Location')
 const [location,setLocation]=useState('')
 const [mode,setMode]=useState('history')
 const [rows,setRows]=useState<Row[]>([])
 const [error,setError]=useState('')
 const id=location||locations[0]?.id
 useEffect(()=>{
 let live=true
 if(id)void api.get<Row[]>('/v1/StockReports?locationId='+id+'&mode='+mode).then(r=>{if(live){setRows(r);setError('')}},e=>{if(live)setError(e.message)})
 return ()=>{live=false}
 },[id,mode])
 const keys=Object.keys(rows[0]??{})
 return <><h1>Stock reports</h1><div className="toolbar">
 <select value={id??''} onChange={e=>setLocation(e.target.value)}>{locations.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select>
 <select value={mode} onChange={e=>setMode(e.target.value)}><option value="history">Changes · last 1,000</option><option value="discrepancies">Stock take discrepancies</option><option value="non-selling">No sales in 30 days</option></select>
 <button onClick={()=>exportCsv(mode+'.csv',keys.map(key=>({key,label:key})),rows,(k,r)=>String(r[k]??''))}>Export CSV</button></div>
 <Notice error={error}/><table><thead><tr>{keys.map(k=><th key={k}>{k.replace(/[A-Z]/g,' $&')}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{keys.map(k=><td key={k}>{k==='createdAt'?new Date(r[k]).toLocaleString():r[k]}</td>)}</tr>)}</tbody></table>{!rows.length&&<p>No records.</p>}</>
}