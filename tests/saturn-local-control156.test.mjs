import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

function fixture(extra={}){
  const state={act:0,n:1,bars:200,k:'xau',tf:'1h',type:'candles',from:10,to:110,lastTime:2000,replay:null,...extra};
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
  return {state,calls,hands,ask:q=>C.turn(q,env).run()};
}
test('fit a precise window without losing the chart edge or repeating an already correct fit',async()=>{
  const f=fixture();
  assert.match((await f.ask('fit the latest fifty candles')).text,/151 through 200.*forming/);
  assert.deepEqual(f.calls,['zoom','scroll']);
  assert.match((await f.ask('show me the last 50 bars on screen')).text,/Already in position/);
  assert.equal(f.calls.length,2);
  assert.match((await f.ask('fit the oldest 20 candles')).text,/1 through 20/);
  assert.match((await f.ask('show loaded bars 61 through 90')).text,/61 through 90/);
  assert.match((await f.ask('zoom to the last twenty bars ending five bars ago')).text,/176 through 195/);
  assert.equal(C.parse('show last 20 candles'),null);
});
test('reject incomplete ranges and moving replay, report generated display bars and handle sub-bar adjustments',async()=>{
  const f=fixture({type:'renko',from:9.5,to:110,replay:{at:100,playing:true}});
  assert.match((await f.ask('fit the last 100 bars')).text,/Pause replay/);
  f.state.replay.playing=false;
  assert.match((await f.ask('fit the last 200 bars ending one bar ago')).text,/needs 201/);
  assert.match((await f.ask('fit loaded bars 9 to 2')).text,/ascending order/);
  assert.deepEqual(f.calls,[]);
  assert.match((await f.ask('fit the last one hundred bars')).text,/generated display bars/);
  assert.deepEqual(f.calls,['zoom','zoom','scroll']);
});
test('a changed chart or loaded history stops the first adjustment before scroll or later commands',async()=>{
  for(const change of [{bars:210},{lastTime:2001},{act:1},{type:'line'}]){
    const f=fixture(),zoom=f.hands.zoom;
    f.hands.zoom=factor=>{zoom(factor);Object.assign(f.state,change);return true;};
    const r=await f.ask('fit last fifty candles then zoom in');
    assert.equal(r.ok,false);assert.match(r.text,/Skipped 1 remaining step/);
    assert.deepEqual(f.calls,['zoom']);
  }
});
test('preview corrections replace the complete window and keep hands idle',async()=>{
  const f=fixture();
  assert.match((await f.ask('preview controls: fit last 50 candles then zoom in')).text,/latest 50 loaded bars/);
  assert.match((await f.ask('change step one to fit loaded bars 10 through 40')).text,/loaded bars 10 through 40/);
  assert.match((await f.ask('preview controls: fit last 500 bars then zoom in')).text,/Blocked.*needs 500/);
  assert.deepEqual(f.calls,[]);
});
