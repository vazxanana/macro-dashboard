import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {talk35} from './helpers/talk.mjs';

const read=name=>readFileSync(new URL('../assets/companion-'+name+'.js',import.meta.url),'utf8');
const worker=read('neural-worker');
const bank=runInNewContext(worker.slice(worker.indexOf('const priceClips='))+'\n;({priceClips,replyClips,zoneClips,greetings})');
const source=read('neural').replace('await fetchPack(task.signal,progress)','({buffers:{}})');
async function fixture(t,id='am_michael',speed=1,clips=bank){
 const calls=[],lines=[],nodes=[],window={crypto:{subtle:{}}};
 class Worker{
  terminate(){}
  postMessage(m){
   if(m.type==='init')this.onmessage({data:{type:'ready',...clips}});
   if(m.type==='say')calls.push(m.parts);
  }
 }
 class AudioContext{
  state='running';currentTime=0;
  async close(){}
  async decodeAudioData(bytes){
   if(Buffer.from(bytes).subarray(0,4).toString()!=='OggS')throw Error('missing recording');
   return {duration:.4,numberOfChannels:1};
  }
  createBufferSource(){return {connect(){},disconnect(){},stop(){},start(at){nodes.push(this);}};}
 }
 runInNewContext(source,{Worker,AudioContext,window,AbortController,atob,setTimeout,clearTimeout});
 const v=window.AureumNeural.create();await v.install(()=>{});
 let p;
 const player={rate:()=>speed,quiet:()=>v.stop(),natural:{state:()=>({selected:id}),
  canStart:text=>v.canStart(text,id,speed),pendingTail:text=>v.pendingTail(text,id,speed)},
  aloud(text,done,start,next){
   if(!p){done(true);return true;}
   lines.push({text,next});
   v.say(text,id,speed,()=>done(true),()=>done(false),start,next);return true;
  }};
 p=await talk35(false,{player});
 t.after(()=>{p.live.dispose();v.dispose();});
 return {...p,player,lines,calls,nodes,async reply(text){p.live.reply(text);await p.flush();}};
}
const examples=[
 ['Hello.','Hey.'],
 ['I am listening.','I’m listening.'],
 ["I'm here.",'I’m here.'],
 ["What's on your mind?",'What’s on your mind?'],
 ["Go ahead, I'm all ears.",'Go ahead, I’m all ears.'],
 ['Which zone, supply or demand?','Did you mean supply or demand?'],
 ['For the first watch, supply or demand?','For the first watch, did you mean supply or demand?'],
 ['For the second watch, supply or demand?','For the second watch, did you mean supply or demand?'],
 ['Did you mean points or percent?','Points or percent?'],
 ['Please say the number again.','Please repeat the number.'],
 ['Nothing was applied.','Nothing applied.'],
 ['The drawing expired.','Drawing expired.'],
 ['The preview is outdated.','The preview is out of date.'],
 ['The anchors have changed.','The anchors changed.'],
 ['The chart or watches have changed.','The chart or watches changed.'],
 ['The existing watches are unchanged.','Existing watches are unchanged.'],
 ['There is no active zone watch.','No active zone watch.'],
 ['No new candles have closed yet.','No new candles have closed.'],
 ['Demand from 103.09 to 105.87.','Demand 103.09 to 105.87.'],
 ['Supply low is 2056.03.','Supply low 2056.03.'],
 ['Supply zone starts at 12.51.','Supply starts at 12.51.'],
 ['A close below 101.05 invalidates demand.','Demand breaks on a close below 101.05.'],
 ['A close above 129 invalidates supply.','Supply breaks on a close above 129.']
];
for(const [i,[original,expected]] of examples.entries())test(original,async t=>{
 const p=await fixture(t,['af_heart','bm_george','am_michael'][i%3]);
 assert.equal(p.player.natural.canStart(original),false);
 await p.reply(original);
 assert.equal(p.lines[0]?.text,expected);
 assert.deepEqual(p.calls,[]);
 assert.ok(p.nodes.length>0);
});
test('lookahead primes the equivalent complete watch prompt and retains the next instruction',async t=>{
 const p=await fixture(t);
 await p.reply('Hello. For the second watch, supply or demand? Keep 47 candles.');
 assert.equal(p.lines[0].next,examples[7][1]);
 assert.deepEqual(p.calls,[]);
 p.nodes[0].onended();await p.flush();
 assert.equal(p.lines[1].text,examples[7][1]);
 assert.equal(p.lines[1].next,'Keep 47 candles.');
});
test('qualifications, conflicts, extra prices and questions stay intact',async t=>{
 for(const text of ['Hello, Alex.','Nothing was applied?','A close above 101 invalidates demand.',
 'Supply from 23 to 26 on panel 2.','Demand low is 1234567890.','The drawing expired yesterday.',
 'No new candles have closed on the selected panels.','There is no active supply zone watch.']){
  const p=await fixture(t);await p.reply(text);assert.equal(p.lines[0].text,text);
 }
});
test('custom pace keeps authored line',async t=>{
 const p=await fixture(t,'af_heart',1.1);await p.reply('Hello.');
 assert.equal(p.lines[0].text,'Hello.');assert.equal(p.calls.length,1);
});
test('late completion after disposal cannot start queued words',async t=>{
 const p=await fixture(t);await p.reply('Hello. Nothing was applied.');
 const end=p.nodes[0].onended;p.live.dispose();end?.();await p.flush();assert.equal(p.lines.length,1);
});
test('unavailable clip lookup leaves the same normal-speed line on the synthesis path',async t=>{
 const p=await fixture(t);
 delete p.player.natural.canStart;
 await p.reply('Which zone, supply or demand?');
 assert.equal(p.lines[0].text,'Which zone, supply or demand?');
 assert.equal(p.calls.length,1);assert.equal(p.nodes.length,0);
});
test('a ready original takes precedence over a recording',async t=>{
 const p=await fixture(t);
 p.player.natural.canStart=()=>true;
 await p.reply('I am listening.');
 assert.equal(p.lines[0].text,'I am listening.');
});
test('missing price clips never borrow another speaker',async t=>{
 const p=await fixture(t,'bm_george',1,{...bank,priceClips:{af_heart:bank.priceClips.af_heart}});
 await p.reply('Demand from 12 to 15.');
 assert.equal(p.lines[0].text,'Demand from 12 to 15.');
 assert.equal(p.calls.length,1);
});
test('watch clarification echo does not trigger a new question',async t=>{
 const p=await fixture(t);
 await p.reply('Which zone, supply or demand?');
 p.nodes[0].onended();await p.flush();
 await p.voice('Did you mean supply or demand?');
 assert.deepEqual(p.asked,[]);
});
