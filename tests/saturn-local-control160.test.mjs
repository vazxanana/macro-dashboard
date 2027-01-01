import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

function fixture(){
  const state={act:0,n:2,k:'xau',tf:'1h',vol:true,sess:false,brk:false};
  const calls=[];
  const hands={state:()=>({...state}),close(){}};
  const doc={querySelector(selector){
    if(selector==='#cp-pop')return {hidden:false,classList:{contains:x=>x==='typem'}};
    if(selector==='#cp-b-type')return {click(){}};
    const key=/data-sw="(\w+)"/.exec(selector)?.[1];
    return key?{click(){calls.push(key);state[key]=!state[key];}}:null;
  }};
  const env={previewScope:{},page:{hands},doc};
  return {state,calls,env,ask:q=>C.turn(q,env).run()};
}
const save='Hey Saturn, please pin my chart display settings.';
const restore='restore my pinned display settings';
async function changed(){
  const f=fixture();
  await f.ask(save);
  Object.assign(f.state,{vol:false,sess:true,brk:true});
  return f;
}
test('edit a display preview with spoken subsets, explanations and a read-only hypothetical',async()=>{
  const f=await changed();
  assert.match((await f.ask('preview restoring my pinned display settings except volume')).text,/Hide session shading.*Hide daily dividers.*Leaving volume/);
  assert.match((await f.ask('why restore volume?')).text,/off, pinned on.*Left unchanged/);
  await f.ask('actually, only volume and sessions');
  assert.match((await f.ask('leave volume alone?')).text,/No selection changed/);
  assert.match((await f.ask('what would you change?')).text,/Show volume.*Hide session shading.*Leaving daily dividers/);
  await f.ask('skip sessions');
  await f.ask('include daily dividers');
  assert.deepEqual(f.calls,[]);
  await f.ask('apply that display restore');
  assert.deepEqual(f.calls,['vol','brk']);
  assert.equal(f.state.sess,true);
  assert.equal((await f.ask('apply display restore')).ok,false);
});
test('reverse only the changes made by the last restore and reject manual overrides',async()=>{
  const f=await changed();
  await f.ask('restore just volume and sessions from my display pin');
  assert.deepEqual(f.calls,['vol','sess']);
  f.state.brk=false;
  await f.ask('preview undoing the display restore');
  await f.ask('undo that display restore?');
  assert.deepEqual(f.calls,['vol','sess']);
  await f.ask('undo display restore');
  assert.deepEqual(f.calls,['vol','sess','vol','sess']);
  assert.equal(f.state.brk,false);
  await f.ask('redo display restore');
  f.state.vol=false;
  assert.match((await f.ask('undo display restore')).text,/changed since/);
  assert.deepEqual(f.calls,['vol','sess','vol','sess','vol','sess']);
});
test('unrelated controls, changed display, cancellation and reset cannot authorize an old selection',async()=>{
  const f=await changed();
  const open='preview restoring my pinned display settings';
  await f.ask(open);
  f.state.sess=false;
  assert.equal((await f.ask('apply display restore')).ok,false);
  await f.ask(open);
  await f.ask('cancel display restore');
  assert.equal((await f.ask('confirm display restore')).ok,false);
  await f.ask(open);
  C.turn('tell me a story',f.env);
  assert.equal((await f.ask('apply display restore')).ok,false);
  await f.ask(open);
  C.drop(f.env.previewScope);
  assert.equal((await f.ask('approve display restore')).ok,false);
  assert.deepEqual(f.calls,[]);
});
test('question syntax leaves the pin in place and an unavailable switch cannot widen a restore',async()=>{
  const f=await changed();
  await f.ask(save.replace('.','?'));
  await f.ask('forget my pinned display settings?');
  assert.match((await f.ask('read back my pinned display settings')).text,/volume on/);
  assert.equal((await f.ask(restore+' except watermark')).ok,false);
  f.state.sess=undefined;
  assert.equal((await f.ask(restore)).ok,false);
  await f.ask('preview restoring only volume from my pinned display settings');
  await f.ask('apply display restore');
  assert.deepEqual(f.calls,['vol']);
});
test('a change during menu opening is not claimed or added to undo',async()=>{
  const f=await changed();
  const lookup=f.env.doc.querySelector;
  f.env.doc.querySelector=q=>q==='#cp-b-type'?{click(){f.state.vol=true;}}:lookup(q);
  assert.equal((await f.ask(restore)).ok,false);
  assert.equal((await f.ask('undo display restore')).ok,false);
  assert.deepEqual(f.calls,[]);
});
