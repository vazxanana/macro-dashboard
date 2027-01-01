import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8');
const settle=()=>new Promise(resolve=>setImmediate(resolve));
class Element{
 constructor(){this.dataset={};this.value='';this.children=[];}
 append(){} prepend(){} replaceChildren(){} setAttribute(){} addEventListener(){}
 querySelector(){return null;}
}
function mount(resume=null){
 const calls=[],loads=[],storage=[];
 const env={window:{},document:{createElement:()=>new Element()},sessionStorage:{
  getItem:()=>resume,setItem:(_,v)=>storage.push(v),removeItem:()=>storage.push(null)
 }};
 vm.runInNewContext(source,env);
 const vault=env.window.AureumCompanionLibrary.mount({
  panel:new Element(),name:'Saturn',account:'test',onLoad:m=>loads.push(m),
  api:(body,signal)=>new Promise(resolve=>calls.push({body,signal,resolve}))
 });
 return {vault,calls,loads,storage};
}
const saved={chat:{id:'new',revision:1,messages:[{role:'user',text:'first'}]}};
test('pre-cancelled begin never calls storage',async()=>{
 const {vault,calls}=mount();
 await assert.rejects(vault.begin('first',AbortSignal.abort()),{name:'AbortError'});
 assert.equal(calls.length,0);
});
test('cancelled list cannot restore a late conversation or start a write',async()=>{
 const {vault,calls,loads,storage}=mount('old'),c=new AbortController();
 const start=vault.begin('first',c.signal);
 assert.equal(calls[0].signal,c.signal);
 c.abort();
 await assert.rejects(start,{name:'AbortError'});
 calls[0].resolve({resumed:{id:'old'}});
 await settle();
 assert.equal(calls.length,1);assert.deepEqual(loads,[]);assert.deepEqual(storage,[]);
});
test('cancelled resume read never activates',async()=>{
 const {vault,calls,loads,storage}=mount('old'),c=new AbortController();
 const start=vault.begin('first',c.signal);
 calls[0].resolve({chats:[{id:'old',title:'Old'}]});await settle();
 assert.equal(calls[1].body.action,'companionChatRead');assert.equal(calls[1].signal,c.signal);
 c.abort();calls[1].resolve({chat:{id:'old'}});
 await assert.rejects(start,{name:'AbortError'});
 assert.deepEqual(loads,[]);assert.deepEqual(storage,[]);assert.equal(calls.length,2);
});
test('the next message can start immediately after cancelling an owned list',async()=>{
 const {vault,calls}=mount(),c=new AbortController();
 const start=vault.begin('cancelled',c.signal);c.abort();
 const fresh=vault.begin('first',new AbortController().signal);
 await assert.rejects(start,{name:'AbortError'});await settle();
 assert.equal(calls[1].body.action,'companionList');
 calls[1].resolve({});await settle();
 assert.equal(calls[2].body.initialMessage,'first');calls[2].resolve(saved);
 assert.equal(await fresh,true);
 calls[0].resolve({});await settle();assert.equal(calls.length,3);
});
test('a slow shared list continues independently without sending a cancelled message',async()=>{
 const {vault,calls}=mount(),c=new AbortController();
 const list=vault.ensure(),start=vault.begin('first',c.signal);
 c.abort();await assert.rejects(start,{name:'AbortError'});
 calls[0].resolve({});await list;await settle();
 assert.equal(calls.length,1);assert.equal(calls[0].signal,undefined);
});
test('late new-chat response stays inactive and a fresh begin still succeeds',async()=>{
 const {vault,calls,loads,storage}=mount(),c=new AbortController();
 const start=vault.begin('first',c.signal);
 calls[0].resolve({});await settle();
 assert.equal(calls[1].body.action,'companionChatNew');assert.equal(calls[1].signal,c.signal);
 c.abort();await assert.rejects(start,{name:'AbortError'});
 calls[1].resolve(saved);await settle();
 assert.deepEqual(storage,[null]);assert.equal(loads.length,1);
 const fresh=vault.begin('first');await settle();
 assert.equal(calls[2].body.initialMessage,'first');calls[2].resolve(saved);
 assert.equal(await fresh,true);assert.deepEqual(storage,[null,'new']);
 assert.equal(await vault.begin('second'),false);assert.equal(calls.length,3);
});
