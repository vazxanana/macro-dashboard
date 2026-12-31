import {test} from 'node:test';
import assert from 'node:assert/strict';
import {talk35} from './helpers/talk.mjs';

async function session(t,seed=true){
 let now=100000,freeze=0,preview=null;
 const chart={ready:true,market:'xau',frame:'1h',layout:1,activeChart:1,indicators:[]};
 const late=[],heard=[];
 const p=await talk35(false,{chartState:()=>chart,speechChart:()=>chart,zonePreview:()=>preview,setup(w){
  w.Date=class extends Date{static now(){return now;}};
 },player:{quiet(){},aloud(text,done){heard.push(text);if(heard.length===freeze)late.push(done);else done(true);return true;}}});
 t.after(()=>p.live.dispose());
 async function say(q,re,stop=0){
  freeze=stop;heard.length=0;
  const before=late.length;
  await p.voice(q);
  const text=heard.join(' ');
  assert.deepEqual(p.asked,[],q);
  if(re)assert.match(text,re,q+' => '+text);
  if(stop)assert.equal(late.length,before+1);
  return text;
 }
 if(seed)await say('Set up gold one hour with EMA twenty',/draft started/i);
 return {p,chart,say,late,expire:()=>now+=30000,change:()=>preview={},async preview(...values){
  await p.voice('preview it');
  const steps=[...(seed?['add ema 20']:[]),...values.map(n=>'mark level '+n)];
  assert.deepEqual(p.asked,['preview chart setup: show gold 1h then '+steps.join(' then ')]);
 }};
}
for(const [raw,prices] of [
 ['two thousand and thirty four point five and two thousand and forty',[2034.5,2040]],
 ['one hundred and five and two hundred and ten',[105,210]],
 ['one thousand two hundred and thirty four next level one thousand and fifty',[1234,1050]],
 ['2,034.05, 2,020.75 and 2040',[2034.05,2020.75,2040]],
 ['two thousand and level thirty',[2000,30]],
 ['digits 20 34 point zero five and digits 20 50',[2034.05,2050]],
 ['2034, sorry I meant 2035 and 2050',[2035,2050]]
]){
 test('read the entire list for '+raw,async t=>{
  const s=await session(t);
  const prompt=await s.say('mark levels '+raw,/confirm level list/i);
  prices.forEach((v,i)=>assert.ok(prompt.includes('Level '+(i+1)+', '+v),prompt));
  await s.say('yes',/confirm level list/i);
  await s.say('confirm level list?',/confirm level list/i);
  await s.say('confirm level list',/queued/i);
  await s.preview(...prices);
 });
}
test('a fresh explicit list starts only after confirmation',async t=>{
 const s=await session(t,false);
 await s.say('Set up gold one hour with two levels at 2035 and 2020',/2035.*2020.*confirm level list/i);
 await s.say('confirm level list',/draft started/i);
 await s.preview(2035,2020);
});
test('revise one interrupted number without accepting an old callback',async t=>{
 const s=await session(t);
 await s.say('Add three levels 2030, 2040 and 2050',/2030/,2);
 await s.say('No, the second one should be two thousand and forty five',/2030.*2045/,3);
 s.late[0](true);
 await s.say('confirm level list',/2030.*2045.*2050.*confirm level list/i);
 s.late[1](true);
 await s.say('confirm level list',/queued 3/i);
 await s.preview(2030,2045,2050);
});
test('all levels occupy a single undo entry',async t=>{
 const s=await session(t);
 await s.say('Mark levels 2030 and 2040',/2030.*2040/);
 await s.say('change the last price to 2045.5',/2030.*2045.5/);
 await s.say('confirm level list',/queued/i);
 await s.say('undo voice edit',/previous draft restored/i);
 await s.preview();
});
for(const q of ['mark levels one hundred and five','mark three levels 2000 and 2020','mark levels 2000 and 2000.00','mark levels 2020 and 2,030','mark levels 2010 and [inaudible] and 2030','mark levels 2010 and 2030 then preview it','mark levels 2010 and 2030 and delete everything','mark levels 1, 2, 3, 4, 5, 6 and 7','mark levels 2000 and 2020 and']){
 test('never partially accept '+q,async t=>{
  const s=await session(t);
  await s.say(q,/no levels added/i);
  await s.say('confirm level list',/no level list/i);
  await s.preview();
 });
}
for(const cause of ['expiry','panel','preview','cancel','mixed','duplicate']){
 test('withdraw pending list after '+cause,async t=>{
  const s=await session(t);
  await s.say('mark levels 2030 and 2040',/2030.*2040/);
  if(cause==='expiry')s.expire();else if(cause==='panel')s.chart.activeChart++;else if(cause==='preview')s.change();
  await s.say(({cancel:'cancel level list',mixed:'confirm level list and apply it',duplicate:'change the first level to 2040'})[cause]||'confirm level list',/no levels added/i);
  await s.say('confirm level list',/no level list/i);
  s.chart.activeChart=1;await s.preview();
 });
}
test('a numbered price and a fractional correction retain the other entries',async t=>{
 const s=await session(t);
 await s.say('mark levels 2010 and 2020 and 2030',/2010.*2020.*2030/);
 await s.say('change level two to 2025',/2010.*2025.*2030/);
 await s.say('change the decimal on the second level to zero five',/2010.*2025\.05.*2030/);
 await s.say('confirm level list',/queued 3/i);
 await s.preview(2010,2025.05,2030);
});
for(const q of ['mark levels 2030 point five five and 2040','change level two to five','change level for to 2045','change the first level to 2030 and approve it']){
 test('an unresolved replacement blocks the entire pending batch for '+q,async t=>{
  const s=await session(t);
  await s.say('mark levels 2030 and 2040',/2030.*2040/);
  await s.say(q,/no levels added/i);
  await s.say('confirm level list',/no level list/i);
  await s.preview();
 });
}
test('a current-chart request remains local until confirmation and preview',async t=>{
 const s=await session(t,false);
 await s.say('mark levels two thousand and thirty next level two thousand and forty',/2030.*2040/);
 await s.say('what did you hear',/2030.*2040/);
 await s.say('confirm level list',/draft started/i);
 await s.preview(2030,2040);
});
test('a mixed-format scale conjunction needs explicit boundaries',async t=>{
 const s=await session(t);
 await s.say('mark levels one hundred and 5 and 200',/no levels added/i);
 await s.say('mark levels one hundred next level 5 next level 200',/Level 1, 100.*Level 2, 5.*Level 3, 200/i);
 await s.say('confirm level list',/queued/i);
 await s.preview(100,5,200);
});
