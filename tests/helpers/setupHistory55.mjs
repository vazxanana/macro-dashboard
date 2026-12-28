import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../../assets/pet-tasks.js');

function page(bars){
 let now=1000;
 const state={market:'xau',frame:'1h',ready:true,activeChart:1,layout:1},layers=[],ops=[];
 const scale={timeToCoordinate:t=>(t-1700000000)/3600};
 const cx={market:()=>state.market,interval:()=>state.frame,TZ:0,replay:()=>false,bars:()=>bars,
  chart:{timeScale:()=>scale},series:{priceToCoordinate:p=>100-p,
   attachPrimitive:l=>layers.push(l),detachPrimitive:l=>{const i=layers.indexOf(l);if(i>=0)layers.splice(i,1);}}};
 const env={drawingChart:()=>cx,chartState:()=>state,now:()=>now};
 const ask=q=>tasks.run(tasks.planContext(q,env)||tasks.plan(q),env);
 const context={};
 for(const k of ['save','beginPath','moveTo','lineTo','rect','fillRect','stroke','restore','fillText'])
  context[k]=(...a)=>ops.push([k,...a]);
 const paint=()=>layers.at(-1).paneViews()[0].renderer().draw({useMediaCoordinateSpace:f=>f({context,mediaSize:{width:500}})});
 return {state,cx,env,bars,ask,layers,ops,paint,setNow(ms){now=ms;}};
}

export function historyPage(){
 // Each 20-bar cycle establishes both zones before testing supply and then demand.
 const changes={
  2:{open:12,close:11,high:15,low:10},4:{close:9},
  5:{open:8,close:9,high:10,low:5},7:{close:11},
  14:{open:11,high:13},19:{open:9,low:7}
 };
 const bars=Array.from({length:201},(_,i)=>({time:1700000000+i*3600,open:10,close:10,high:11,low:9,...changes[i%20]}));
 const p=page(bars);
 // Use a fresh page for every prefix. Each final bar is forming and excluded by the single-review command.
 p.expected=async(count=151)=>{
  const hits=[];
  for(let index=Math.max(49,bars.length-1-count);index<bars.length-1;index++){
   const prefix=page(bars.slice(0,index+2));
   const result=await prefix.ask('show a trade opportunity');
   if(!result.ok)throw new Error('Review failed at '+index+' '+result.text);
   const match=/Possible (supply|demand) retest/i.exec(result.text);
   if(match)hits.push({index,time:bars[index].time,side:match[1].toLowerCase()});
  }
  return hits;
 };
 return p;
}
