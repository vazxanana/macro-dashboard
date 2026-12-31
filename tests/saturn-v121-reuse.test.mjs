import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../assets/companion-neural.js',import.meta.url),'utf8');
async function neuralFixture(suspended=false,clips={}){
 const calls=[],nodes=[];
 let worker,now=1000,ends=0;
 class Worker{
  constructor(){worker=this;}
  terminate(){}
  postMessage(job){
   if(job.type==='init')this.onmessage({data:{type:'ready',greetings:clips.bank}});
   if(job.type==='say')calls.push(job);
  }
  deliver({id,parts}){
   for(const part of parts)this.onmessage({data:{id,type:'pcm',samples:[part]}});
   this.onmessage({data:{id,type:'done'}});
  }
 }
 class AudioContext{
  decodeAudioData=clips.decode;
  state=suspended?'suspended':'running';currentTime=0;
  async resume(){this.state='running';}
  createBuffer(){return {duration:1,copyToChannel([part]){this.part=part;}};}
  createBufferSource(){return {connect(){},disconnect(){},stop(){this.stopped=true;},start(at){this.at=at;nodes.push(this);}};}
  async close(){}
 }
 const window={crypto:{subtle:{}}};
 const parsed=[];runInNewContext(source.replace('function phrases(text){','function phrases(text){parsed.push(text);').replace('await fetchPack(task.signal,progress)','({buffers:{}})'),
  {parsed,window,Worker,AudioContext,AbortController,atob,Date:{now:()=>now},setTimeout(){},clearTimeout(){}});
 const voice=window.AureumNeural.create();
 await voice.install(()=>{});
 return {parsed,voice,calls,nodes,worker:()=>worker,ends:()=>ends,advance:ms=>now+=ms,
  say:(text,speed=1,started)=>voice.say(text,'bm_george',speed,()=>ends++,()=>assert.fail(),started),
  deliver:job=>worker.deliver(job||calls.at(-1)),finish(){for(const node of nodes.splice(0))node.onended?.();}};
}

const opening='The first closed candle is marked.';
const answer=opening+' The high was 110.';
const changed=opening+' The high is now 112.';
test('repeated readiness probes never reparse an indexed reply or trigger inference',async t=>{
 const h=await neuralFixture();t.after(()=>h.voice.dispose());
 await h.say(answer);h.deliver();h.finish();h.parsed.length=0;
 for(let i=0;i<50;i++)assert.equal(h.voice.canStart(changed,'bm_george',1),true);
 assert.equal(h.parsed.filter(x=>x===answer).length,1);
 assert.equal(h.calls.length,1);
 await h.say(changed);assert.equal(h.nodes[0].buffer.part,opening);
 assert.deepEqual([...h.calls[1].parts],['The high is now 112.']);
});
test('a warm index expires with its audio and cannot cross a voice or pace change',async t=>{
 const h=await neuralFixture();t.after(()=>h.voice.dispose());
 await h.say(answer);h.deliver();h.finish();
 const ready=(v='bm_george',s=1)=>h.voice.canStart(changed,v,s);
 assert.equal(ready(),true);assert.equal(ready('am_michael'),false);assert.equal(ready('bm_george',1.2),false);
 h.advance(60000);assert.equal(ready(),false);
 await h.say(changed);assert.equal(h.calls.at(-1).parts[0],opening);
});
test('clearing conversation audio evicts the index and requires fresh speech',async t=>{
 const h=await neuralFixture();t.after(()=>h.voice.dispose());
 await h.say(answer);h.deliver();h.finish();
 assert.equal(h.voice.canStart(changed,'bm_george',1),true);h.voice.forget();
 assert.equal(h.voice.canStart(changed,'bm_george',1),false);
 await h.say(changed);assert.equal(h.nodes.length,0);assert.equal(h.calls.at(-1).parts[0],opening);
});
