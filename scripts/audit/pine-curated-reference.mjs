import assert from 'node:assert/strict';
import path from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const require=createRequire(import.meta.url);
if(!process.env.PINETS_MODULE||!path.isAbsolute(process.env.PINETS_MODULE))throw Error('Set PINETS_MODULE to a separate PineTS module path.');
const {PineTS}=await import(pathToFileURL(require.resolve(process.env.PINETS_MODULE)).href);
const P=require('../../assets/ms-script.js');
const sequence=[13,14,15,15,13,12,12,14,14,12,15,16,13,11,11,12];
let seed=123;
const bars=Array.from({length:2432},(_,i)=>{
 if(i%16===0)seed=(Math.imul(seed,1664525)+1013904223)>>>0;
 const close=sequence[i%16]+seed%8;
 const time=1704067200+i*900;
 return {time,openTime:time*1000,closeTime:(time+900)*1000-1,open:close,high:close+.25,low:close-.25,close,volume:20};
});
const source=`//@version=6
indicator("Structure and rank fixtures")
plot(ta.pivothigh(close, 2, 1), "Pivot H")
plot(ta.pivotlow(close, 2, 1), "Pivot L")
plot(ta.rci(close, 4), "Rank")
`;
const native=P.run('pine',source,bars,{baseSec:900});
const ref=await new PineTS(bars,'FIXTURE','15',bars.length).run(source);
let count=0;
for(const plot of native.plots){
 const oracle=ref.plots[plot.title].data;
 assert.equal(oracle.length,plot.v.length);
 for(let i=4;i<bars.length;i++){
  const expected=Number.isFinite(oracle[i].value)?oracle[i].value:null,actual=plot.v[i];
  if(expected===null||actual===null)assert.equal(actual,expected,plot.title+' at index '+i);
  else assert.ok(Math.abs(expected-actual)<1e-8,plot.title+' at index '+i);
  count++;
 }
 console.log('MATCH',plot.title, bars.length-4);
}
console.log(count+' comparable study values match. Excludes warm-up bars.');
