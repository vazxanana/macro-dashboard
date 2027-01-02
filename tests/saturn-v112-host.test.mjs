import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {historyPage} from './helpers/setupHistory55.mjs';
import {talk35} from './helpers/talk.mjs';
import tasks from '../assets/pet-tasks.js';

const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const routeStart=src.indexOf('  const routeStatus=single==='),routeEnd=src.indexOf('  const spokenLead=',routeStart);
assert.ok(routeStart>=0&&routeEnd>routeStart,'Missing routing decision');
const route=src.slice(routeStart,routeEnd);
const handoff=runInNewContext('(steps,done,reply=done.text,before="")=>{const single=!before&&steps.length===1?steps[0].do:null;'+route+'return routeStatus;}',{window:{AureumPetTasks:tasks}});
test('real page forwards a wick preview and signed slope to Talk',async t=>{
 const p=historyPage(),heard=[];
 const s=await talk35(false,{speechChart:()=>p.state,chartState:()=>p.state,frameSize:320,
  receipt:async q=>{
   const steps=tasks.setupReviewTurn(q,p.env)||tasks.planContext(q,p.env)||tasks.plan(q);
   const result=await tasks.run(steps,p.env);
   return handoff(steps,result)??{text:result.text};
  },player:{quiet(){},aloud(text,done){heard.push(text);done(true);return true;}}});
 t.after(()=>s.live.dispose());
 async function say(q){heard.length=0;await s.voice(q);return heard.join(' ');}
 assert.match(await say('draw a trend line from high at 2023-11-22 12:13:20 to low at 15:13:20 UTC'),/Preview only.*panel 1/);
 assert.match(await say('how steep is it?'),/Falling, about -3.3333/);
 assert.equal(p.layers.length,0);
});
test('mismatched, combined and unrelated results cannot arm conversational controls',()=>{
 const step={do:'chartDrawing',kind:'timedWickTurn'},result={ok:true,text:'Preview'};
 assert.equal(handoff([step],result,'changed'),null);
 assert.equal(handoff([step,step],result),null);
 assert.equal(handoff([step],result,result.text,'preface'),null);
 assert.equal(handoff([{...step,kind:'unknown'}],result),null);
});
