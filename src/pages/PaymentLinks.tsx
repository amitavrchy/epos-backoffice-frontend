import {useEffect,useState} from 'react'
import {api,money,toMinor,type Row} from '../lib/api'
import {useList} from '../lib/lookups'
import {Notice} from '../components/ui'
export function PaymentLinks(){
 const [now,setNow]=useState(Date.now)
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),10000);return ()=>clearInterval(timer)},[])
 const [step,setStep]=useState(1)
 const [amount,setAmount]=useState('')
 const [description,setDescription]=useState('')
 const [expires,setExpires]=useState('')
 const [error,setError]=useState('')
 const [version,setVersion]=useState(1)
 const links=useList('/v1/PaymentLink',version)
 async function create(){
 try{
 await api.post<Row>('/v1/PaymentLink',{amount:toMinor(amount),description,expiresAt:new Date(expires).toISOString()})
 setStep(1);setAmount('');setDescription('');setExpires('');setError('');setVersion(v=>v+1)
 }catch(e){setError((e as Error).message)}
 }
 return <><h1>Payment links · simulator</h1><p>Local testing only. No card details or real payments. Links cannot be edited and are never sent automatically.</p><Notice error={error}/>
 <section className="card"><h2>Step {step} of 3</h2>
 {step===1&&<><label>Description<input value={description} onChange={e=>setDescription(e.target.value)}/></label><label>Amount<input type="number" step=".01" value={amount} onChange={e=>setAmount(e.target.value)}/></label></>}
 {step===2&&<label>Expiry<input type="datetime-local" value={expires} onChange={e=>setExpires(e.target.value)}/></label>}
 {step===3&&<p>{description} · {money(toMinor(amount))} · expires {new Date(expires).toLocaleString()}</p>}
 {step>1&&<button onClick={()=>setStep(step-1)}>Back</button>}<button className="primary" disabled={!description||!(toMinor(amount)>0)||(step>1&&!(Date.parse(expires)>now))} onClick={()=>step===3?void create():setStep(step+1)}>{step===3?'Create link':'Next'}</button></section>
 <table><tbody>{links.map(l=><tr key={l.id}><td>{l.description}</td><td>{money(l.amount)}</td><td>{l.simulatedAt?'Simulated':Date.parse(l.expiresAt)<now?'Expired':<a href={(import.meta.env.VITE_STORE_URL||'http://localhost:3000')+'/?pay='+l.id} target="_blank" rel="noreferrer">Open link</a>}</td></tr>)}</tbody></table></>
}
export function Outbox(){
 const rows=useList('/v1/Outbox',1)
 return <><h1>Local outbox</h1><p>Pending requests. No delivery provider connected.</p><table><tbody>{rows.map(r=><tr key={r.id}><td>{new Date(r.createdAt).toLocaleString()}</td><td>{r.channel}</td><td>{r.kind}</td><td>{r.recipient}</td></tr>)}</tbody></table></>
}