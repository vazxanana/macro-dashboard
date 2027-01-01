import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import api from '../assets/pet-tasks.js';
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const code=src.slice(src.indexOf(' function chartRoutineStore('),src.indexOf(' // Only explicit defaults'));
function setup(){
 const data=new Map(),cx={series:{},replay:()=>false},state={market:'nq',frame:'15m',activeChart:1,layout:1};
 let clock=1000;
 const calls=[],answers=[];
 const row=()=>({isConnected:true,querySelector:()=>null,append(){}});
 const log={lastElementChild:row()};
 const world={Date:{now:()=>clock},who:{u:'test'},document:{hidden:false,querySelector:()=>null},
  localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},
  window:{AureumPetTasks:api},chartPage:true,identityReady:true,disposed:false,localOnly:{checked:false},panel:{hidden:false},
  petWorld:{chartState:()=>state,drawingChart:()=>cx},log,clearRecovery(){},input:{value:''},status:{},scrollLatest(){},
  message(role,text){log.lastElementChild=row();if(role==='assistant')answers.push(text);},
  element:()=>({append(){},dataset:{}}),chartMarkupTurn(q,intent){calls.push(intent);return true;}};
 const {capture,turn}=vm.runInNewContext(code+'\n;({capture:captureChartRoutine,turn:chartRoutineTurn})',world);
 return {state,cx,log,answers,calls,data,ask:q=>turn(q,api),tick:t=>clock+=t,
  capture:(q,current=()=>true)=>capture(log.lastElementChild,q,api.chartRoutineIntent(q),current)};
}
test('capture stores the last verified chart setup without executing its steps again',()=>{
 const p=setup();
 p.capture('add SMA 50 then draw a blue box');
 p.ask('save that as London');
 assert.match(p.answers.at(-1),/Saved London/);
 assert.equal(p.calls.length,0);
 p.ask('show chart routine London');
 p.ask('run it');
 assert.equal(p.calls.length,1);
 assert.equal(p.calls[0].steps.length,2);
 p.ask('run it');
 assert.equal(p.calls.length,1);
});
test('changed panel, undo, expiry, or a newer message invalidate shortcuts',()=>{
 for(const change of ['undo','panel','expiry','message','series']){
  const p=setup();let current=true;
  p.capture('draw a box',()=>current);
  if(change==='undo')current=false;
  if(change==='panel')p.state.activeChart++;
  if(change==='expiry')p.tick(120000);
  if(change==='message')p.log.lastElementChild={};
  if(change==='series')p.cx.series={};
  p.ask('remember that as Test');
  assert.equal(p.data.size,0,change);
 }
});
test('review and run cannot be redirected to an updated routine',()=>{
 const p=setup();
 p.ask('save chart routine X: draw a box');
 p.ask('show chart routine X');
 const [key]=p.data.keys(),command='add SMA 20';
 p.data.set(key,JSON.stringify([{name:'X',command,plan:JSON.stringify(api.chartRoutineIntent(command))}]));
 p.ask('run it');
 assert.equal(p.calls.length,0);
 assert.match(p.answers.at(-1),/changed/);
});
