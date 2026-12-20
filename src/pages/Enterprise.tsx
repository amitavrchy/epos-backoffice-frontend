import {useEffect,useState} from 'react'
import {api,money,setSession,type Row} from '../lib/api'
import {useList} from '../lib/lookups'
import {Notice} from '../components/ui'

const base='/v1/Enterprise/'
export function Summary({limited=false}:{limited?:boolean}){
 const [rows,setRows]=useState<Row[]>([])
 const [error,setError]=useState('')
 useEffect(()=>{void api.get<Row[]>(base+'summary').then(setRows,e=>setError(e.message))},[])
 return <main className="card">{limited&&<button onClick={()=>setSession(null)}>Sign out</button>}
 <h1>Site performance</h1><Notice error={error}/><p>Last 30 days. The trend compares the most recent seven days with the previous seven.</p>
 <table><thead><tr><th>Location</th><th>Sales</th><th>Gross</th><th>Tax</th><th>7-day change</th></tr></thead><tbody>
 {rows.map(r=><tr key={r.id}><td>{r.name}</td><td>{r.sales}</td><td>{r.currency} {(r.gross/100).toFixed(2)}</td><td>{(r.tax/100).toFixed(2)}</td><td>{Number(r.prior)?((r.recent-r.prior)*100/Math.abs(r.prior)).toFixed(1)+'%':'No comparison'}</td></tr>)}
 </tbody></table></main>
}
export function Billing(){
 const [account,setAccount]=useState<Row>()
 const [error,setError]=useState('')
 useEffect(()=>{void api.get<Row>(base+'account').then(setAccount,e=>setError(e.message))},[])
 const d=account?.details
 return <><h1>Subscriptions and billing</h1><Notice error={error}/>
 {d&&<section className="card"><h2>{d.plan}</h2>
 <p>Charge period · {d.chargePeriod||'Unavailable'}</p><p>Amount · {d.amount==null?'Unavailable':money(d.amount)}</p>
 <p>Next collection · {d.nextCollection?.slice(0,10)||'Unscheduled'}</p>
 <p>Payment method · {d.paymentMethodLabel||'Unlinked'}</p></section>}
 <h2>Capital offers</h2>{account?.offers.length===0&&<p>No active offers. No financing provider connected.</p>}
 {account?.offers.map((o:Row)=><article className="card" key={o.id}><h3>{money(o.amount)}</h3><p>{o.details}</p>Expires {o.expiresAt.slice(0,10)}</article>)}</>
}
export function DataTools(){
 const [deleted,setDeleted]=useState<Row[]>([])
 const [jobs,setJobs]=useState<Row[]>([])
 const [from,setFrom]=useState('')
 const [to,setTo]=useState('')
 const [error,setError]=useState('')
 const reload=()=>void api.get<Row[]>(base+'deleted').then(setDeleted,e=>setError(e.message))
 const refresh=()=>void api.get<Row[]>(base+'downloads').then(setJobs,e=>setError(e.message))
 useEffect(()=>{reload();refresh();const timer=setInterval(refresh,5000);return ()=>clearInterval(timer)},[])
 async function start(){
 try{setError('');await api.post(base+'downloads',{from:new Date(from).toISOString(),to:to?new Date(to).toISOString():new Date().toISOString()});refresh()}
 catch(e){setError((e as Error).message)}
 }
 return <><h1>Data downloader</h1><Notice error={error}/>
 <section className="card"><p>Completed transactions from the last two years. End time is exclusive. Leave it blank to include sales through now.</p>
 <label>Start<input type="datetime-local" value={from} onChange={e=>setFrom(e.target.value)}/></label>
 <label>End<input type="datetime-local" value={to} onChange={e=>setTo(e.target.value)}/></label>
 <button className="primary" disabled={!from} onClick={()=>void start()}>Prepare export</button>
 <div role="status">{jobs.map(j=><p key={j.id}>{new Date(j.dateFrom).toLocaleString()} – {new Date(j.dateTo).toLocaleString()} {j.status==='ready'?<button onClick={()=>void api.download(base+'downloads/'+j.id,'transactions.csv').catch(e=>setError(e.message))}>Ready · download CSV</button>:'Preparing…'}</p>)}</div></section>
 <h2>Restore deleted data</h2>
 {deleted.length===0&&<p>No recoverable records</p>}
 {deleted.map(d=><p key={d.id}>{d.kind} · {d.name} <button onClick={()=>{if(confirm('Restore '+d.name+'?'))void api.put(base+'restore/'+d.kind+'/'+d.id).then(reload,e=>setError(e.message))}}>Restore</button></p>)}</>
}
export function Sites(){
 const products=useList('/v1/Product')
 const [data,setData]=useState<Row>()
 const [kind,setKind]=useState('area')
 const [name,setName]=useState('')
 const [id,setId]=useState('')
 const [groupId,setGroupId]=useState('')
 const [areaId,setAreaId]=useState('')
 const [footer,setFooter]=useState('')
 const [ids,setIds]=useState<string[]>([])
 const [msg,setMsg]=useState<{ok?:string,error?:string}>({})
 const load=()=>void api.get<Row>(base+'sites').then(setData,e=>setMsg({error:e.message}))
 useEffect(load,[])
 const submit=async()=>{
 try{
 await api.post(base+'sites',{kind,name,id,areaId,groupId,footer,ids})
 setMsg({ok:'Saved. Sync the tills to apply changes.'});load();setName('');setIds([])
 }catch(e){setMsg({error:(e as Error).message})}
 }
 const options=(items:Row[])=><><option value="">Choose…</option>{items.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</>
 const label=(items:Row[],key:string)=>items.find(x=>x.id===key)?.name??'—'
 return <><h1>Multi-site manager</h1><Notice {...msg}/>
 {data&&<><section className="card"><label>Action<select value={kind} onChange={e=>{setKind(e.target.value);setId('');setAreaId('');setFooter('')}}>{Object.entries({area:'Create area',location:'Assign location and receipt footer',group:'Create product group',modifier:'Add choices to group',band:'Limit price band',promotion:'Limit promotion'}).map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></label>
 {['area','group'].includes(kind)?<label>Name<input value={name} onChange={e=>setName(e.target.value)}/></label>:<label>Target<select value={id} onChange={e=>{setId(e.target.value);if(kind==='location'){const l=data.locations.find((x:Row)=>x.id===e.target.value);setFooter(l?.receiptFooter??'');setAreaId(l?.areaId??'')}}}>{options(data[kind==='location'?'locations':kind])}</select></label>}
 {kind!=='group'&&<label>{kind==='area'?'Parent area (optional)':'Area'}<select value={areaId} onChange={e=>setAreaId(e.target.value)}>{options(data.areas)}</select></label>}
 {kind==='modifier'&&<label>Product group<select value={groupId} onChange={e=>setGroupId(e.target.value)}>{options(data.groups)}</select></label>}
 {kind==='group'&&<label>Products<select multiple value={ids} onChange={e=>setIds(Array.from(e.target.selectedOptions,o=>o.value).filter(Boolean))}>{options(products)}</select></label>}
 {kind==='location'&&<label>Receipt footer<input value={footer} onChange={e=>setFooter(e.target.value)}/></label>}
 <button onClick={()=>void submit()} className="primary">Save</button></section>
 <h2>Areas</h2>{data.areas.map((a:Row)=><p key={a.id}>{a.parentId&&label(data.areas,a.parentId)+' / '}{a.name} · {data.locations.filter((l:Row)=>l.areaId===a.id).map((l:Row)=>l.name).join(', ')}</p>)}
 <h2>Rules</h2><p>Rules include child areas. Removing the last restriction restores the original price band or promotion settings.</p>
 {data.rules.map((r:Row)=><p key={r.id}>{label(data.areas,r.areaId)} · {r.kind} · {label(data[r.kind],r.targetId)} {r.groupId&&label(data.groups,r.groupId)}
 <button onClick={()=>{if(confirm('Remove this rule?'))void api.del(base+'sites/'+r.id).then(load,e=>setMsg({error:e.message}))}}>Remove</button></p>)}</>}
 <Summary/></>
}
