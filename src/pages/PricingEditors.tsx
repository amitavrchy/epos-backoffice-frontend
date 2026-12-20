import {useEffect,useState} from 'react'
import {api,toMajor,toMinor,type Row} from '../lib/api'
import {Field,Notice} from '../components/ui'
import type {FieldSpec} from '../lib/form'

const scope:FieldSpec[]=[
 {key:'productIds',label:'Products',type:'multiselect',ref:'/v1/Product'},
 {key:'categoryIds',label:'Categories (direct members only)',type:'multiselect',ref:'/v1/Category'}
]
export function Meals({groups,change}:{groups:Row[],change:(rows:Row[])=>void}){
 const fields:FieldSpec[]=[{key:'name',label:'Course',type:'text'},{key:'quantity',label:'Quantity',type:'int'},...scope]
 return <fieldset><legend>Meal groups</legend>
 {groups.map((g,i)=><fieldset key={i}><legend>Group {i+1}</legend>{fields.map(f=><Field key={f.key} f={{...f,key:f.key+i}} value={g[f.key]??(f.type==='multiselect'?[]:'')} onChange={v=>change(groups.map((x,j)=>j===i?{...x,[f.key]:f.type==='int'?Number(v):v}:x))}/>)}
 <button type="button" onClick={()=>change(groups.filter((_,j)=>j!==i))}>Remove group</button></fieldset>)}
 <button type="button" onClick={()=>change([...groups,{name:'',quantity:1}])}>Add group</button></fieldset>
}

export function Prices({id}:{id:string}){
 const endpoint='/v1/PriceBand/'+id+'/Prices'
 const [rows,setRows]=useState<Row[]|null>(null)
 const [msg,setMsg]=useState<{ok?:string,error?:string}>({})
 useEffect(()=>{void api.get<Row[]>(endpoint).then(list=>setRows(list.map(r=>({...r,price:toMajor(r.price),eatOutPrice:r.eatOutPrice==null?'':toMajor(r.eatOutPrice)}))),e=>setMsg({error:e.message}))},[endpoint])
 async function save(){
 if(!rows)return
 try{
 if(rows.some(r=>!r.productId||r.price==='')) throw Error('Choose a product and price for each override')
 await api.put(endpoint,{prices:rows.map(r=>({productId:r.productId,price:toMinor(r.price),eatOutPrice:r.eatOutPrice===''?null:toMinor(r.eatOutPrice)}))})
 setMsg({ok:'Prices saved'})
 }catch(e){setMsg({error:(e as Error).message})}
 }
 const fields:FieldSpec[]=[{key:'productId',type:'select',ref:'/v1/Product',label:'Product'},{key:'price',type:'money',label:'Price'},{key:'eatOutPrice',type:'money',label:'Eat out'}]
 return <fieldset><legend>Product prices</legend><Notice {...msg}/>{rows && <>
 {rows.map((r,i)=><fieldset key={i}>{fields.map(f=><Field key={f.key} f={{...f,key:f.key+i}} value={r[f.key]} onChange={v=>setRows(rows.map((x,j)=>i===j?{...x,[f.key]:v}:x))}/>)}<button onClick={()=>setRows(rows.filter((_,j)=>i!==j))}>Remove</button></fieldset>)}
 <button onClick={()=>setRows([...rows,{productId:'',price:'',eatOutPrice:''}])}>Add price</button> <button className="primary" onClick={()=>void save()}>Save prices</button></>}</fieldset>
}

