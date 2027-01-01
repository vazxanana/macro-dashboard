import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

function fixture(extra={}){
  const state={act:0,n:1,bars:200,k:'xau',tf:'1h',type:'candles',from:59.5,to:99.5,lastTime:2000,replay:null,...extra};
  const calls=[];
  const hands={
    state:()=>({...state}),
    zoom(f){
      const w=state.to-state.from,target=Math.max(8,Math.min(5000,w*f));
      if(Math.abs(w-target)<1)return false;
      calls.push('zoom');state.from=state.to-target;return true;
    },
    scroll(d){
      if(Math.abs(d)<.5)return 0;
      calls.push('scroll');state.from+=d;state.to+=d;return d;
    }
  };
  const env={previewScope:{},page:{hands},doc:{querySelector:()=>null}};
  return {state,calls,hands,env,ask:q=>C.turn(q,env).run()};
}
test('page by visible centres with deliberate overlap and restore the former bars',async()=>{
  const f=fixture();
  assert.match((await f.ask('next chart window with ten bars overlap')).text,/91 through 130.*undo window change/);
  assert.deepEqual(f.calls,['scroll']);
  assert.match((await f.ask('undo window change?')).text,/Preview only.*61 through 100/);
  assert.deepEqual(f.calls,['scroll']);
  assert.match((await f.ask('undo window change')).text,/61 through 100/);
  assert.match((await f.ask('previous chart window')).text,/21 through 60/);
  assert.match((await f.ask('previous chart window')).text,/before the oldest/);
  assert.match((await f.ask('next chart window with 40 bars overlap')).text,/smaller than/);
});
test('chain relative edits inside a preview and require an explicit apply',async()=>{
  const f=fixture();
  assert.match((await f.ask('shift this window ten bars earlier?')).text,/51 through 90.*30 bars in common/);
  assert.match((await f.ask('extend the window on both sides by five candles')).text,/46 through 95/);
  assert.match((await f.ask('trim window from the right by 10 bars')).text,/46 through 85/);
  assert.match((await f.ask('resize the window to twenty bars keeping the end fixed')).text,/66 through 85/);
  assert.match((await f.ask('apply window preview?')).text,/Preview only/);
  assert.deepEqual(f.calls,[]);
  assert.match((await f.ask('apply window preview')).text,/66 through 85/);
  assert.match((await f.ask('restore previous chart window')).text,/61 through 100/);
});
test('center even sizes deliberately and resize around a fixed anchor',async()=>{
  const f=fixture();
  assert.match((await f.ask('preview centre the chart window on loaded bar 125')).text,/106 through 145.*left of the two middle/);
  assert.match((await f.ask('resize window to 30 bars keeping the center')).text,/111 through 140/);
  assert.match((await f.ask('resize window to 18 bars keeping the start')).text,/111 through 128/);
  await f.ask('discard window preview');
  assert.equal((await f.ask('apply window preview')).ok,false);
  assert.deepEqual(f.calls,[]);
});
test('discard stale drafts, queued turns and prior history after a panel or viewport change',async()=>{
  for(const changed of [{act:1},{lastTime:2001},{from:60},{tf:'1d'},{replay:{at:70,playing:false}}]){
    const f=fixture();
    await f.ask('preview next chart window');
    const stale=C.turn('apply window preview',f.env);
    await f.ask('review window preview');
    assert.equal((await stale.run()).ok,false);
    Object.assign(f.state,changed);
    assert.match((await f.ask('apply window preview')).text,/changed or the review expired/);
    assert.deepEqual(f.calls,[]);
  }
  const f=fixture({replay:{at:50,playing:true}});
  assert.match((await f.ask('next chart window')).text,/Pause replay/);
  assert.equal(C.turn('next chart window then place a trade',f.env)?.actions?.length||0,0);
  assert.deepEqual(f.calls,[]);
});
