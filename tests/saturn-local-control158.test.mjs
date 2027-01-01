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

test('pin, edit through controls, compare, preview and restore only differences',async()=>{
  const f=fixture();
  assert.match((await f.ask(save)).text,/volume on/);
  await f.ask('hide volume');
  f.state.sess=true;
  assert.match((await f.ask('which display switches changed?')).text,/volume on → off.*session shading off → on/);
  assert.match((await f.ask('show my pinned display settings')).text,/volume on/);
  assert.match((await f.ask('preview restoring my pinned display settings')).text,/Show volume.*Hide session shading/);
  assert.match((await f.ask(restore+'?')).text,/Preview only/);
  assert.deepEqual(f.calls,['vol']);
  assert.ok((await f.ask(restore)).ok);
  assert.match((await f.ask(restore)).text,/still matches/);
  assert.deepEqual(f.calls,['vol','vol','sess']);
});

test('restore refuses to guess on a different chart or when any pinned flag is missing',async()=>{
  const f=fixture();
  await f.ask(save);
  f.state.vol=false;
  for(const [key,value] of Object.entries({act:1,n:1,k:'nas',tf:'5m',sess:undefined})){
    const original=f.state[key];f.state[key]=value;
    assert.equal((await f.ask(restore)).ok,false);
    f.state[key]=original;
  }
  assert.deepEqual(f.calls,[]);
});

test('pins are private to one conversation, replaceable, forgettable and cleared on reset',async()=>{
  const f=fixture();
  await f.ask(save);
  assert.equal((await C.turn(restore,{...f.env,previewScope:{}}).run()).ok,false);
  f.state.vol=false;
  await f.ask(save);
  assert.match((await f.ask('read back the saved display switches')).text,/volume off/);
  await f.ask('forget my saved display settings');
  assert.equal((await f.ask(restore)).ok,false);
  await f.ask(save);
  C.drop(f.env.previewScope);
  assert.equal((await f.ask(restore)).ok,false);
});

test('queued and cancelled requests cannot overwrite a newer pin or restore the chart',async()=>{
  const f=fixture();
  await f.ask(save);
  f.state.vol=false;
  const queued=C.turn(restore,f.env);
  await f.ask('show my pinned display switches');
  assert.equal((await queued.run()).ok,false);
  f.env.cancelled=()=>true;
  assert.equal((await f.ask(save)).ok,false);
  assert.equal((await f.ask(restore)).ok,false);
  assert.deepEqual(f.calls,[]);
  f.env.cancelled=()=>false;
  const mixed=C.turn('restore my pinned display settings then trade',f.env);
  if(mixed)assert.equal((await mixed.run()).ok,false);
  assert.deepEqual(f.calls,[]);
});
