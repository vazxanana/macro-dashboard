import fs from 'node:fs';
import {audit} from './feature-audit.mjs';
const read=p=>JSON.parse(fs.readFileSync('history/'+p+'.json','utf8')).records;
const desks=['dom','lyriac','msnr','nq2'];
const books=Object.fromEntries(desks.map(k=>[k,read(k+'/desk')]));
const rows=read('obsidian/v2').filter(t=>Number.isFinite(t.R)&&Number.isFinite(t.endT)).map(t=>{
 const features={};
 for(const k of desks){
  const prior=books[k].filter(x=>(x.market||'xau')===t.market&&x.src==='live'&&Number.isFinite(x.first)&&x.first>=x.t&&x.first<t.t&&x.t<t.t&&x.t>=t.t-14400&&!['nq2-t1','lyriac-gotobi'].includes(x.kind));
  const last=Math.max(...prior.map(x=>x.t));
  const latest=prior.filter(x=>x.t===last);
  const sides=new Set(latest.map(x=>x.side));
  if(sides.size===1) features[k+'_agree']={value:sides.has(t.side),availableAt:Math.max(...latest.map(x=>x.first))};
 }
 if(!['xau','nas100'].includes(t.market))throw Error('Unknown market');
 return {id:t.id,market:t.market==='xau'?'XAUUSD':'NAS100',entryTime:t.t,exitTime:t.endT,grossR:t.R,costR:(t.market==='xau'?.20:t.entry*.000054)/Math.abs(t.entry-t.stop),features};
});
if(!rows.length)throw Error('Empty ledger');
fs.writeFileSync('desk-transfer-results.json',JSON.stringify({rows:rows.length,groups:audit(rows)},null,2));
console.log('Audited closed trades:',rows.length);
