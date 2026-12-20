import {strToU8,zipSync} from 'fflate'
import type {Row} from './api'

// Minimal OOXML table packages. Strings are inline literals, never formulas.
const xml=(value:unknown)=>String(value==null?'':typeof value==='object'?JSON.stringify(value):value).split('').filter(c=>c.charCodeAt(0)>=32||'\t\n\r'.includes(c)).join('').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const base='http://schemas.openxmlformats.org/'
const rel=base+'officeDocument/2006/relationships'
const relationships=(type:string,target:string)=>'<Relationships xmlns="'+base+'package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'/'+type+'" Target="'+target+'"/></Relationships>'
const mime='application/vnd.openxmlformats-officedocument.'
export function exportTable(name:string,ext:string,rows:Row[]){
 if(!window.matchMedia('(pointer:fine)').matches)return alert('Export from a laptop or desktop')
 const columns=[...new Set(rows.flatMap(r=>Object.keys(r)))]
 const matrix=[columns,...rows.map(r=>columns.map(c=>r[c]))]
 const word=ext==='docx'
 const path=word?'word/document.xml':'xl/workbook.xml'
 const type=word?'wordprocessingml.document':'spreadsheetml.sheet'
 const files:Record<string,Uint8Array>={}
 const add=(p:string,s:string)=>{files[p]=strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+s)}
 add('_rels/.rels',relationships('officeDocument',path))
 const override=(p:string,t:string)=>'<Override PartName="/'+p+'" ContentType="'+mime+t+'+xml"/>'
 add('[Content_Types].xml','<Types xmlns="'+base+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+override(path,type+'.main')+(word?'':override('xl/worksheets/sheet1.xml','spreadsheetml.worksheet'))+'</Types>')
 if(word){
   const cell=(v:unknown)=>'<w:tc><w:p><w:r><w:t>'+xml(v)+'</w:t></w:r></w:p></w:tc>'
   const grid=columns.map(()=>'<w:gridCol w:w="'+Math.floor(14000/Math.max(1,columns.length))+'"/>').join('')
   add(path,'<w:document xmlns:w="'+base+'wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>'+xml(name)+'</w:t></w:r></w:p><w:tbl><w:tblGrid>'+grid+'</w:tblGrid>'+matrix.map(row=>'<w:tr>'+row.map(cell).join('')+'</w:tr>').join('')+'</w:tbl><w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/></w:sectPr></w:body></w:document>')
 }else{
   const ns=base+'spreadsheetml/2006/main'
   add(path,'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="Report" sheetId="1" r:id="rId1"/></sheets></workbook>')
   add('xl/_rels/workbook.xml.rels',relationships('worksheet','worksheets/sheet1.xml'))
   const cell=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?'<c><v>'+v+'</v></c>':'<c t="inlineStr"><is><t>'+xml(v)+'</t></is></c>'
   add('xl/worksheets/sheet1.xml','<worksheet xmlns="'+ns+'"><sheetData>'+matrix.map(row=>'<row>'+row.map(cell).join('')+'</row>').join('')+'</sheetData></worksheet>')
 }
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([new Uint8Array(zipSync(files))],{type:mime+type}))
 a.download=name+'.'+ext
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}