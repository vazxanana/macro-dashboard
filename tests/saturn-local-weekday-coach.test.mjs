import test from 'node:test';
import assert from 'node:assert/strict';
import coach from '../assets/saturn-coach.js';

function fixture(changes={}){
 const day=Date.UTC(2026,11,30)/86400000;
 const item={id:1,kind:'mistake',text:'chasing gold',works:'check the written plan',at:day-40,
  days:[7,7,14,21,1,8,-7].map(x=>day-x),kept:[day-21,day-15]};
 let data={items:[item],...changes};
 const api=coach.create({u:'a',now:()=>new Date(2026,11,30,12).getTime(),store:()=>({
  getItem:()=>JSON.stringify(data),setItem:(_,v)=>{data=JSON.parse(v);}
 })});
 return {day,item,api,ask:q=>{api.heard(q);return api.turn(q)?.text;}};
}
test('weekday reminders exclude conflicting records and keep missing dates unknown',()=>{
 const {api,ask}=fixture();
 const note=api.suggest({market:'xau'});
 assert.match(note,/2 of 2 reported Wednesdays/);
 assert.match(note,/2 missing or conflicting/);
 assert.match(note,/check the written plan/);
 assert.equal(api.suggest({market:'xau'}),'');
 const details=ask('Which dates did you count?');
 assert.match(details,/slips — 23 Dec, 16 Dec/);
 assert.match(details,/Missing or conflicting since saving — 9 Dec, 2 Dec/);
 assert.doesNotMatch(details,/30 Dec|Jan/);
});
test('named weekday review can switch days and does not attribute a strategy to individual dates',()=>{
 const {ask,api}=fixture();
 assert.match(ask('Which mistakes recur on Wednesdays?'),/2 of 2/);
 const answer=ask('What about Tuesdays?');
 assert.match(answer,/2 of 3 reported Tuesdays/);
 assert.match(answer,/Avoided — 15 Dec/);
 assert.match(answer,/don’t know which days/);
 api.release();
 assert.equal(ask('show weekday evidence'),undefined);
});
test('conflicts, duplicates, kept days and records before saving cannot establish a pattern',()=>{
 const {ask,item,day}=fixture();
 item.at=day-10;
 assert.match(ask('Which mistakes repeat today?'),/No clear repeat/);
 item.at=day-40;
 item.kept=[day-21,day-28];
 item.days=[day-7,day-14];
 assert.match(ask('Which mistakes repeat today?'),/No clear repeat/);
});
test('weekday history respects quiet, focus, mute and session priority',()=>{
 for(const setting of [{paused:true},{quiet:true}]){
  assert.equal(fixture(setting).api.suggest({market:'xau'}),'');
 }
 const {api,item}=fixture();
 item.muted=true;
 assert.equal(api.suggest({market:'xau'}),'');
 item.muted=false;
 assert.equal(api.suggest({market:'nas100'}),'');
 const note=api.suggest({market:'xau',session:{closed:[{mine:true,net:-1,closedAt:new Date(2026,11,30,11,59).getTime()}]}});
 assert.match(note,/last trade closed at a loss/);
});
