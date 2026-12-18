'use strict';
// Normalize an authorized, English TradingView "List of Trades" CSV locally.
const fs=require('node:fs');
const {cells,number,timestamp}=require('./pine-chart-export.cjs');

const names={id:'Trade #',type:'Type',time:'Date and time',price:'Price',qty:'Position size (qty)'};
const types=new Map([
 ['entry long',['entry',1]],['exit long',['exit',1]],
 ['entry short',['entry',-1]],['exit short',['exit',-1]]
]);
const digest=s=>require('node:crypto').createHash('sha256').update(s).digest('hex');

function normalizeTradeExport(raw,spec={}){
 if(typeof raw!=='string'||raw.length>32000000)throw Error('Use a trade CSV up to 32 million characters');
 if(!spec||typeof spec!=='object'||Array.isArray(spec)||Object.keys(spec).some(k=>!['columns','zone'].includes(k)))throw Error('Invalid trade CSV configuration');
 const {columns={},zone}=spec;
 if(!columns||typeof columns!=='object'||Array.isArray(columns)||Object.entries(columns).some(([k,v])=>!Object.hasOwn(names,k)||typeof v!=='string'||!v.trim()))throw Error('Invalid trade column mapping');
 if(zone!==undefined&&zone!=='UTC')throw Error('Timezone-free timestamps require the original export to be set to UTC');
 const lines=raw.replace(/^\uFEFF/,'').trimEnd().split(/\r\n|\n|\r/);
 if(lines.length>100001)throw Error('Use at most 100,000 trade rows');
 const headers=cells(lines.shift());
 const required=Object.entries({...names,...columns}).map(([field,name])=>{
  const found=headers.flatMap((h,i)=>h.toLowerCase()===name.toLowerCase()?[i]:[]);
  if(found.length!==1)throw Error('Missing or ambiguous trade '+field+' column '+name);
  return found[0];
 });
 if(new Set(required).size!==required.length)throw Error('Trade field mappings must select distinct columns');

 const pairs=new Map();
 for(const [index,line] of lines.entries()){
  try{
   const row=cells(line);
   if(row.length!==headers.length)throw Error('Wrong field count');
   const [id,type,time,price,qty]=required.map(i=>row[i]);
   if(!/^[1-9]\d*$/.test(id)||!Number.isSafeInteger(+id))throw Error('Invalid trade number');
   const kind=types.get(type.toLowerCase());
   if(!kind)throw Error('Expected Entry/Exit Long/Short (closed trades only)');
   const [side,dir]=kind;
   // TradingView may export timezone-free timestamps; never infer a timezone.
   let stamp=time;
   const local=/^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d)(:\d\d)?$/.exec(time);
   if(local&&zone==='UTC')stamp=local[1]+'T'+local[2]+(local[3]||':00')+'Z';
   // Date.parse can roll impossible days forward. Reject those before reusing the shared timestamp parser.
   const day=/^(\d{4}-\d\d-\d\d)T/.exec(stamp);
   if(day){
    const checked=new Date(day[1]+'T00:00:00Z');
    if(!Number.isFinite(+checked)||checked.toISOString().slice(0,10)!==day[1]||stamp.slice(11,13)==='24')throw Error('Invalid trade date');
   }
   const t=timestamp(stamp),p=number(price),q=number(qty);
   if(q<=0)throw Error('Position quantity must be positive');
   const pair=pairs.get(+id)||{};
   if(pair[side])throw Error('Duplicate '+side+' for trade '+id);
   pair[side]={dir,t,p,q};pairs.set(+id,pair);
  }catch(e){throw Error('Trade CSV row '+(index+2)+': '+e.message);}
 }
 // Strategy Reports can sort newest first or interleave entry/exit. Use the
 // exported trade number for identity and preserve its order for the oracle.
 const fills=[...pairs.entries()].sort((a,b)=>a[0]-b[0]).map(([id,{entry,exit}])=>{
  if(!entry||!exit)throw Error('Trade '+id+' is missing an entry or exit');
  if(entry.dir!==exit.dir||entry.q!==exit.q||exit.t<entry.t)throw Error('Trade '+id+' has inconsistent direction, quantity or chronology');
  return {t0:entry.t,t1:exit.t,dir:entry.dir,entry:entry.p,exit:exit.p,qty:entry.q};
 });
 return {fills,csvSHA256:digest(raw)};
}
if(require.main===module){
 try{
  const [csv,config,...extra]=process.argv.slice(2);
  if(!csv||extra.length)throw Error('Usage: node scripts/pine-trade-export.cjs list-of-trades.csv [columns.json]');
  const read=file=>fs.readFileSync(file,'utf8');
  const {fills,csvSHA256}=normalizeTradeExport(read(csv),config===undefined?undefined:JSON.parse(read(config)));
  console.log(JSON.stringify(fills,null,2));
  console.error('Trade CSV SHA-256: '+csvSHA256);
 }catch(e){console.error(e.message);process.exitCode=2;}
}
module.exports={normalizeTradeExport};
