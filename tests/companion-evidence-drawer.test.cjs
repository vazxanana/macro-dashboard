'use strict';
const fs=require('node:fs'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');

test('Library lookup keeps cited, bounded excerpts in the drawer and out of chat',async()=>{
 const settle=()=>new Promise(resolve=>setImmediate(resolve));
 class Element {
  constructor(tag){this.tagName=tag;this.children=[];this.value='';this.events={};this.textContent='';}
  append(...xs){this.children.push(...xs);}
  prepend(x){this.children.unshift(x);}
  replaceChildren(...xs){this.children=xs;}
  setAttribute(n,v){this[n]=v;}
  addEventListener(n,f){this.events[n]=f;}
  querySelector(){return null;}
  click(){this.events.click?.();}
  get innerHTML(){throw Error('Use plain text');}
  set innerHTML(_){throw Error('Use plain text');}
 }
 const panel=new Element('main'),calls=[],writes=[];
 const context={window:{},document:{createElement:tag=>new Element(tag)},sessionStorage:{getItem:()=>null,setItem:(...x)=>writes.push(x)},prompt:()=> ' break-even settings '};
 vm.runInNewContext(fs.readFileSync(require.resolve('../assets/companion-library.js'),'utf8'),context);
 context.window.AureumCompanionLibrary.mount({panel,account:'owner',api:async payload=>{
  calls.push(payload);
  if(payload.action==='companionList')return {chats:[],files:[]};
  if(payload.action==='companionEvidence')return {references:[{file:'journal.pdf',offset:8,excerpt:'<img onerror=alert(1)> Break-even at 1R'},{file:'ignore',offset:-1,excerpt:'invalid'}]};
  throw Error('Unexpected request');
 }});
 const shell=panel.children[0],bar=shell.children[0],drawer=shell.children[1],tools=drawer.children[1],evidence=drawer.children[2];
 bar.children.find(x=>x.textContent==='Library').click();await settle();
 tools.children.find(x=>x.textContent==='Search indexed text').click();await settle();
 assert.deepEqual(calls.map(x=>x.action),['companionList','companionEvidence']);
 assert.equal(calls[1].prompt,'break-even settings');
 assert.deepEqual(writes,[]);
 assert.equal(evidence.hidden,false);
 assert.equal(evidence.children.length,1);
 assert.deepEqual(evidence.children[0].children.map(x=>x.textContent),['journal.pdf','Indexed text near character 9','<img onerror=alert(1)> Break-even at 1R']);
 bar.children.find(x=>x.textContent==='Chats').click();await settle();
 assert.equal(evidence.hidden,true);
 assert.equal(evidence.children.length,0);
});
