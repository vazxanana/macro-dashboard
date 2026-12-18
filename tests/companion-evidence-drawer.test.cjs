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
  focus(){this.focused=true;}
  get innerHTML(){throw Error('Use plain text');}
  set innerHTML(_){throw Error('Use plain text');}
 }
 const panel=new Element('main'),calls=[],writes=[];panel.dataset={};
 const context={setTimeout,clearTimeout,window:{},document:{createElement:tag=>new Element(tag)},sessionStorage:{getItem:()=>null,setItem:(...x)=>writes.push(x)},prompt:()=>{throw Error('No blocking search prompt');}};
 vm.runInNewContext(fs.readFileSync(require.resolve('../assets/companion-library.js'),'utf8'),context);
 const vault=context.window.AureumCompanionLibrary.mount({panel,account:'owner',api:async payload=>{
  calls.push(payload);
  if(payload.action==='companionList')return {chats:[],files:[{id:'one',name:'journal.pdf',indexed:true,size:40},{id:'two',name:'different.pdf',indexed:false,size:30}]};
  if(payload.action==='companionEvidence')return {references:[{file:'journal.pdf',offset:8,excerpt:'<img onerror=alert(1)> Break-even at 1R'},{file:'ignore',offset:-1,excerpt:'invalid'}]};
  throw Error('Unexpected request');
 }});
 const shell=panel.children[0],bar=shell.children[0],drawer=shell.children[1],search=drawer.children[2],evidence=drawer.children[3];
 await vault.reviewRequest();
 assert.match(shell.children[2].textContent,/Choose which private document/);
 assert.deepEqual(calls.map(x=>x.action),['companionList']);
 search.children[0].value='one';search.children[1].value=' break-even settings ';
 search.events.submit({preventDefault(){}});await settle();
 assert.deepEqual(calls.map(x=>x.action),['companionList','companionEvidence']);
 assert.equal(calls[1].prompt,'break-even settings');
 assert.equal(calls[1].fileId,'one');
 assert.deepEqual(writes,[]);
 assert.equal(evidence.hidden,false);
 assert.equal(evidence.children.length,1);
 assert.deepEqual(evidence.children[0].children.map(x=>x.textContent),['journal.pdf','Indexed excerpt from character 9','<img onerror=alert(1)> Break-even at 1R']);
 bar.children.find(x=>x.textContent==='Chats').click();await settle();
 assert.equal(evidence.hidden,true);
 assert.equal(evidence.children.length,0);
});

test('private document shortcuts are exact and do not intercept a generic ask or Pine review',()=>{
 const c={window:{}};vm.runInNewContext(fs.readFileSync(require.resolve('../assets/companion-library.js'),'utf8'),c);
 const cmd=c.window.AureumCompanionLibrary.documentCommand;
 for(const q of ['check the document','Review my uploaded PDF.','please read this file'])assert.equal(cmd(q),true,q);
 for(const q of ['Check Pine','run a backtest','read this file and email it','check the price','this PDF'])assert.equal(cmd(q),false,q);
});
