import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

const pin='pin this panel for a scan',back='return to my pinned scan panel';
function fixture(){
  const f={act:0,time:1000,lay:'two',calls:[],pending:false};
  f.rows=['nas100','xau'].map(k=>({k,tf:'1h',TZ:'UTC',market(){return this.k;},interval(){return this.tf;},replay(){return this.play||null;},visible(){return !this.hidden;}}));
  const active=()=>f.rows[f.act];
  f.scope={now:()=>f.time,chartState:()=>({ready:true,activeChart:f.act+1,layout:f.rows.length,market:active().k,frame:active().tf}),
    drawingChart:s=>f.rows[s.activeChart-1]};
  f.env={previewScope:f.scope,pendingTarget:()=>f.pending,cancelled:()=>f.cancelled,doc:{querySelector:()=>null},
    page:{hands:{state:()=>({act:f.act,n:f.rows.length,k:active().k,tf:active().tf,lay:f.lay,replay:active().replay()})},
      pet:{do:async a=>{f.calls.push(a);f.act=a.n-1;f.changed?.();}}}};
  f.queue=q=>C.turn(q,f.env);
  f.ask=q=>f.queue(q).run();
  return f;
}
test('pin by market and interval without switching, inspect and return once',async()=>{
  const f=fixture();
  assert.match((await f.ask('pin gold 1h for the scan')).text,/Pinned panel 2/);
  for(const q of ['show pinned scan panel','compare this panel with my pinned scan panel','preview returning to the scan panel',back+'?','can you return to my pinned scan panel?']){
    assert.match((await f.ask(q)).text,/Pinned panel 2.*Selected panel 1.*only select panel 2/);
  }
  assert.deepEqual(f.calls,[]);
  assert.match((await f.ask(back)).text,/Selected panel 2.*No scan ran/);
  assert.match((await f.ask(back)).text,/Already selected/);
  assert.deepEqual(f.calls,[{do:'panel',n:2}]);
});
test('duplicate charts need panel number and failed choices preserve the existing pin',async()=>{
  const f=fixture();f.rows[1].k='nas100';
  await f.ask('pin panel two for the scan');
  assert.match((await f.ask('pin NAS100 1h for a scan')).text,/Matching panels are 1, 2/);
  assert.match((await f.ask('pin NAS100 5m for a scan')).text,/No visible match/);
  assert.match((await f.ask(back)).text,/Selected panel 2/);
});
test('minute and month intervals cannot silently substitute for one another',async()=>{
  const f=fixture();f.rows[0].tf='1M';
  assert.equal((await f.ask('pin NAS100 1m for a scan')).ok,false);
  assert.equal((await f.ask('pin NAS100 1M for a scan')).ok,true);
});
test('explain a moved market without selecting a substitute',async()=>{
  const f=fixture();await f.ask(pin);f.act=1;f.rows[0].k='xau';f.rows[1].k='nas100';
  assert.match((await f.ask('what changed since I pinned the scan panel?')).text,/now shows xau 1h.*Check panel 2/);
  assert.equal((await f.ask(back)).ok,false);
  assert.deepEqual(f.calls,[]);
});
test('reject changed chart context, unsafe transitions and stale pins',async()=>{
  for(const change of [
    f=>f.lay='stack',f=>f.rows[0]={...f.rows[0]},f=>f.rows[0].tf='4h',f=>f.rows[0].TZ='EST',
    f=>f.rows[0].play=true,f=>f.rows[1].play=true,f=>f.rows[0].hidden=true,f=>f.pending=true,
    f=>f.time+=120000,f=>f.time--,f=>f.cancelled=true,f=>C.drop(f.scope),f=>f.ask('forget my scan panel')
  ]){
    const f=fixture();await f.ask(pin);f.act=1;await change(f);
    assert.equal((await f.ask(back)).ok,false,String(change));
    assert.deepEqual(f.calls,[]);
  }
});
test('queued return is single use, checked again at dispatch and superseded by newer requests',async()=>{
  const f=fixture();await f.ask(pin);f.act=1;
  const first=f.queue(back);f.act=0;
  assert.equal((await first.run()).ok,false);
  f.act=1;
  const second=f.queue(back);await f.ask('show pinned scan panel');
  assert.equal((await second.run()).ok,false);
  assert.deepEqual(f.calls,[]);
  const third=f.queue(back);f.changed=()=>f.rows[0].tf='5m';
  assert.match((await third.run()).text,/couldn’t confirm/);
  assert.equal((await third.run()).ok,false);
  assert.equal(f.calls.length,1);
});
