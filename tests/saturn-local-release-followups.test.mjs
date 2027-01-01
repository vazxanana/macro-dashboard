import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const P=createRequire(import.meta.url)('../assets/saturn-proactive.js');
function fixture(){
 const start=new Date(2026,11,28,9).getTime();
 let now=start,reads=0;
 const entries=[],alerts=[],disk=new Map([['ms-acct',JSON.stringify({u:'a'})]]);
 const add=(key,mins,more={})=>entries.push({key,at:new Date(start+mins*60000).toISOString(),...more});
 const c=P.create({u:'a',store:()=>({getItem:k=>disk.get(k),setItem:(k,v)=>disk.set(k,v)}),
  desk:{key:x=>x,name:x=>x==='eurusd'?'EUR/USD':x},now:()=>now,
  world:{events:async()=>{reads++;return entries;},alerts:()=>alerts,lines:()=>[],journal:()=>[]}});
 return {c,add,alerts,entries,reads:()=>reads,advance:n=>{now+=n*60000;}};
}
test('the chart wins a calendar tie, and the exchange-rate match is explained',async()=>{
 const {c,add,alerts}=fixture();
 alerts.push({u:'a',k:'usdjpy',p:130,d:'a',id:'j'});
 add('JPY|BoJ',90);add('EUR|ECB statement',90);
 const r=await c.suggest({market:'eurusd'});
 assert.match(r,/ECB statement/);
 assert.doesNotMatch(r,/BoJ/);
 assert.match(c.heard('why is it relevant?').text,/EUR is one side of EUR\/USD/);
});
test('simultaneous and subsequent matches stay distinct and use the original snapshot',async()=>{
 const {c,add,entries,reads,advance}=fixture();
 add('EUR|A',60);add('USD|CPI',60);add('USD|CPI',60);add('JPY|Other',60);
 add('USD|Payrolls',90);add('USD|Too late',241);
 await c.suggest({market:'eurusd'});
 entries[1].key='USD|Replacement';
 const together=c.heard('what else is due then?').text;
 assert.equal(together.match(/CPI/g)?.length,1);
 assert.doesNotMatch(together,/Other|Replacement|Payrolls/);
 assert.match(c.heard('what is after that?').text,/Payrolls/);
 advance(5);
 assert.match(c.heard('how long until it?').text,/UTC.*55 minutes/);
 assert.equal(reads(),1);
});
test('postponements and invalid entries are skipped, and a chart switch consumes no allowance',async()=>{
 const {c,add}=fixture();
 add('EUR|Postponed',40,{status:'postponed'});add('EUR|Cancelled',45,{cancelled:true});
 add('EUR|   ',46);add('EUR|Latest',65);
 assert.equal(await c.suggest({market:'eurusd',sameChart:()=>false}),'');
 assert.match(await c.suggest({market:'eurusd'}),/Latest/);
});
test('the half-hour handoff is rechecked immediately before delivery',async()=>{
 const {c,add,advance}=fixture();
 add('USD|Jobs',31);
 assert.equal(await c.suggest({market:'eurusd',free:()=>{advance(2);return true;}}),'');
 assert.equal(c.heard('when is it?'),null);
});
test('a removed source invalidates news follow-ups',async()=>{
 const {c,add,alerts}=fixture();
 alerts.push({u:'a',k:'eurusd',p:1.1,d:'b',id:'x'});
 add('EUR|ECB',90);
 assert.match(await c.suggest({}),/price alert/);
 alerts.length=0;
 assert.equal(c.heard('what else is due then?'),null);
});
