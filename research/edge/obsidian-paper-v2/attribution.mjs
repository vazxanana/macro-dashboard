import fs from 'node:fs';
import assert from 'node:assert/strict';
import * as K from '../_lib/edgekit.mjs';
import {frames} from '../combo-grid-3/run.mjs';
import {download} from './indicators.mjs';
import {validate} from './gold.mjs';

const study=(books)=>{
const desks=['dom','lyriac','msnr','nq2'];
const v2=books.v2.filter(t=>t.t>=Date.UTC(2026,0,1)/1000);
const rows=v2.map(x=>{
 const cost=(x.market==='xau'?0.20:x.entry*.000054)/Math.abs(x.entry-x.stop);
 return {...x,cost,net:x.R-cost};
});
const round=x=>Math.round(x*1e4)/1e4;
const stats=xs=>{
 const sum=fn=>round(xs.reduce((s,x)=>s+fn(x),0));
 const net=sum(x=>x.net);
 return {n:xs.length,net,mean:xs.length?round(net/xs.length):null,double:sum(x=>x.net-x.cost),firstHalf:sum(x=>x.t<Date.UTC(2026,6,1)/1000?x.net:0)};
};
const out={};
for(const m of ['xau','nas100']){
 const sample=rows.filter(x=>x.market===m);
 const deskData=Object.fromEntries(desks.map(k=>[k,books[k].filter(t=>(t.market||'xau')===m&&!['nq2-t1','lyriac-gotobi'].includes(t.kind))]));
 const market={base:stats(sample),costBelow:stats(sample.filter(x=>x.cost<=.05)),costAbove:stats(sample.filter(x=>x.cost>.05)),desks:{}};
 for(const k of [...desks,'combined']){
 const sources=k==='combined'?Object.values(deskData):[deskData[k]];
 if(!sources.some(xs=>xs.length))continue;
 const counts={};
 for(const mode of ['recorded','reconstructed']){
 const buckets={agree:[],oppose:[],mixed:[],quiet:[]};
 for(const t of sample){
 const sides=new Set();
 for(const source of sources){
 const earlier=source.filter(x=>x.t<t.t&&x.t>=t.t-14400&&
   (mode==='reconstructed'||x.src==='live'&&x.first>=x.t&&x.first<t.t));
 const last=Math.max(...earlier.map(x=>x.t));
 for(const x of earlier)if(x.t===last)sides.add(x.side);
 }
 buckets[sides.size>1?'mixed':!sides.size?'quiet':sides.has(t.side)?'agree':'oppose'].push(t);
 }
 counts[mode]=Object.fromEntries(Object.entries(buckets).map(([k,a])=>[k,stats(a)]));
 }
 market.desks[k]=counts;
 }
 out[m]=market;
}
return out;
};
const read=k=>JSON.parse(fs.readFileSync(k));
const utc=(y,m=0,d=1)=>Date.UTC(y,m,d)/1000;
const books=Object.fromEntries(['dom','lyriac','msnr','nq2','obsidian','v2'].map(k=>[k,read('history/'+(k==='v2'?'obsidian/v2':k+'/desk')+'.json').records.map(t=>({...t,market:t.market||'xau'}))]));
assert.equal(books.v2.length,4122);
const results=study(books);
const current=books.v2.filter(t=>t.t>=utc(2026));
assert.equal(current.length,660);
const round=x=>+x.toFixed(5);
for(const market of Object.keys(results)){
  const pairs=[];
  for(const t of current.filter(t=>t.market===market)){
    const match=books.obsidian.filter(x=>x.t===t.t&&x.market===market&&x.side===t.side&&t.kind===x.kind&&Math.abs(t.entry-x.entry)<.01&&Math.abs(t.stop-x.stop)<.01);
    if(match.length!==1||!Number.isFinite(match[0].R))continue;
    const cost=(market==='xau'?.20:t.entry*.000054)/Math.abs(t.entry-t.stop);
    pairs.push([match[0].R-cost,t.R-cost,t.R-match[0].R]);
  }
  const total=i=>round(pairs.reduce((s,p)=>s+p[i],0));
  const diff=pairs.map(p=>p[2]);
  results[market].paired={n:pairs.length,original:total(0),v2:total(1),delta:total(2),better:diff.filter(x=>x>.001).length,worse:diff.filter(x=>x<-.001).length};
  console.log('PAIRED',market,JSON.stringify(results[market].paired));
}

const ref=read(new URL('gold-results.json',import.meta.url));
const all=[];
for(let y=2021;y<=2026;y++){
  const from=utc(y-1,11),until=y===2026?utc(y,11,19):utc(y+1);
  const bars=await download(y,from,until,'xau');
  assert.equal(validate(bars,from,until).sha256,ref.coverage[y-2021].sha256);
  const H=frames(bars.map(x=>({t:x.time,e:x.time+300,o:x.open,h:x.high,l:x.low,c:x.close})))['1h'];
  for(const t of books.v2.filter(t=>t.market==='xau'&&t.t>=utc(y)&&t.t<until)){
    const i=K.closedCount(H,t.t)-1;
    assert.ok(i>=14&&H[i].e<=t.t&&H[i].e>t.t-5*86400);
    let sum=0;
    for(let j=i-13;j<=i;j++)sum+=Math.max(H[j].h-H[j].l,Math.abs(H[j].h-H[j-1].c),Math.abs(H[j].l-H[j-1].c));
    const risk=Math.abs(t.entry-t.stop),ratio=14*risk/sum;
    assert.ok(Number.isFinite(ratio)&&ratio>0);
    all.push({y,band:ratio>.889?'high':ratio>.529?'mid':'low',net:t.R-.20/risk,double:t.R-.40/risk});
  }
}
function summarize(rows){
  const n=rows.length,net=rows.reduce((s,x)=>s+x.net,0),double=rows.reduce((s,x)=>s+x.double,0);
  return {n,net:round(net),mean:n?round(net/n):null,doubleMean:n?round(double/n):null};
}
function group(rows){
  return Object.fromEntries(['low','mid','high','rest'].map(k=>[k,summarize(rows.filter(x=>k==='rest'?x.band!=='high':x.band===k))]));
}
assert.equal(all.length,books.v2.filter(x=>x.market==='xau').length);
const periods=[2021,2023,2025].map(y=>group(all.filter(x=>x.y===y||x.y===y+1)));
const pass=periods.every(({high,rest})=>high.n>=100&&high.mean>rest.mean&&high.doubleMean>rest.doubleMean);
const annual=[2021,2022,2023,2024,2025,2026].map(y=>group(all.filter(x=>x.y===y)));
const atr={pass,periods,annual,all:group(all)};
console.log('ATR',JSON.stringify(atr));
console.log('DESKS',JSON.stringify(results));
fs.writeFileSync('attribution.json',JSON.stringify({results,atr},null,2));
