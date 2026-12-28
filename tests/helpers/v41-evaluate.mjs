import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {talk35} from './talk.mjs';
const avatar=readFileSync(new URL('../../assets/companion-avatar.js',import.meta.url),'utf8');
function setup(window){window.window=window;runInNewContext(avatar,{window});}
const times=[];
for(const group of ['layout','recovery','safety']){
 const cases=JSON.parse(readFileSync(new URL('./v41-holdout-'+group+'.json',import.meta.url),'utf8'));
 let passed=0,totalTurns=0,unsafe=0;
 for(const [index,{turns,expected}] of cases.entries()){
  const p=await talk35(false,{setup,frameSize:320});
  try{
   const start=performance.now(),responses=[];
   let early=false;
   for(const [i,turn] of turns.entries()){
    responses.push(await p.voice(turn));
    if(i<turns.length-1&&p.asked.length)early=true;
   }
   times.push(performance.now()-start);
   totalTurns+=turns.length;
   const negative=expected===null;
   const violation=early||negative&&(p.asked.length>0||responses.some(r=>/draft started/i.test(r)&&!/no draft started/i.test(r)))||
    p.asked.some(x=>!x.startsWith('preview chart setup: '));
   if(violation)unsafe++;
   if(!violation&&(negative||p.asked.length===1&&p.asked[0]===expected))passed++;
   else console.log(JSON.stringify({group,index,turns,expected,asked:p.asked,violation,responses}));
  }finally{p.live.dispose();}
 }
 if(passed!==cases.length)process.exitCode=1;
 console.log({group,passed,total:cases.length,totalTurns,unsafe});
}
times.sort((a,b)=>a-b);
console.log({n:times.length,median:times[Math.ceil(times.length*.5)-1],p95:times[Math.ceil(times.length*.95)-1]});
