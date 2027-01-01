import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {create}=createRequire(import.meta.url)('../assets/saturn-proactive.js');
function fixture(){
 let time=new Date(2026,11,28,10).getTime();
 const data=new Map([['ms-acct',JSON.stringify({u:'alice'})]]);
 const store=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)});
 const entries=[1,2,3].map(id=>({id,symbol:'gold',closedAt:new Date(time-id*3600000).toISOString(),plan:'no'}));
 const world={alerts:()=>[],lines:()=>[],events:()=>[{at:new Date(time+7200000).toISOString(),key:'USD|CPI'}],journal:()=>entries};
 const make=()=>create({u:'alice',store,world,desk:{key:k=>k,name:k=>k},now:()=>time});
 return {make,world,entries,data,tomorrow(){time+=86400000;}};
}
const suggest=c=>c.suggest({market:'gold'});
test('prioritizing the journal persists and still allows only one daily remark',async()=>{
 const {make}=fixture();
 make().heard('prioritise journal remarks');
 const c=make();
 assert.match(await suggest(c),/plan not followed/);
 assert.match(c.heard('which trades did you count?').text,/Matching close times/);
 assert.match(c.heard('what should I review?').text,/original plan/);
 assert.equal(await suggest(make()),'');
});
test('a snooze survives reopening and preserves disabled topics',async()=>{
 const {make,tomorrow}=fixture();
 const c=make();
 c.heard('turn off release remarks');
 c.heard('pause proactive suggestions until tomorrow');
 assert.equal(await suggest(make()),'');
 tomorrow();
 assert.match(await suggest(make()),/plan not followed/);
});
test('duplicate and foreign entries cannot establish a pattern',async()=>{
 const {make,entries}=fixture();
 entries[1].id=entries[0].id;
 entries[2].u='bob';
 const c=make();
 c.heard('prioritize journal tips');
 assert.match(await suggest(c),/CPI/);
 assert.equal(c.heard('which entries?'),null);
});
test('a preference change during retrieval cancels the old remark',async()=>{
 const {make,world}=fixture();
 const c=make();
 c.heard('prioritize journal tips');
 let finish;
 world.journal=()=>new Promise(resolve=>{finish=resolve;});
 const pending=suggest(c);
 c.heard('mute journal tips');
 finish([{id:4,closedAt:new Date(2026,11,28,9).toISOString(),symbol:'gold',lesson:'Wait.'}]);
 assert.equal(await pending,'');
});
