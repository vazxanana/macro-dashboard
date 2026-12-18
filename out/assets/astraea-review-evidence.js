'use strict';
(function(root){
 const count=x=>Number.isSafeInteger(x)&&x>=0&&x<=1000000;
 const number=x=>x===null||(Number.isFinite(x)&&Math.abs(x)<=1000000);
 const engines=['native','pine','python'];
 const keys=['engine','candles','rated','unrated','holdout','averageR','drawdownR','trainingR','holdoutR'];
 const checks={
  'thin-sample':'Extend the unseen test window without tuning on the current reserve.',
  'missing-risk':'Review simulated trades without defined initial risk before comparing R metrics.',
  'train-holdout-gap':'Inspect why the held-out trades differed from the training trades. Keep the reserve untouched while investigating.',
  'drawdown':'Inspect the simulated losing sequence and verify recorded assumptions before drawing a conclusion.',
  'execution':'Check representative simulated fills and costs against the source data before relying on the result.',
  'independent-repeat':'Repeat the unchanged setup on a separate unseen period.'
 };
 function normalize(x){
  if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).length!==keys.length||keys.some(k=>!Object.hasOwn(x,k))||!engines.includes(x.engine))return null;
  if(!count(x.candles)||!x.candles||!count(x.rated)||!count(x.unrated)||(x.holdout!==null&&(!count(x.holdout)||x.holdout>x.rated)))return null;
  if(!['averageR','drawdownR','trainingR','holdoutR'].every(k=>number(x[k])))return null;
  if((x.holdoutR!==null&&(!x.holdout))||(!x.rated&&[x.averageR,x.drawdownR,x.trainingR].some(y=>y!==null)))return null;
  return Object.fromEntries(keys.map(k=>[k,x[k]]));
 }
 function fromRun(r){
  const round=x=>Number.isFinite(x)&&Math.abs(x)<=1000000?Math.round(x*100)/100:null;
  if(!r||!Array.isArray(r.trades))return null;
  const rated=r.trades.length,holdout=r.outSample?.n;
  return normalize({engine:r.companionRun?.engine,candles:r.n,rated,unrated:r.scriptFirst&&Array.isArray(r.unratedTrades)?r.unratedTrades.length:0,
   holdout:count(holdout)?holdout:null,averageR:rated?round(r.stats?.mean):null,drawdownR:rated?round(r.stats?.maxDD):null,
   trainingR:rated?round(r.inSample?.mean):null,holdoutR:holdout?round(r.outSample?.mean):null});
 }
 function applicable(x){
  return [
   ...(x.holdout===null||x.holdout<20?['thin-sample']:[]),
   ...(x.unrated?['missing-risk']:[]),
   ...(x.trainingR!==null&&x.trainingR>0&&x.holdoutR!==null&&x.holdoutR<=0?['train-holdout-gap']:[]),
   ...(x.drawdownR!==null&&Math.abs(x.drawdownR)>0?['drawdown']:[]),
   'execution','independent-repeat'
  ];
 }
 const api={normalize,fromRun,applicable,checks:Object.freeze(checks)};
 if(typeof module==='object'&&module.exports)module.exports=api;else root.AstraeaReviewEvidence=Object.freeze(api);
})(typeof globalThis!=='undefined'?globalThis:this);
