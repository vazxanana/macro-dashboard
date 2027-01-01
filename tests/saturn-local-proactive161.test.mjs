import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

function rig(){
 const disk=new Map([['ms-acct','{"u":"alice"}']]);
 const p={t:new Date(2026,4,4,10).getTime(),reads:0,same:true,market:'xau',fail:false};
 const c=P.create({u:'alice',now:()=>p.t,desk:{key:x=>x,name:x=>x==='xau'?'Gold':'Silver'},
  store:()=>({getItem:k=>disk.get(k)??null,setItem:(k,v)=>{if(p.fail)throw Error();disk.set(k,v);}}),
  world:{alerts:()=>[],accountAlerts:()=>({u:'alice',alerts:[]}),events:()=>[],lines:()=>[],journal:()=>{
   p.reads++;
   return Array.from({length:5},(_,i)=>({u:'alice',symbol:p.market,id:'private-'+i,lesson:'private notes',
    closedAt:new Date(p.t-60000*(i+1)).toISOString(),plan:(p.changed?i>=2:i<3)?'no':'yes',mood:i<4?'rushed':'calm'}));
  }}});
 return Object.assign(p,{disk,send:()=>c.suggest({market:p.market,sameChart:()=>p.same}),ask:q=>c.heard(q)?.text,
  state:()=>JSON.parse(disk.get('aureum.saturn.proactive.v1:alice'))});
}

test('choose another exercise without a second journal read or another proactive delivery',async()=>{
 const p=rig();
 assert.match(await p.send(),/plan not followed.*Another pattern/s);
 const before=[...p.disk];
 assert.match(p.ask('what else should I review?'),/share trades.*1\..*plan not followed.*Current.*2\..*rushed/s);
 assert.match(p.ask('why this pattern first?'),/plan checks first/);
 assert.match(p.ask('review the other pattern?'),/rushed.*selection is unchanged/);
 assert.match(p.ask('review the next pattern'),/rushed.*Compare.*just before/);
 assert.match(p.ask('go back to the original pattern'),/plan not followed.*Compare.*hardest/);
 assert.equal(await p.send(),'');
 assert.equal(p.reads,1);
 assert.deepEqual([...p.disk],before);
});

test('recent changes demote an older pattern and mood-only pauses keep other markets and plan reviews available',async()=>{
 const p=rig();p.changed=true;
 assert.match(await p.send(),/rushed/);
 assert.match(p.ask('pause only this pattern for two weeks?'),/Preview only/);
 assert.equal(p.state().patternPauses,undefined);
 assert.match(p.ask('pause only this pattern for two weeks'),/rushed.*Gold/);
 assert.equal(p.state().off.journal,undefined);
 assert.doesNotMatch(JSON.stringify(p.state()),/private/);
 p.market='xag';p.t+=86400000;
 assert.match(await p.send(),/rushed/);
 p.market='xau';p.t+=7*86400000;
 assert.match(await p.send(),/plan not followed/);
 assert.doesNotMatch(p.ask('show journal patterns'),/rushed/);
 p.t+=7*86400000;
 assert.match(await p.send(),/rushed/);
 assert.match(p.ask('list pattern snoozes'),/No current/);
});

test('individual pause edits require current numbered evidence and questions never write',async()=>{
 const p=rig();await p.send();p.ask('pause this pattern for 30 days');
 p.market='xag';p.t+=86400000;await p.send();p.ask('pause this pattern for a week');
 assert.match(p.ask('cancel pattern snooze one'),/confirm the current numbers/);
 assert.match(p.ask('show pattern snoozes'),/1\. Silver.*2\. Gold/s);
 assert.match(p.ask('cancel pattern snooze one?'),/Preview only/);
 assert.equal(p.state().patternPauses.length,2);
 const s=p.state();s.patternPauses[0].until+=10;
 p.disk.set('aureum.saturn.proactive.v1:alice',JSON.stringify(s));
 assert.match(p.ask('cancel pattern snooze one'),/confirm the current numbers/);
 p.ask('show pattern snoozes');
 assert.match(p.ask('cancel pattern snooze one'),/End the pause for Silver/);
 assert.deepEqual(p.state().patternPauses.map(r=>r.market),['xau']);
 p.ask('clear pattern snoozes');
 assert.equal(p.state().patternPauses,undefined);
});

test('failed writes, stale contexts and a changed account cannot broaden a dismissal',async()=>{
 const p=rig();await p.send();p.fail=true;
 assert.match(p.ask('snooze this pattern for seven days'),/couldn’t save/);
 p.fail=false;p.same=false;
 assert.match(p.ask('snooze this pattern for seven days'),/recent journal pattern/);
 assert.equal(p.state().patternPauses,undefined);
 p.disk.set('ms-acct','{"u":"bob"}');
 assert.match(p.ask('show pattern snoozes'),/Sign back in/);
 const q=rig();await q.send();q.t+=600000;
 assert.match(q.ask('snooze this pattern for a week'),/recent journal pattern/);
 assert.equal(q.state().patternPauses,undefined);
});
