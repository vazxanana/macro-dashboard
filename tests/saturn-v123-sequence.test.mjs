import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/companion-neural.js',import.meta.url),'utf8');
const worker=readFileSync(new URL('../assets/companion-neural-worker.js',import.meta.url),'utf8');
const replyClips=JSON.parse(worker.split('const replyClips=')[1].split(';')[0]);
const first='I marked the chart.',detail='Demand starts at 125.25.';
const prices=JSON.parse(worker.split('const priceClips=')[1].split(';')[0]);
async function fixture(t,decode,priceClips){
 const window={crypto:{subtle:{}}},nodes=[],calls=[],events=[];
 let w,decodes=0;
 class Worker{
  constructor(){w=this;}
  terminate(){}
  postMessage(m){
   if(m.type==='init')this.onmessage({data:{type:'ready',replyClips,priceClips}});
   if(m.type==='say'){events.push('inference');calls.push(m);}
  }
 }
 class AudioContext{
  state='running';currentTime=0;
  async close(){}
  decodeAudioData(bytes){
   decodes++;if(decode)return decode(bytes);
   const pcm=new Float32Array(24000);pcm[4800]=.2;
   return Promise.resolve({sampleRate:24000,duration:1,numberOfChannels:1,bytes,getChannelData:()=>pcm});
  }
  createBuffer(){return {duration:1,copyToChannel(){}};}
  createBufferSource(){return {start(at,offset){nodes.push({at,offset,node:this,bytes:this.buffer.bytes});},stop(){},connect(){},disconnect(){}};}
 }
 runInNewContext(source.replace('await fetchPack(task.signal,progress)','({buffers:{}})'),
  {window,Worker,AudioContext,atob,AbortController,setTimeout,clearTimeout});
 const v=window.AureumNeural.create();await v.install(()=>{});t.after(()=>v.dispose());
 return {v,nodes,calls,events,decodes:()=>decodes,
  speak:(text,style='bm_george',speed=1)=>v.say(text,style,speed,()=>events.push('end'),()=>assert.fail(),()=>events.push('start')),
  deliver(id){for(const type of ['pcm','done'])w.onmessage({data:{id,type,samples:new Float32Array(2400)}});}};
}

const phrases=['Drawing expired.','Nothing applied.','Please repeat the number.'];
for(const style of ['bm_george','am_michael','af_heart']){
 test('whole status reply plays in original order without inference '+style,async t=>{
  const f=await fixture(t,null,prices),line=phrases.join(' ');
  assert.equal(f.v.canStart(line,style,1),true);
  assert.equal(f.v.pendingTail(line,style,1),false);
  await f.speak(line,style);
  assert.deepEqual(f.nodes.map(n=>Buffer.from(n.bytes).toString('base64')),phrases.map(p=>replyClips[style][p]));
  assert.equal(f.calls.length,0);assert.deepEqual(f.events,['start']);
  for(const n of f.nodes)n.node.onended();
  assert.deepEqual(f.events,['start','end']);
 });
}
test('a chart range followed by a review instruction preserves all digits and order',async t=>{
 const f=await fixture(t,null,prices);
 await f.speak('Demand 90.50 to 91. Review the zone plan before approving it.');
 const bank=prices.bm_george;
 assert.deepEqual(f.nodes.map(n=>Buffer.from(n.bytes).toString('base64')),[12,9,0,10,5,0,13,9,1].map(i=>bank[i]).concat(replyClips.bm_george['Review the zone plan before approving it.']));
 assert.equal(f.calls.length,0);
});
test('unrecorded tail and unsupported price remain intact for inference',async t=>{
 for(const line of ['Demand 1 to 3. Delete a drawing.','Demand -1 to 3. Nothing applied.']){
  const f=await fixture(t,null,prices);await f.speak(line);
  assert.equal(f.nodes.length,0);assert.equal([...f.calls[0].parts].join(' '),line);
 }
});
test('failed decoding never schedules the partial range',async t=>{
 const f=await fixture(t,async()=>{throw Error('decode')},prices);
 const line='Supply 10 to 11. Nothing applied.';await f.speak(line);
 assert.equal(f.nodes.length,0);assert.equal([...f.calls[0].parts].join(' '),line);
});
test('interrupting during decode discards all pending recordings',async t=>{
 const f=await fixture(t,null,prices);const turn=f.speak(phrases.join(' '));f.v.stop();await turn;
 assert.equal(f.nodes.length,0);assert.equal(f.calls.length,0);
});
