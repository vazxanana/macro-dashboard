import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
// Standalone, opt-in comparison. The bundled reference is never part of AureumDesk.
const require=createRequire(import.meta.url);
if(!process.env.PINETS_MODULE||!path.isAbsolute(process.env.PINETS_MODULE))throw Error('Set PINETS_MODULE to a separately built, absolute PineTS module path.');
const {PineTS,Indicator}=await import(pathToFileURL(require.resolve(process.env.PINETS_MODULE)).href);
const P=require(process.env.ASTRAEA_PINE_ENGINE || '../../assets/ms-script.js');
const start = 1700006400, n=16;
const bars=Array.from({length:n},(_,i)=>({time:start+i*3600,open:100,high:101,low:99,close:100,volume:1,openTime:(start+i*3600)*1000,closeTime:(start+(i+1)*3600)*1000-1}));
const sym={tickerid:'TEST:X',ticker:'X',root:'X',prefix:'TEST',type:'crypto',currency:'USD',timezone:'UTC',mintick:.01,pointvalue:1,mincontract:1,minmove:1,pricescale:100,session:'24x7',description:'X'};
const panes=async(source,b=bars)=>{
 const provider={configure(){},async getSymbolInfo(){return sym},async getMarketData(){return b}};
 const a=await new PineTS(provider,'TEST:X','60',b.length,undefined,b.at(-1).closeTime).run(new Indicator(source));
 const r=P.run('pine',source,b,{pointValue:1,scriptFirst:true});
 return [a,r];
};
const peak='//@version=6\nstrategy("Peak",pyramiding=2)\nif bar_index == 1\n    strategy.entry("L",strategy.long,qty=2)\nif bar_index == 2\n    strategy.entry("L2",strategy.long,qty=3)\nif bar_index == 7\n    strategy.entry("S",strategy.short,qty=4)\nif bar_index == 9\n    strategy.entry("S2",strategy.short,qty=2)\nif bar_index == 11\n    strategy.close_all()\nplot(strategy.max_contracts_held_long,"Long")\nplot(strategy.max_contracts_held_short,"Short")\nplot(strategy.max_contracts_held_all,"All")';
let [a,r]=await panes(peak);
for (const title of ['Long','Short','All']) {
 const left=a.plots[title].data.map(x=>x.value);
 const right=r.plots.find(p=>p.title===title).v;
 assert.deepEqual(right,left);
 console.log(title,JSON.stringify(right));
}
for(const fn of ['strategy.cancel("L",when=bar_index == 5)','strategy.cancel_all(when=bar_index == 5)']){
 const x='//@version=5\nstrategy("Conditional cancellation")\nif bar_index == 0\n    strategy.entry("L",strategy.long,qty=2,limit=99)\n'+fn+'\nplot(strategy.position_size,"Position")';
 for(const trigger of [4,6]){
  [a,r]=await panes(x,bars.map((b,i)=>({...b,low:i===trigger?98:99.5})));
  const left=a.plots.Position.data.map(x=>x.value),right=r.plots[0].v;
  assert.deepEqual(right,left);
  console.log(fn,'trigger',trigger,JSON.stringify(right));
 }
}
