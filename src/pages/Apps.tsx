import {useEffect,useState} from 'react'
import {api,money,type Row} from '../lib/api'
import {invalidate,useList} from '../lib/lookups'
import {Notice} from '../components/ui'
import {Code} from './Stores'

export function Developer(){
 const installed=useList('/v1/AppInstall')
 const [devices,setDevices]=useState<Row[]>([])
 const [events,setEvents]=useState<Row[]>([])
 const [token,setToken]=useState('')
 const [error,setError]=useState('')
 const load=()=>{
 void api.get<Row[]>('/v1/ApiDevice').then(setDevices,e=>setError(e.message))
 void api.get<Row[]>('/v1/WebhookQueue').then(setEvents,e=>setError(e.message))
 }
 useEffect(load,[])
 async function run(path:string,name?:string){
 try{
 setError('')
 if(name){const d=await api.post<Row>(path,{name});setToken(d.token)}
 else if(path.endsWith('send'))await api.post(path)
 else await api.put(path)
 load()
 }catch(e){setError((e as Error).message)}
 }
 return <><h1>Developer access</h1><Notice error={error}/>
 <p>Use a bearer token to read /api/v4 or /api/v5 resources. Products, customers, stock, transactions, categories, locations, suppliers, setup and reports support pages of 100 with ?offset=100.</p>
 <button className="primary" onClick={()=>{const name=prompt('API device name');if(name)void run('/v1/ApiDevice',name)}}>Issue token</button>
 {token&&<div className="card">Copy this token now. It is displayed once.<pre>{token}</pre><button onClick={()=>setToken('')}>Hide</button></div>}
 <table><tbody>{devices.map(d=><tr key={d.id}><td>{d.name}</td><td>{d.requests} / 5000 today</td><td><button disabled={!d.enabled} onClick={()=>{if(confirm('Revoke this token?'))void run('/v1/ApiDevice/'+d.id+'/revoke')}}>{d.enabled?'Revoke':'Revoked'}</button></td></tr>)}</tbody></table>
 <h2>Connector endpoints</h2><p>Use an API token for GET /api/v5/connectors/{'{id}'}/feed. For delivery, booking and commerce, POST a storefront order with a unique externalId to /api/v5/connectors/{'{id}'}/orders. Requires a synced store. These endpoints accept the local data format. No vendor accounts are connected.</p>
 {installed.map(a=><p key={a.id}>{a.app} <code>{a.id}</code></p>)}
 <h2>Webhook events</h2><p>Only server-approved HTTPS endpoints can receive an event.</p>
 <table><tbody>{events.map(r=><tr key={r.id}><td>{r.action}</td><td>{r.entityId}</td><td>{r.sentAt?'Sent':<button onClick={()=>{if(confirm('Deliver event to configured webhook?'))void run('/v1/WebhookQueue/'+r.id+'/send')}}>Deliver</button>}</td></tr>)}</tbody></table></>
}

const headers:Record<string,string>={products:'id,name,salePrice,sku,barcode,categoryId,costPrice',categories:'id,name',customers:'id,forename,surname,emailAddress,contactNumber,cardNumber',skus:'id,sku',barcodes:'id,barcode',stock:'id,quantity'}
export function Bulk(){
 const locations=useList('/v1/Location')
 const [locationId,setLocation]=useState('')
 const [sheet,setSheet]=useState('products')
 const [csv,setCsv]=useState('')
 const [msg,setMsg]=useState<{error?:string,ok?:string}>({})
 const [busy,setBusy]=useState(false)
 async function apply(){
 if(!confirm('Apply all rows? Existing IDs will be updated. Stock quantities are absolute counts.'))return
 try{
 setBusy(true)
 const result=await api.post<Row>('/v1/BulkImport',{locationId,sheet,csv})
 invalidate();setMsg({ok:result.count+' records imported'});setCsv('')
 }catch(e){setMsg({error:(e as Error).message})}finally{setBusy(false)}
 }
 return <><h1>Bulk import</h1><p>Install Bulk Import at your location first. Upload up to 1,000 rows. Use minor currency units. Leave ID empty to create records. For codes and stock use a product ID. Omit columns you want to leave unchanged.</p>
 <Notice {...msg}/><div className="toolbar"><select value={locationId} onChange={e=>setLocation(e.target.value)}><option value="">Choose location</option>{locations.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select>
 <select value={sheet} onChange={e=>{setSheet(e.target.value);setCsv('')}}>{Object.keys(headers).map(k=><option key={k}>{k}</option>)}</select>
 <a download={sheet+'.csv'} href={'data:text/csv;charset=utf-8,'+encodeURIComponent(headers[sheet]+'\r\n')}>Download template</a></div>
 <input key={sheet} type="file" accept=".csv" onChange={e=>void e.target.files?.[0]?.text().then(setCsv)}/>
 <textarea rows={12} style={{width:'100%'}} value={csv} placeholder={headers[sheet]} onChange={e=>setCsv(e.target.value)}/>
 <button className="primary" disabled={busy||!locationId||!csv} onClick={()=>void apply()}>Apply sheet</button></>
}

export function Authenticator(){
 const [password,setPassword]=useState('')
 const [code,setCode]=useState('')
 const [uri,setUri]=useState('')
 const [msg,setMsg]=useState<{error?:string,ok?:string}>({})
 async function submit(){
 try{
 const result=await api.post<Row>('/v1/auth/authenticator',{password,code})
 setUri(result.uri??'')
 setMsg(result.enabled?{ok:'Authenticator enabled'}:{})
 if(result.enabled){setPassword('');setCode('')}
 }catch(e){setMsg({error:(e as Error).message})}
 }
 return <section className="card"><h1>Authenticator</h1><Notice {...msg}/>
 <label>Current password<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/></label>
 {uri&&<><p>Scan with your authenticator and enter the six-digit code. Keep a secure backup of the account in your authenticator.</p><Code url={uri}/><input autoComplete="one-time-code" inputMode="numeric" value={code} onChange={e=>setCode(e.target.value)}/></>}
 <button className="primary" disabled={!password||!!uri&&!code} onClick={()=>void submit()}>{uri?'Verify and enable':'Set up'}</button></section>
}

export function Widget({widget,currency}:{widget:Row,currency:string}){
 const [data,setData]=useState<Row[]>([])
 useEffect(()=>{void api.get<Row>('/v1/reports/'+widget.reportKey).then(r=>setData(r.items),()=>setData([]))},[widget.reportKey])
 return <section className="card"><h3>{widget.name} · last 24 hours</h3>{!data.length&&<p>No data</p>}{data.slice(0,10).map((r,i)=><p key={i}>{r.label??r.staff??r.period} · {money(r.sales??r.amount??r.gross,currency)}</p>)}</section>
}
export function Accounting(){
 const apps=useList('/v1/AppInstall').filter(a=>['QuickBooks','Xero','Sage Business Cloud'].includes(a.app))
 const locations=useList('/v1/Location')
 const [error,setError]=useState('')
 const [from,setFrom]=useState('')
 const [until,setUntil]=useState('')
 const [mode,setMode]=useState('daily')
 async function download(a:Row){
 try{
 setError('')
 if(!window.matchMedia('(pointer:fine)').matches)throw Error('Export from a laptop or desktop')
 const params=new URLSearchParams()
 if(from)params.set('from',new Date(from).toISOString())
 if(until)params.set('to',new Date(until).toISOString())
 await api.download('/v1/reports/accounting/'+a.id+'/'+mode+'?'+params,a.app+'-'+mode+'.csv')
 }catch(e){setError((e as Error).message)}
 }
 return <><h1>Accounting exports</h1><Notice error={error}/>
 <p>Install QuickBooks, Xero or Sage Business Cloud at a location first. Prepare a local CSV for mapping to your accounts. Automatic posting is unavailable.</p>
 <section className="card"><label>Posting type<select value={mode} onChange={e=>setMode(e.target.value)}>{['daily','transactions','purchases','products','customers','suppliers'].map(k=><option key={k}>{k}</option>)}</select></label>
 {['products','customers','suppliers'].includes(mode)?<p>Includes the entire business directory.</p>:<><p>Defaults to the last 24 hours. Amounts use minor currency units.</p><label>From<input type="datetime-local" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>Until (exclusive)<input type="datetime-local" value={until} onChange={e=>setUntil(e.target.value)}/></label></>}
 {apps.map(a=><p key={a.id}><button className="primary" onClick={()=>void download(a)}>Download for {a.app} · {locations.find(l=>l.id===a.locationId)?.name}</button></p>)}</section></>
}
