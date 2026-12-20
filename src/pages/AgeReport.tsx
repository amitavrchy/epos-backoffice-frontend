import {useState,useEffect} from 'react'
import {api,type Row} from '../lib/api'
import {Notice} from '../components/ui'
export function AgeReport(){
 const [rows,setRows]=useState<Row[]>([])
 const [error,setError]=useState('')
 useEffect(()=>{void api.get<Row[]>('/v1/audit?action=age.*&limit=1000').then(setRows,e=>setError(e.message))},[])
 return <><h1>Age verification</h1><Notice error={error}/><table><thead><tr>{['Time','Operator','Product','Minimum age','Method','Decision'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{new Date(r.createdAt).toLocaleString()}</td><td>{r.staffName}</td><td>{r.after.product}</td><td>{r.after.required}</td><td>{r.after.method}</td><td>{r.action.slice(4)}</td></tr>)}</tbody></table></>
}
