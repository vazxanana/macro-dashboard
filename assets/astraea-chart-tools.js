/* Astraea display tools. Pure computations: no strategy, trade or account mutation. */
(function(root){
 'use strict';
 const defaults=()=>({ma:false,maType:'ema',period:21,maColor:'#f4b45c',maWidth:2,script:true,scriptColor:'#ec4e1c',scriptWidth:2,fib:false,fibMode:'auto',lookback:50,reverse:false,levels:[0,.236,.382,.5,.618,.786,1],fibColor:'#a9b4ff',fibWidth:1,fibLabels:true,fibFill:false});
 const color=(v,d)=>/^#[0-9a-f]{6}$/i.test(String(v))?String(v):d;
 const integer=(v,d,min,max)=>Number.isFinite(Number(v))&&String(v).trim()!==''?Math.max(min,Math.min(max,Math.round(Number(v)))):d;
 function levels(v){
  const p=Array.isArray(v)?v:String(v??'').split(/[\s,;]+/).filter(Boolean).map(Number);
  if(!p.length||p.length>24||p.some(x=>typeof x!=='number'||!Number.isFinite(x)||x< -4||x>4))throw Error('Enter 1–24 numeric levels from -4 to 4 (e.g. 0, 0.5, 0.618, 1).');
  return [...new Set(p)].sort((a,b)=>a-b);
 }
 function normalize(p={}){
  const d=defaults(),o={...d};
  for(const k of ['ma','script','fib','reverse','fibLabels','fibFill'])if(typeof p[k]==='boolean')o[k]=p[k];
  o.maType=p.maType==='sma'?'sma':'ema';o.fibMode=p.fibMode==='manual'?'manual':'auto';
  for(const [k,min,max] of [['period',2,500],['lookback',2,500],['maWidth',1,4],['scriptWidth',1,4],['fibWidth',1,4]])o[k]=integer(p[k],d[k],min,max);
  for(const k of ['maColor','scriptColor','fibColor'])o[k]=color(p[k],d[k]);
  if(p.levels!==undefined)o.levels=levels(p.levels);
  return o;
 }
 // Averages only use completed bars up to each index. Warm-up is null.
 function average(bars,type,period){
  const n=integer(period,21,2,500),out=Array(bars.length).fill(null),k=2/(n+1);
  let sum=0,prev=null;
  for(let i=0;i<bars.length;i++){
   sum+=bars[i].close;if(i>=n)sum-=bars[i-n].close;
   if(i>=n-1){prev=type==='sma'||prev===null?sum/n:bars[i].close*k+prev*(1-k);out[i]=prev;}
  }return out;
 }
 // Auto anchors respect swing order and never inspect candles after the replay cursor.
 function autoAnchors(bars,end,lookback){
  if(!bars.length||!Number.isInteger(end)||end<0||end>=bars.length)return null;
  let hi=-Infinity,lo=Infinity,hiIndex=end,loIndex=end;
  for(let i=Math.max(0,end-integer(lookback,50,2,500)+1);i<=end;i++){
   if(bars[i].high>hi){hi=bars[i].high;hiIndex=i;}
   if(bars[i].low<lo){lo=bars[i].low;loIndex=i;}
  }
  if(!Number.isFinite(hi)||!Number.isFinite(lo)||hi<=lo)return null;
  return hiIndex<loIndex?[{index:hiIndex,price:hi},{index:loIndex,price:lo}]:[{index:loIndex,price:lo},{index:hiIndex,price:hi}];
 }
 function retracements(anchors,ratios,reverse=false){
  if(!Array.isArray(anchors)||anchors.length!==2||anchors.some(a=>!Number.isFinite(a.price))||anchors[0].price===anchors[1].price)return [];
  const [a,b]=reverse?[anchors[1].price,anchors[0].price]:anchors.map(x=>x.price);
  // 0 at the end of the swing, 1 at the start.
  return levels(ratios).map(level=>({level,price:b+(a-b)*level})).filter(x=>Number.isFinite(x.price));
 }
 const api={defaults,normalize,levels,average,autoAnchors,retracements};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AstraeaChartTools=api;
})(typeof window!=='undefined'?window:globalThis);
