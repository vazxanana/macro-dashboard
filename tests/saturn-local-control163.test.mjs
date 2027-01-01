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
const preview='preview restoring my pinned display settings';
const refresh='refresh display restore';
async function conflict(){
 const p=fixture();
 await p.ask(save);
 p.state.vol=false;
 await p.ask(preview);
 p.state.sess=true;p.state.brk=true;
 return p;
}
test('recover selection after a manual edit without widening it to excluded switches',async()=>{
 const p=fixture();
 await p.ask(save);
 p.state.vol=false;
 await p.ask(preview+' except daily dividers');
 p.state.sess=true;p.state.brk=true;
 assert.match((await p.ask('apply display restore')).text,/refresh display restore/);
 assert.match((await p.ask('what changed since the display restore preview?')).text,/session shading off → on.*Needs a choice/s);
 assert.equal((await p.ask('apply display restore')).ok,false);
 await p.ask(refresh);
 assert.equal((await p.ask('use pinned daily dividers')).ok,false);
 await p.ask('keep current sessions');
 await p.ask('apply display restore');
 assert.deepEqual(p.calls,['vol']);
 assert.equal(p.state.sess,true);assert.equal(p.state.brk,true);
});
test('mixed choices remain preview-only, undo and redo one group before explicit apply',async()=>{
 const p=await conflict();
 await p.ask(refresh);
 await p.ask('use pinned all conflicts?');
 assert.equal((await p.ask('apply display restore')).ok,false);
 await p.ask('keep current session shading');
 await p.ask('use pinned daily dividers');
 await p.ask('undo display choice');
 assert.equal((await p.ask('apply display restore')).ok,false);
 await p.ask('redo display choice');
 assert.deepEqual(p.calls,[]);
 await p.ask('apply display restore');
 assert.deepEqual(p.calls,['vol','brk']);
 await p.ask('undo display restore');
 assert.deepEqual(p.calls,['vol','brk','vol','brk']);
});
test('refresh after a second change protects a live decision and drops matching switches',async()=>{
 const p=await conflict();
 await p.ask(refresh);
 await p.ask('keep current sessions');
 p.state.vol=true;
 assert.match((await p.ask('use pinned daily dividers')).text,/changed again/);
 assert.match((await p.ask(refresh)).text,/volume off → on.*now matches.*Keep current.*session shading/s);
 await p.ask('use pinned all conflicts');
 await p.ask('apply display restore');
 assert.deepEqual(p.calls,['brk']);
});
test('after interrupted controls recheck remaining differences without repeating completed clicks',async()=>{
 const p=fixture();await p.ask(save);
 Object.assign(p.state,{vol:false,sess:true,brk:true});
 const lookup=p.env.doc.querySelector;
 p.env.doc.querySelector=q=>q.includes('data-sw="sess"')?null:lookup(q);
 assert.match((await p.ask(restore)).text,/refresh display restore/);
 assert.deepEqual(p.calls,['vol']);
 assert.equal((await p.ask('apply display restore')).ok,false);
 p.env.doc.querySelector=lookup;
 assert.match((await p.ask(refresh)).text,/now matches.*Needs a choice.*session shading.*daily dividers/s);
 await p.ask('use pinned all conflicts');
 await p.ask('apply display restore');
 assert.deepEqual(p.calls,['vol','sess','brk']);
 await p.ask('undo display restore');
 assert.deepEqual(p.calls,['vol','sess','brk','sess','brk']);
});
test('replay drift, missing data, delayed choices and changed panels block reconciliation',async()=>{
 const p=await conflict();
 p.state.replay=true;
 assert.equal((await p.ask(refresh)).ok,false);
 p.state.replay=false;p.state.vol=undefined;
 assert.equal((await p.ask(refresh)).ok,false);
 p.state.vol=false;
 await p.ask(refresh);
 const old=C.turn('use pinned all conflicts',p.env);
 await p.ask('keep current sessions');
 assert.equal((await old.run()).ok,false);
 p.state.act=1;
 assert.equal((await p.ask(refresh)).ok,false);
 assert.deepEqual(p.calls,[]);
});
