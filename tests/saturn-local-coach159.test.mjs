import test from 'node:test';
import assert from 'node:assert/strict';
import coach from '../assets/saturn-coach.js';

function fixture(){
 const d=Date.UTC(2026,11,30)/86400000;
 let clock=new Date(2026,11,30,12).getTime(),writes=0;
 const item={kind:'mistake',text:'chasing gold',id:4,at:d-38,works:'read the checklist',
  days:[25,24,20,19,15,14,10,5,1,1,-4].map(t=>d-t),
  kept:[26,21,16,11,9,6,2].map(t=>d-t)};
 const data={items:[item]};
 const api=coach.create({u:'local',now:()=>clock,store:()=>({
  getItem:()=>JSON.stringify(data),setItem:(_,raw)=>{writes++;data.told=JSON.parse(raw).told;}
 })});
 const ask=q=>{
  assert.ok(api.ownsPractice(q),q);
  api.heard(q);
  const reply=api.practiceFollowup(q);
  assert.equal(reply?.private,true,q);
  return reply.text;
 };
 return {api,item,d,data,ask,writes:()=>writes,tick:ms=>clock+=ms};
}
const open='review my two-day pattern for mistake one';
test('compare the two previous days and inspect exact historical outcomes without a write',()=>{
 const f=fixture(),{ask}=f;
 assert.match(ask(open),/28 Dec avoided → 29 Dec slip.*5 matches • 3 slipped, 1 avoided, 1 missing, 0 conflicting/s);
 assert.match(ask('does the day before matter?'),/slip → slip • 3 matches/);
 assert.match(ask('first matching example'),/4 Dec avoided → 5 Dec slip → 6 Dec slip/);
 assert.match(ask('next repeat example'),/11 Dec slip/);
 assert.match(ask('next avoided example'),/21 Dec avoided/);
 assert.match(ask('next unknown example'),/26 Dec missing/);
 assert.match(ask('next repeat example'),/selection is unchanged/);
 assert.match(ask('previous repeat example'),/16 Dec slip/);
 assert.match(ask('how can I avoid a repeat?'),/21 Dec.*confirmation.*read the checklist.*whether you used/s);
 assert.equal(f.writes(),0);
});
test('exclude conflicting or unavailable prior days and separate missing from conflicting outcomes',()=>{
 const f=fixture();
 f.item.kept.push(f.d-14);
 assert.match(f.ask(open),/2 slipped, 1 avoided, 1 missing, 1 conflicting/);
 f.item.kept.push(f.d-1);
 assert.match(f.ask(open),/29 Dec conflicting.*clear report/);
 f.item.at=f.d-1;
 assert.match(f.ask(open),/28 Dec before saving/);
});
test('proactive cue respects existing reminder limits and needs independent examples',()=>{
 const f=fixture();
 assert.equal(f.api.suggest({market:'nas100'}),'');
 assert.match(f.api.suggest({market:'xau'}),/3 of 5 matching follow-up days.*checklist/);
 assert.equal(f.api.suggest({market:'xau'}),'');
 assert.match(f.ask('show two-day matches'),/26 Dec missing/);
 assert.equal(f.writes(),1);
 const g=fixture();
 g.item.days=[1,2,3,4,5].map(t=>g.d-t);g.item.kept=[];
 assert.doesNotMatch(g.api.suggest({market:'xau'}),/matching follow-up days/);
 for(const key of ['paused','quiet']){
  const h=fixture();h.data[key]=true;
  assert.equal(h.api.suggest({market:'xau'}),'');
 }
});
test('private follow-ups expire at original deadline and reject changed evidence',()=>{
 for(const change of [f=>f.tick(120000),f=>f.item.days.push(f.d),f=>f.item.works='different']){
  const f=fixture();f.ask(open);f.ask('show two-day evidence');change(f);
  assert.match(f.ask('last repeat example'),/expired or the reports changed/);
 }
 const f=fixture();f.ask(open);f.api.release();
 assert.equal(f.api.ownsPractice('show two-day evidence'),false);
});
