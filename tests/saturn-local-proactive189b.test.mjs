import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

async function fixture(flags='1110011111',ties=[]){
 let now=new Date(2026,4,4,10).getTime(),reads=0,same=true;
 const disk=new Map([['ms-acct','{"u":"alice"}']]);
 const p=P.create({u:'alice',now:()=>now,desk:{key:k=>k,name:()=> 'Gold'},
  store:()=>({getItem:key=>disk.get(key)??null,setItem:(key,value)=>disk.set(key,value)}),
  world:{alerts:()=>[],lines:()=>[],events:()=>[],journal:()=>{
   reads++;
   return [...flags].map((x,i)=>({symbol:'xau',id:'private-key-'+i,lesson:'secret lesson',amount:956329,
    closedAt:new Date(now-60000*(i+1-(ties.includes(i)?1:0))).toISOString(),plan:x==='1'?'no':x==='0'?'yes':null}));
  }}});
 const send=()=>p.suggest({market:'xau',sameChart:()=>same});
 assert.match(await send(),/plan not followed/);
 return {ask:q=>p.heard(q)?.text||'',send,disk,reads:()=>reads,advance:ms=>now+=ms,switchChart:()=>same=false};
}
test('compare equal groups and reflect on contrasting original entries from one read',async()=>{
 const f=await fixture(),before=[...f.disk];
 assert.match(f.ask('compare my pattern progress'),/two groups of 5.*Earlier • 5 of 5.*Latest • 3 of 5.*2 fewer/);
 assert.match(f.ask('show progress evidence'),/Earlier.*Latest.*different/s);
 assert.match(f.ask('give me a progress question'),/Compare .*match.*different.*planned step/);
 assert.match(f.ask('use three instead'),/Earlier • 1 of 3.*Latest • 3 of 3.*2 more/);
 assert.match(f.ask('show the earlier group'),/Earlier/);
 assert.doesNotMatch(f.ask('show the latest group'),/Earlier|private-key|secret lesson|956329/);
 assert.match(f.ask('compare the latest two with the previous three'),/same size/);
 assert.match(f.ask('repeat the progress comparison'),/two groups of 3/);
 assert.deepEqual([...f.disk],before);
 assert.equal(await f.send(),'');
 assert.equal(f.reads(),1);
});
test('unknown marks stay uncertain and hypothetical extremes cannot replace evidence',async()=>{
 const f=await fixture('111??1111?');
 assert.match(f.ask('show pattern progress'),/Earlier • 4 of 5 matched \(1 unknown\).*Latest • 3 of 5 matched \(2 unknown\).*uncertain/);
 assert.match(f.ask('could missing marks change this?'),/-2 to 1/);
 assert.match(f.ask('show missing progress marks'),/Earlier.*unknown.*Latest.*unknown/s);
 assert.match(f.ask('what if missing marks matched only before?'),/Hypothetical only.*earlier 5, latest 3/);
 assert.match(f.ask('what if all missing marks matched only after?'),/earlier 4, latest 5/);
 assert.match(f.ask('repeat progress comparison'),/2 unknown/);
 assert.match(f.ask('close progress comparison?'),/Nothing changed/);
 assert.match(f.ask('close progress comparison'),/closed/);
 assert.equal(f.ask('show progress bounds'),'');
});
test('conservative direction survives incomplete earlier or recent windows',async()=>{
 const fewer=await fixture('1110?11111');
 assert.match(fewer.ask('show journal progress'),/Fewer matches even/);
 const more=await fixture('1111100?00');
 assert.match(more.ask('compare my journal progress'),/More matches even/);
 const same=await fixture('1111111111');
 assert.match(same.ask('show journal progress'),/counts are equal/);
 assert.match(same.ask('compare the exceptions'),/need a known match/);
});
test('tied closes cannot be split at the midpoint or either outside boundary',async()=>{
 const f=await fixture('11111111111',[3,8,10]);
 assert.match(f.ask('show available progress windows'),/sizes • 2\./);
 assert.match(f.ask('use groups of three'),/same close time/);
 assert.match(f.ask('use groups of four'),/same close time/);
 assert.match(f.ask('use groups of five'),/same close time/);
 assert.match(f.ask('show pattern progress'),/groups of 2/);
 const short=await fixture('111');
 assert.match(short.ask('compare journal progress'),/No two groups/);
});
test('reject edited snapshots and expire comparison context on chart or time changes',async()=>{
 const f=await fixture();
 f.ask('show pattern progress');
 f.ask('show the marks');
 f.ask('exclude entry 1');
 assert.match(f.ask('show progress evidence'),/Restore the original marks/);
 f.ask('restore original marks');
 assert.match(f.ask('show progress evidence'),/Earlier/);
 f.switchChart();
 assert.equal(f.ask('show progress evidence'),'');
 const g=await fixture();
 g.ask('show pattern progress');
 g.advance(600000);
 assert.equal(g.ask('show progress evidence'),'');
});
