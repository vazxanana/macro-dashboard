import path from 'node:path';
import {pathToFileURL} from 'node:url';
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
if(!process.env.PINETS_MODULE||!path.isAbsolute(process.env.PINETS_MODULE))throw Error('Set PINETS_MODULE to a separate PineTS module path.');
const {PineTS,Indicator}=await import(pathToFileURL(require.resolve(process.env.PINETS_MODULE)).href);
const native=require('../../assets/ms-script.js');
const sym={tickerid:'TEST:X',ticker:'X',root:'X',prefix:'TEST',type:'crypto',currency:'USD',timezone:'UTC',mintick:1,pointvalue:1,mincontract:1,minmove:1,pricescale:1,session:'24x7',description:'X'};
const base=1700006400;
const bars=Array.from({length:8},(_,i)=>({time:base+3600*i,open:i===3?107:100+i,high:104+i,low:96+i,close:101+i,volume:1,openTime:(base+i*3600)*1000,closeTime:(base+(i+1)*3600)*1000-1}));
const start='if bar_index == 0\n    strategy.entry("Buy",strategy.long,qty=4,comment="First fill")\nif bar_index == 2\n    ';
const go='strategy.entry("Sell",strategy.short,qty=2,comment="Opposite fill")', now='strategy.close_all(comment="Flatten",immediately=true)', close='\nif bar_index == 5\n    strategy.close_all()';
const bracket='if bar_index == 0\n    strategy.entry("Buy",strategy.long)\n    strategy.exit("Bracket","Buy",stop=98,limit=110,comment="fallback",comment_loss="stop hit",comment_profit="target hit")';
const trail='if bar_index == 0\n    strategy.entry("Buy",strategy.long)\n    strategy.exit("Trail","Buy",trail_points=3,trail_offset=1,comment="fallback",comment_trailing="trail hit")';
const high=bars.map((b,i)=>i===1?{...b,high:111,low:100}:b);
for (const [name,script,b] of [
 ['close then reversal',start+now+'\n    '+go+close,bars],
 ['reversal then close',start+go+'\n    '+now+close,bars],
 ['partial close then reversal',start+'strategy.close("Buy",comment="Reduce",qty_percent=25)\n    '+go+close,bars],
 ['positional immediate',start+'strategy.close("Buy","Done",4,100,"message",true)',bars],
 ['profit leg',bracket,high],
 ['stop leg',bracket,bars],
 ['trailing leg',trail,high],
]){
 const source='//@version=6\nstrategy("Fill attribution")\n'+script;
 const provider={configure(){},async getSymbolInfo(){return sym},async getMarketData(){return b}};
 const ctx=await new PineTS(provider,'TEST:X','60',b.length,undefined,b.at(-1).closeTime).run(new Indicator(source));
 const ref=ctx.strategy.closedtrades.map(t=>[t.entry_bar_index,t.exit_bar_index,t.entry_price,t.exit_price,Math.abs(t.size),t.entry_id,t.exit_id,t.entry_comment,t.exit_comment??null]);
 const got=native.run('pine',source,b,{pointValue:1,scriptFirst:true,executionModel:'tradingview-ohlc',baseSec:3600,mintick:1}).strategy.trades.filter(t=>t.why!=='end').map(t=>[t.i,t.j,t.entry,t.exit,t.qty,t.id,t.exitId,t.entryComment,t.exitComment]);
 try{assert.deepEqual(got,ref);console.log('PASS',name,JSON.stringify(got));}catch{console.log('DIFFERENCE',name,JSON.stringify({got,ref}));process.exitCode=1;}
}
