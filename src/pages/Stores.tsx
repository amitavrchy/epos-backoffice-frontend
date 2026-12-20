import {useEffect,useState} from 'react'
import {api,money,type Row} from '../lib/api'
import {useList} from '../lib/lookups'
import {Notice} from '../components/ui'
import QRCode from 'qrcode'

export function Code({url}:{url:string}){
 const [data,setData]=useState('')
 useEffect(()=>{let live=true;void QRCode.toDataURL(url,{width:224}).then(s=>{if(live)setData(s)});return ()=>{live=false}},[url])
 return <>{data&&<a href={data} download="table.png"><img src={data} width={224} alt="Download QR code"/></a>}</>
}
export function StoreTools({row}:{row:Row}){
 const cats=useList('/v1/Category')
 const areas=useList('/v1/TablePlan/SeatingAreas')
 const tables=useList('/v1/TablePlan/SeatingTables').filter(t=>areas.some(a=>a.locationId===row.locationId&&a.id===t.seatingAreaId))
 const [table,setTable]=useState('')
 const [msg,setMsg]=useState<{ok?:string,error?:string}>({})
 const [order,setOrder]=useState<string[]>(row.categoryIds)
 const [drag,setDrag]=useState('')
 const ids=Array.from(new Set([...order,...cats.map(c=>String(c.id))])).filter(id=>cats.some(c=>c.id===id))
 const url=(import.meta.env.VITE_STORE_URL||'http://localhost:3000')+'/?shop='+row.id+(table?'&table='+table:'')
 async function sync(){
 try{
 await api.put('/v1/Storefront/'+row.id,{categoryIds:ids})
 const r=await api.post<Row>('/v1/Storefront/'+row.id+'/Sync')
 setMsg({ok:r.count+' products synced'})
 }catch(e){setMsg({error:(e as Error).message})}
 }
 return <><Branding row={row}/><fieldset><legend>Store layout and table links</legend>
 <p>Drag categories into order. Save product changes before syncing.</p>
 {ids.map(id=><div key={id} draggable onDragStart={()=>setDrag(id)} onDragOver={e=>e.preventDefault()} onDrop={()=>{if(!drag)return;const next=ids.filter(x=>x!==drag);next.splice(ids.indexOf(id),0,drag);setOrder(next);setDrag('')}} style={{padding:10,border:'1px solid #ccd5df',cursor:'grab'}}>☰ {cats.find(c=>c.id===id)?.name}</div>)}
 <button className="primary" onClick={()=>void sync()}>Save layout and sync products</button>
 <Notice {...msg}/>
 <select value={table} onChange={e=>setTable(e.target.value)}><option value="">Online store</option>{tables.map(t=><option key={t.id} value={t.id}>Table {t.name}</option>)}</select>
 <a href={url} target="_blank" rel="noreferrer">Preview {row.title}</a>
 <Code url={url}/>{!table&&<a href={url+"&kiosk=1"} target="_blank" rel="noreferrer">Open self-service kiosk</a>}
 <small>For customer access configure VITE_STORE_URL and the public API URL. Localhost codes work on this computer only.</small></fieldset></>
}
export function WebOrders(){
 const [rows,setRows]=useState<Row[]>([])
 const [error,setError]=useState('')
 const load=()=>void api.get<Row[]>('/v1/WebOrders').then(setRows,e=>setError(e.message))
 useEffect(()=>{load();const t=setInterval(load,30000);return ()=>clearInterval(t)},[])
  const areas=useList('/v1/TablePlan/SeatingAreas')
 const tables=useList('/v1/TablePlan/SeatingTables')
 const [booking,setBooking]=useState('')
 const selected=rows.find(r=>r.id===booking)
 const floor=selected&&<section className="card"><h2>{selected.customerName} · {selected.covers} covers</h2><p>Choose an available table to confirm this booking.</p>
 {areas.filter(a=>a.locationId===selected.locationId).map(a=><div key={a.id}><h3>{a.name}</h3>
 <div style={{overflow:'auto',position:'relative',height:360,background:'#eef2f6'}}>
 {tables.filter(t=>t.seatingAreaId===a.id).map(t=>{
 const occupied=rows.some(r=>r.id!==booking&&r.status==='confirmed'&&r.tableId===t.id&&r.slot===selected.slot)
 return <button key={t.id} style={{position:'absolute',left:t.posX,top:t.posY,width:t.width,height:t.height,borderRadius:t.shape==='circle'?'50%':6}} disabled={occupied||t.seats<selected.covers} onClick={()=>void update(booking,'confirmed',t.id)}>{t.name}<br/>{occupied?'Booked':t.seats+' seats'}</button>
 })}
 </div></div>)}
 <button onClick={()=>setBooking('')}>Close</button></section>
 const update=async(id:string,status:string,tableId?:string)=>{
 if(!confirm('Mark this request '+status+'?'))return
 try{await api.put('/v1/WebOrders/'+id,{status,tableId});setBooking('');load()}catch(e){setError((e as Error).message)}
 }
 return <><div className="page-head"><h1>Orders and bookings</h1><button onClick={load}>Refresh</button></div>
 <Notice error={error}/>{floor}<table><thead><tr>{['Store','Time','Customer','Order','Due','Status'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>
 {rows.map(r=><tr key={r.id}><td>{r.title} {r.source} {r.externalId}<br/>{r.id.slice(0,8)}</td><td>{new Date(r.slot??r.createdAt).toLocaleString()}</td><td>{r.customerName}<br/>{r.phone}<br/>{r.address}</td>
 <td>{r.fulfilment} {r.tableName} {r.covers&&r.covers+' covers'}{r.lines.map((l:Row)=><div key={l.id}>{l.quantity} × {l.name}</div>)}</td><td>{money(r.total)}{r.deposit>0&&<div>Deposit {money(r.deposit)}</div>}</td>
 <td>{r.status}{!['cancelled','fulfilled'].includes(r.status)&&<div>{r.fulfilment==='booking'&&<button onClick={()=>setBooking(r.id)}>Floor plan</button>}{r.status!=='waitlist'&&<button onClick={()=>void update(r.id,'fulfilled')}>Fulfil</button>} <button onClick={()=>void update(r.id,'cancelled')}>Cancel</button></div>}</td></tr>)}
 </tbody></table></>
}export function Branding({row}:{row:Row}){
 const [values,setValues]=useState<Row>({tagline:row.tagline??'',logoUrl:row.logoUrl??'',coverUrl:row.coverUrl??'',gallery:row.gallery??'',colour:row.colour??'#183854',darkTheme:!!row.darkTheme})
 const [msg,setMsg]=useState<{ok?:string,error?:string}>({})
 const url=(s:string)=>/^https:\/\/[^\s"()]+$/.test(s)?s:''
 return <fieldset><legend>Booking branding</legend>
 {Object.entries({tagline:'Tagline',logoUrl:'Logo URL',coverUrl:'Cover image URL',gallery:'Gallery URLs separated by spaces'}).map(([key,label])=><label key={key}>{label}<input value={values[key]} onChange={e=>setValues({...values,[key]:e.target.value})}/></label>)}
 <label>Colour<input type="color" value={values.colour} onChange={e=>setValues({...values,colour:e.target.value})}/></label>
 <label><input type="checkbox" checked={values.darkTheme} onChange={e=>setValues({...values,darkTheme:e.target.checked})}/>Dark theme</label>
 <div style={{background:values.darkTheme?'#101925':'white',color:values.darkTheme?'white':'#182232',padding:12}}>
 <div style={{padding:16,backgroundColor:values.colour,backgroundSize:'cover',color:'white',backgroundImage:url(values.coverUrl)?'linear-gradient(#0006,#0006),url("'+values.coverUrl+'")':undefined}}>
 {url(values.logoUrl)&&<img width="72" src={values.logoUrl} referrerPolicy="no-referrer" alt="Logo"/>}
 <h2 style={{color:'inherit'}}>{row.title}</h2>{values.tagline}</div>
 <p>{row.description}</p>{values.gallery.split(/\s+/).filter(url).map((s:string,i:number)=><img width="120" key={i} src={s} alt="" referrerPolicy="no-referrer"/>)}
 </div><Notice {...msg}/>
 <button type="button" className="primary" onClick={()=>void api.put('/v1/Storefront/'+row.id,values).then(()=>setMsg({ok:'Branding saved'}),e=>setMsg({error:e.message}))}>Save branding</button></fieldset>
}
