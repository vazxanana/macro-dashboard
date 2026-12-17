/* Bounded native research stack. Training selection never reads holdout candles. */
(function(root){
'use strict';
const ST=typeof module!=='undefined'&&module.exports?require('./cp-strategy'):root.CPSTRAT;
const limits={targets:[.3,20],stops:[.3,10]};
function validate(a){
 if(!a||Object.keys(a).some(k=>!['type','targets','stops','candles'].includes(k))||a.type!=='researchSweep')throw Error('Invalid research stack');
 const out={type:'researchSweep',candles:a.candles??5000};
 if(![1000,2000,5000,10000,20000].includes(out.candles))throw Error('Choose 1,000 to 20,000 candles');
 for(const k of ['targets','stops']){
  const v=a[k];if(!Array.isArray(v)||v.length<1||v.length>6||v.some(n=>typeof n!=='number'||!Number.isFinite(n)||n<limits[k][0]||n>limits[k][1]))throw Error('Invalid '+k+' grid (1–6 values)');
  out[k]=[...new Set(v)];
 }
 return out;
}
function metrics(r){
 if(r.error)throw Error(r.error);
 return ST.stats(r.trades.filter(t=>t.why!=='end'&&Number.isFinite(t.R)).map(t=>t.R));
}
async function run(bars,spec,raw,opts={}){
 const a=validate(raw),s=ST.cleanSpec(spec);
 if(s.rule==='signals'||!ST.RULES[s.rule])throw Error('Research stack requires a native strategy; custom scripts use the existing reviewed code tools.');
 if(s.targetMode)throw Error('Select fixed-R targets before comparing target ratios.');
 if(!Array.isArray(bars)||bars.length<180||bars.length>20000)throw Error('Research stack needs 180–20,000 closed candles.');
 if(bars.some((b,i)=>!Number.isFinite(b.time)||(i&&b.time<=bars[i-1].time)))throw Error('Candles must be chronological.');
 const cut=Math.floor(bars.length*(1-s.oos/100)),train=bars.slice(0,cut),hold=bars.slice(cut);
 if(train.length<60||hold.length<60)throw Error('Insufficient training or holdout candles.');
 const rows=[],total=a.targets.length*a.stops.length;
 const check=()=>{if(opts.active&&!opts.active())throw Error('Research cancelled or workspace changed.');};
 for(const stopK of a.stops)for(const targetR of a.targets){
  check();
  const variant={...s,stopK,targetR};
  const stats=metrics(ST.run(train,variant));
  rows.push({stopK,targetR,stats});
  if(opts.progress)opts.progress(rows.length,total);
  if(opts.yield)await opts.yield();
 }
 check();
 // A minimum training sample is a gate, not a guarantee. Select by expectancy on training alone.
 const ranked=rows.filter(r=>r.stats.n>=30&&Number.isFinite(r.stats.mean)).sort((a,b)=>b.stats.mean-a.stats.mean||a.stats.maxDD-b.stats.maxDD||a.stopK-b.stopK||a.targetR-b.targetR);
 const winner=ranked[0]||null;
 let validation=null;
 if(winner){
  if(opts.progress)opts.progress(total,total,'holdout');
  if(opts.yield)await opts.yield();
  check();
  validation=metrics(ST.run(hold,{...s,stopK:winner.stopK,targetR:winner.targetR}));
 }
 return {tested:total,trainCandles:train.length,holdoutCandles:hold.length,rows,winner,validation,
  caveat:'Training-ranked candidates only. One cold-start holdout test of the selected candidate, not proof of unseen profitability if the data were viewed before. No automatic strategy changes. Costs retained. Open trades at segment end excluded.'};
}
const api={validate,run};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AstraeaResearchStack=api;
})(typeof window!=='undefined'?window:globalThis);
