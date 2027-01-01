import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const helpers=source.slice(source.indexOf(' function spokenCourtesy('),source.indexOf(' async function getPlan('));
const route=source.slice(source.indexOf('  if(!voiceCheck&&!trendToken&&!again&&!focus'),source.indexOf('  let reference;',source.indexOf('  if(!voiceCheck&&!trendToken&&!again&&!focus')));
function fixture(){
 const timers=new Map(),calls=[];
 const ctx={window:{AureumPetDesk:{mood:(...args)=>{calls.push(['context',...args]);return 'public market context';}}},
  planning:null,stop:{hidden:true},AbortController,disposed:false,identityReady:true,
  setTimeout:(cb,ms)=>{timers.set(ms,cb);return ms;},clearTimeout:id=>timers.delete(id),
  vault:{begin:async q=>{calls.push(['chat',q]);return true;}},
  live:{on:()=>true},moods:null,status:{},input:{},voiceCheck:null,trendToken:null,again:null,focus:null,answer:null,idea:null,denied:false,
  clearRecovery(){},heard(){calls.push(['heard']);},message:(...args)=>calls.push(args)};
 const api=runInNewContext(helpers+'\n({prepareTalk,spokenCourtesy,route(q){'+route+'return "pass";}})',ctx);
 return {ctx,api,calls,timers};
}
test('preparation reaches the mounted desk with no prompt and settles its timer',async()=>{
 const {api,calls,timers,ctx}=fixture();
 const out=await api.prepareTalk('private question');
 assert.equal(out.now,'public market context');
 assert.deepEqual(calls,[['chat','private question'],['context']]);
 assert.equal(timers.size,0);assert.ok(ctx.stop.hidden);
});
test('small talk preparation has neither a market read nor a timer',async()=>{
 const {api,calls,timers}=fixture();
 const pending=api.prepareTalk('hi',false);
 assert.equal(timers.size,0);
 assert.equal((await pending).now,'');
 assert.deepEqual(calls,[['chat','hi']]);
});
test('optional context never inserts objects or error messages into a chat request',async()=>{
 for(const mood of [()=>({secret:'x'}),()=>{throw Error('private');},undefined]){
  const {api,ctx}=fixture();ctx.window.AureumPetDesk.mood=mood;
  assert.equal((await api.prepareTalk('question')).now,'');
 }
});
test('a stop before the first microtask prevents the optional lookup',async()=>{
 const {api,ctx,calls}=fixture();
 const pending=api.prepareTalk('question');
 ctx.planning.abort();
 assert.equal(await pending,null);
 assert.deepEqual(calls,[['chat','question']]);
});
test('complete live greetings and acknowledgements take the local answer path',()=>{
 for(const q of ['Hi, Saturn!','Hey Saturn, are you there?','Can you hear me now?','Good morning','Thanks a lot','Good night']){
  const {api,calls}=fixture();api.route(q);
  assert.equal(calls.length,2,q);
  assert.equal(calls[1][0],'assistant');assert.equal(calls[1][2],false);
 }
});
test('extra instructions and active clarifications pass to the normal router',()=>{
 const {api,calls,ctx}=fixture();
 for(const q of ['hi, show me gold','good morning, can you mark supply?','thanks and retry','hey\nstop','goodbye and close the page'])
  assert.equal(api.route(q),'pass');
 for(const field of ['voiceCheck','trendToken','again','focus','answer']){
  ctx[field]={};assert.equal(api.route('thanks'),'pass');ctx[field]=null;
 }
 ctx.live.on=()=>false;assert.equal(api.route('thanks'),'pass');
 assert.deepEqual(calls,[]);
});
