import {Meals,Prices} from './PricingEditors'
import type {Row} from '../lib/api'
import type {ResourceSpec} from '../components/ResourcePage'
import type {FieldSpec} from '../lib/form'

const schedule:FieldSpec[]=[
 {key:'name',label:'Name',type:'text',required:true},
 {key:'priority',label:'Priority (1 first, 99 last)',type:'int',required:true},
 {key:'isEnabled',label:'Enabled',type:'bool'},
 {key:'locationIds',label:'Locations (empty for all)',type:'multiselect',ref:'/v1/Location'},
 {key:'startDate',label:'First day',type:'date'}, {key:'endDate',label:'Last day',type:'date'},
 {key:'startTime',label:'From (HH:MM)',type:'text'}, {key:'endTime',label:'Until (HH:MM)',type:'text'},
 {key:'days',label:'Days (empty for every day)',type:'multiselect',options:['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((label,i)=>({label,value:String(i)}))}
]
const scope:FieldSpec[]=[
 {key:'productIds',label:'Products',type:'multiselect',ref:'/v1/Product'},
 {key:'categoryIds',label:'Categories (direct members only)',type:'multiselect',ref:'/v1/Category'}
]
const select=(key:string,label:string,values:string[]):FieldSpec=>({key,label,type:'select',required:true,options:values.map(value=>({value,label:value.replaceAll('_',' ')}))})
const columns=[{key:'name',label:'Name'},{key:'priority',label:'Priority'},{key:'isEnabled',label:'Status',text:(r:Row)=>r.isEnabled?'Active':'Disabled'}]
const transformPayload=(p:Row)=>({...p,days:p.days.map(Number)})
const defaults={isEnabled:true,priority:50}
export const pricing:Record<string,ResourceSpec>={
 promotions:{
 title:'Promotions',singular:'promotion',endpoint:'/v1/Promotion',canDelete:false,
 description:'For buy one get one free choose X for Y, buy 2, pay 1 and enable mix and match. The cheapest item is free.',
 columns:[...columns,{key:'promotionType',label:'Rule'}],defaults:{...defaults,dining:'all',scope:'all',promotionType:'percentage'},
 fields:[...schedule,select('promotionType','Rule',['percentage','x_for_y','x_for_price','meal_deal']),
 {key:'buyQuantity',label:'Buy quantity (X)',type:'int'},
 {key:'payQuantity',label:'Pay quantity (Y)',type:'int'},
 {key:'percentage',label:'Percentage off',type:'number'},
 {key:'price',label:'Bundle or meal price',type:'money'},
 {key:'mixAndMatch',label:'Mix and match',type:'bool'},
 {key:'isExclusive',label:'Do not combine with other offers',type:'bool'},
 select('dining','Dining',['all','eat_in','eat_out']),
 {key:'customerTypeIds',label:'Customer types (empty for all)',type:'multiselect',ref:'/v1/CustomerType'},
 select('scope','Scope (meal deals use groups below)',['all','product','category']),...scope],
 customFields:(values,set)=>values.promotionType==='meal_deal'?<Meals groups={JSON.parse(values.meals)} change={g=>set('meals',JSON.stringify(g))}/>:null,
 transformPayload
 },
 bands:{
 title:'Price bands',singular:'band',endpoint:'/v1/PriceBand',canDelete:false,columns:[...columns,{key:'adjustPercentage',label:'Adjustment %'},{key:'deviceGroup',label:'Group'}],
 description:'Set a percentage for all products or edit a saved band to override individual prices. Times follow the business time zone.',
 defaults,fields:[...schedule,{key:'adjustPercentage',label:'Adjust all prices by %',type:'number'},{key:'deviceGroup',label:'Device group (exact name)',type:'text'},{key:'deviceIds',label:'Devices (empty for all)',type:'multiselect',ref:'/v1/Device'}],
 transformPayload, extraEdit:r=><Prices id={r.id}/>
 }
}

