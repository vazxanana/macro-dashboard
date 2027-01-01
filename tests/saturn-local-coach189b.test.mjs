import test from 'node:test';
import assert from 'node:assert/strict';
import Coach from '../assets/saturn-coach.js';

function journal(){
 let stamp=new Date(2026,11,29,12).getTime();
 const dates=(...days)=>days.map(x=>Date.UTC(2026,11,x)/86400000);
 const item=(id,text,days,kept,kind='mistake')=>({id,text,at:dates(1)[0],days:dates(...days),kept:dates(...kept),kind});
 const record={items:[
  {...item(1,'skip checks',[8,8,20,27,28,29],[9,21]),works:'read the checklist'},
  item(2,'rush decisions',[8,20,27,28,29],[9,27]),
  item(3,'miss notes',[8,27],[20,28]),
  item(4,'review the plan',[8,28],[20,27],'goal')]};
 const c=Coach.create({u:'review',now:()=>stamp,store:()=>({getItem:()=>JSON.stringify(record),setItem:()=>assert.fail('read only')})});
 function ask(q){
  assert.ok(c.ownsPractice(q),q);
  c.heard(q);
  const reply=c.practiceFollowup(q);
  assert.equal(reply?.private,true,q);
  return reply.text;
 }
 return {ask,record,c,advance:n=>stamp+=n};
}
function calendar(){
 const p=journal(),d=x=>Date.UTC(2026,11,x)/86400000;
 const logs=[[15,16,18,22,24,25],[15,16,17,22,23,25],[26],[15,16,23]];
 p.record.items.forEach((i,j)=>{
  i.days=logs[j].map(d);
  i.kept=Array.from({length:14},(_,k)=>15+k).filter(x=>!logs[j].includes(x)).map(d);
 });
 const third=p.record.items[2];
 third.kept=third.kept.filter(x=>x!==d(25)).concat(d(26));
 p.ask('review mistake clusters over the last 7 days');
 return p;
}
test('only compare complete dates and keep stable numbering through omitted matches',()=>{
 const {ask}=calendar();
 assert.match(ask('am I improving?'),/5 of 7.*from 2 to 1/);
 assert.match(ask('show improvements'),/Match 2.*16 Dec.*23 Dec/);
 assert.match(ask('show repeated clusters'),/Match 1.*15 Dec/);
 assert.match(ask('show excluded matches'),/Match 4.*Match 5/s);
 assert.match(ask('explain match 4'),/excluded.*miss notes.*missing/s);
 assert.match(ask('explain match 5'),/conflicting/);
 assert.match(ask('show matched dates'),/Match 7/);
 assert.match(ask('does one day change that?'),/Match 2/);
 assert.match(ask('how did my goals change?'),/review the plan.*2 → 1 across 5/);
});
test('recompute from the selected slips only and preserve the original day on return',()=>{
 const {ask}=calendar();
 ask('compare last 7 days with previous 7 days');
 assert.match(ask('use only the selected cluster'),/Selected cluster only.*7 of 7.*from 2 to 2/s);
 assert.match(ask('which mistakes changed?'),/skip checks.*3 → 3/);
 assert.match(ask('what should I practise next?'),/read the checklist/);
 assert.match(ask('use all tracked mistakes'),/5 of 7/);
 assert.match(ask('back to clusters'),/Cluster 1.*25 Dec/);
});
test('do not assume tracking predates the saved goal or mistake',()=>{
 const {ask,record}=journal();
 record.items[0].at=record.items[1].at=Date.UTC(2026,11,23)/86400000;
 ask('review mistake clusters');
 assert.match(ask('compare cluster rates'),/need two mistakes/);
 assert.match(ask('show comparison rules'),/2 excluded/);
});
test('changed reports invalidate even the inspection path',()=>{
 const {ask,record}=calendar();
 ask('am I improving?');
 record.items[1].days.pop();
 assert.match(ask('show match 1'),/expired or your reports changed/);
});
test('spoken comparisons resolve only inside the account’s active review',async t=>{
 const original=globalThis.AureumSaturnVoice;
 t.after(()=>{if(original===undefined)delete globalThis.AureumSaturnVoice;else globalThis.AureumSaturnVoice=original;});
 globalThis.AureumSaturnVoice=(await import('../assets/saturn-voice.js')).default;
 const phrase='compare my mistake clusters over the last seven days with the previous seven days';
 const {ask,c}=calendar();
 assert.match(ask(phrase),/5 of 7/);
 assert.match(ask('show me the excluded cluster matches'),/Match 4/);
 c.release();
 assert.equal(c.ownsPractice(phrase),false);
});
