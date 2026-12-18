'use strict';
// Optional standalone PineTS reference. Do not install it as an Astraea
// dependency or point this runner at private/workspace Pine. Inputs below are
// deliberately fixed and synthetic. Production, network data and keys aren't used.
const path=require('node:path');
const assert=require('node:assert/strict');
const native=require(process.env.ASTRAEA_PINE_ENGINE || '../../assets/ms-script.js');

const pairs=[
 ['replace default','str.replace("ababa", "ab", "Q") == "Qaba"'],
 ['replace occurrence','str.replace("ababa", "ab", "Q", 1) == "abQa"'],
 ['replace non-overlap','str.replace("aaa", "aa", "Q", 1) == "aaa"'],
 ['replace absent','str.replace("abc", "z", "Q") == "abc"'],
 ['replace literal dollar','str.replace("abc", "b", "$&") == "a$&c"'],
 ['replace empty target','str.replace("abc", "", "-", 2) == "ab-c"'],
 ['replace_all non-overlap','str.replace_all("aaa", "aa", "Q") == "Qa"'],
 ['replace_all deletion','str.replace_all("abcabc", "abc", "") == ""'],
 ['replace_all zero-width','str.replace_all("abc", "", "-") == "-a-b-c-"'],
 ['replace_all empty input','str.replace_all("", "", "-") == "-"'],
 ['trim and case','str.upper(str.trim("  gold  ")) == "GOLD"'],
 ['substring and pos','str.substring("AUREUM", str.pos("AUREUM", "R"), 5) == "REU"'],
];
const fixtures=[...pairs.map(([name,check])=>[name,'plot(('+check+') ? 1 : 0, title="fixture")',1]),
 ['sma baseline','plot(ta.sma(close, 5), title="fixture")',131],
 ['rolling high baseline','plot(ta.highest(high, 9), title="fixture")',134],
];
const bars=Array.from({length:33},(_,i)=>({time:1700000040+i*60,open:100+i,high:102+i,low:98+i,close:101+i,volume:100}));
async function main(){
 if(!process.env.PINETS_MODULE||!path.isAbsolute(process.env.PINETS_MODULE))throw new Error('Set PINETS_MODULE to a separately installed, absolute PineTS module path.');
 const {PineTS}=await import(require('node:url').pathToFileURL(require.resolve(process.env.PINETS_MODULE)).href);
 const candles=bars.map(({time,...bar})=>({...bar,openTime:time*1000,closeTime:(time+60)*1000-1}));
 let failed=0,agreement=0,referenceOnlyDifference=0;
 for(const [name,statement,want] of fixtures){
  const script='//@version=6\nindicator("Pine offline comparison")\n'+statement;
  try{
   const other=await new PineTS(candles,'FIXTURE','1',candles.length).run(script);
   const expected=other.plots.fixture.data.map(x=>Number.isFinite(x.value)?x.value:null);
   const actual=native.run('pine',script,bars).plots[0].v;
   assert.equal(actual.at(-1),want,'Astraea must match documented/known expected value');
   // PineTS 0.14.0 counts overlapping candidates for this input. TradingView
   // documents non-overlapping occurrence search. Do not copy the reference bug.
   if(name==='replace non-overlap'&&expected.slice(10).every(v=>v===0)){
    referenceOnlyDifference++; console.log('REFERENCE DIFFERENCE',name,'Astraea matches documented non-overlap'); continue;
   }
   assert.equal(expected.at(-1),want,'reference must match documented/known expected value');
   // Warm-up representations can differ; these fixtures compare completed
   // values after a declared common warm-up, not realtime/tick behaviour.
   assert.deepEqual(actual.slice(10),expected.slice(10));
   agreement++; console.log('MATCH',name);
  }catch(e){failed++;console.error('DIFFERENCE',name,e.message);}
 }
 console.log(JSON.stringify({fixtures:fixtures.length,agreement,referenceOnlyDifference,failed,comparisonsPerMatch:bars.length-10}));
 if(failed)process.exitCode=1;
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
