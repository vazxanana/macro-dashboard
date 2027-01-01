import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import talk from '../assets/saturn-talk.js';
const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const clock=runInNewContext('('+source.slice(source.indexOf('function chatDeliveryClock('),source.indexOf('async function start()'))+')');
function rig(){
 let time=0;
 const c=clock(()=>time),advance=n=>time+=n;
 const reply=n=>{c.begin();c.delivered('user',true);advance(n);c.delivered('assistant',true);};
 return {c,advance,reply};
}
test('first eligible answer ends timing and excludes later messages and speech',()=>{
 const {c,advance}=rig();
 c.begin();advance(10);c.stage('Local routing');advance(15);
 c.delivered('user',true);c.stage('Task execution');advance(25);
 c.delivered('assistant',true);advance(100);c.delivered('assistant',true);
 assert.match(c.answer('how long did your last reply take?'),/50 ms.*handling 10 ms.*routing 15 ms.*execution 25 ms.*audio startup/s);
 assert.match(c.answer('compare reply timings'),/one reply/);
});
test('skip silent, abandoned, unpaired and interrupted requests',()=>{
 const {c,advance}=rig();
 c.begin();c.delivered('assistant',true);
 c.begin();c.delivered('user',true);c.delivered('assistant',false);
 c.begin();c.delivered('user',false);c.delivered('assistant',true);
 const old=c.begin();c.end(old);c.delivered('user',true);c.delivered('assistant',true);
 assert.match(c.answer('show chat time'),/No recent/);
 c.begin();c.delivered('user',true);c.end(old);advance(19);c.delivered('assistant',true);
 assert.match(c.answer('show response timings'),/19 ms/);
});
test('rolling comparisons, bounded samples, clock changes, clear preview and reset',()=>{
 const {c,advance,reply}=rig();
 reply(999);for(let i=1;i<=10;i++)reply(i);
 assert.match(c.answer('show recent reply times'),/10 recent replies.*Median 5.5 ms.*average 6 ms.*1–10 ms/);
 assert.match(c.answer('compare reply delays'),/1 ms slower/);
 assert.match(c.answer('clear chat timings?'),/Nothing changed/);
 assert.equal(c.answer('clear chat timings and draw'),null);
 assert.match(c.answer('clear chat timings'),/Cleared/);
 assert.match(c.answer('show reply time'),/No recent/);
 reply(2);advance(600000);assert.match(c.answer('show chat timing'),/No recent/);
 reply(4);advance(-1);assert.match(c.answer('show reply time'),/No recent/);
 reply(2);c.reset();assert.match(c.answer('show chat time'),/No recent/);
});
test('opening social replies use the chat channel and defer for active work',()=>{
 const block=source.slice(source.indexOf('  // An uninterrupted opening exchange'),source.indexOf("  message.delivery?.stage('Local routing')"));
 const ctx={opening:true,voiceCheck:null,trendToken:null,choosingChart:false,chartReply:null,mine:false,
  carriedRequest:null,session:null,coach:null,lastTask:'',history:[],talked:[],input:{},status:{},moods:null,clearRecovery(){},
  talk:talk.create({name:'Saturn'}),q:'hello Saturn',rows:[]};
 ctx.message=(...a)=>ctx.rows.push(a);
 const invoke=()=>{ctx.talk.hear();runInNewContext('(function(){'+block+'})()',ctx);};
 invoke();assert.equal(ctx.rows.length,2);assert.equal(ctx.rows[1][2],false);
 for(const patch of [{opening:false},{voiceCheck:{}},{session:{waiting:()=>true}},{coach:{asking:()=>true}},{history:[{}]},
  {chartReply:'screen'},{carriedRequest:{}},{lastTask:'reading'},{q:'hello Saturn and change chart'}]){
  const key=Object.keys(patch)[0],old=ctx[key];Object.assign(ctx,patch);invoke();ctx[key]=old;
 }
 assert.equal(ctx.rows.length,2);
});

function paired(){
 let ms=0,clears=0;
 const c=clock(()=>ms,()=>clears++);
 const deliver=duration=>{
  c.begin();c.delivered('user',true);ms+=duration;
  return c.delivered('assistant',true);
 };
 const speak=(delivery,wait,startup,engine='device',extra=0)=>{
  const hooks=deliver(delivery);
  ms+=wait+startup+extra;
  hooks.onStart({engine,wait,total:wait+startup});
  return hooks;
 };
 return {c,deliver,speak,advance:n=>ms+=n,clears:()=>clears};
}
test('timestamp pairing includes dispatch time, excludes unpaired new replies and ignores duplicate callbacks',()=>{
 const p=paired(),ask=q=>p.c.answer(q);
 const a=p.speak(60,10,20,'neural',5);
 a.onStart({engine:'device',wait:0,total:0});
 assert.match(ask('show spoken reply timing'),/neural • 95 ms.*Chat delivery 60 ms.*Playback wait 15 ms.*Voice startup 20 ms/);
 p.deliver(900);
 assert.match(ask('show spoken reply timing'),/newer chat replies lack.*95 ms/);
 assert.match(ask('how many replies were timed'),/1 of 2/);
 assert.match(ask('show chat timing'),/900 ms/);
 assert.match(ask('compare spoken replies'),/need two/);
});
test('timings compare per-stage differences, voice changes and totals independently',()=>{
 const p=paired(),ask=q=>p.c.answer(q);
 p.speak(100,10,20);p.speak(40,15,65,'neural');
 assert.match(ask('compare reply stages'),/130 ms.*120 ms.*10 ms faster.*Chat delivery 60 ms faster.*Playback wait 5 ms slower.*Voice startup 45 ms slower.*device to neural/);
 assert.match(ask('show recent spoken replies'),/Median 125 ms.*average 125 ms.*120–130 ms/);
 assert.match(ask('show slowest spoken reply'),/device • 130 ms/);
 assert.match(ask('show fastest spoken reply'),/neural • 120 ms/);
 assert.match(ask('what slowed the spoken reply down'),/Longest stage • Voice startup/);
 p.speak(10,10,10);assert.match(ask('what slowed the spoken reply down'),/No single stage/);
 p.speak(20,100,10);assert.match(ask('show slowest spoken reply'),/Tied across 2/);
});
test('clearing audio unlinks timing without deleting chat samples and rejects late starts',()=>{
 const p=paired();
 const a=p.speak(15,2,3),b=p.deliver(10);a.onClear();
 p.advance(5);b.onStart({engine:'neural',wait:2,total:5});
 assert.match(p.c.answer('show spoken reply timing'),/No recent/);
 assert.match(p.c.answer('show reply timing'),/10 ms/);
 p.speak(5,1,2);
 assert.match(p.c.answer('clear spoken reply timings?'),/Nothing changed/);
 assert.equal(p.clears(),0);
 assert.match(p.c.answer('clear spoken reply timings'),/Cleared/);
 assert.equal(p.clears(),1);
 assert.match(p.c.answer('show chat time'),/No recent/);
});
test('reject mismatched, invalid and late samples without accepting text in an engine field',()=>{
 const p=paired(),b=p.deliver(50);
 for(const sample of [{engine:'message',wait:0,total:0},{engine:'device',wait:-1,total:0},
    {engine:'neural',wait:10,total:5},{engine:'device',wait:20,total:300}])b.onStart(sample);
 assert.match(p.c.answer('show spoken reply timing'),/No recent/);
 p.advance(121000);b.onStart({engine:'device',wait:0,total:1});
 assert.match(p.c.answer('show spoken reply timing'),/No recent/);
});
test('ordinary chat passes timing hooks only on eligible replies and keeps restricted leads private',()=>{
 const p=paired(),calls=[];
 const ctx={disposed:false,identityReady:true,nearLatest:()=>true,scrollLatest(){},name:'Saturn',
  log:{children:[],append(){}},element:()=>({dataset:{},append(){}}),careMute:false,copy:{},latestReply:'',
  live:null,moods:{voice:{reply:(text,options)=>calls.push({text,options})}}};
 const fn=runInNewContext(source.slice(source.indexOf(' function message(role,'),source.indexOf(' history.forEach(x=>message('))+';message',ctx);
 fn.delivery=p.c;
 const ask=(status=null,lead=null,playback=null)=>{
  p.c.begin();fn('user','question',false);p.advance(15);
  fn('assistant','full answer',false,false,true,false,status,lead,playback);
 };
 ask();p.advance(30);calls[0].options.onStart({engine:'neural',wait:10,total:30});
 assert.match(p.c.answer('show spoken reply timing'),/45 ms/);
 ask({private:true},'short response');
 assert.equal(calls[1].text,'short response');
 assert.equal(calls[1].options.private,true);
 assert.equal(calls[1].options.onStart,undefined);
 ask(null,null,{replay:true,slow:true});
 assert.equal(calls[2].options.slow,true);
 assert.equal(calls[2].options.onStart,undefined);
 ask({private:true});assert.equal(calls.length,3);
 assert.match(p.c.answer('how many replies were timed'),/1 of 1/);
});
