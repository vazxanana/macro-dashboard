'use strict';
// Hyperion accepts data-only workspace commands. No arbitrary code, DOM selectors,
// network destinations, account identifiers or production mutations are permitted.
const MAX_ACTIONS=12;
const fields={ma:'boolean',maType:['ema','sma'],period:[2,500],fib:'boolean',fibMode:['auto','manual'],lookback:[2,500],reverse:'boolean',fibLabels:'boolean',fibFill:'boolean',script:'boolean'};
function validateAction(a){
 if(!a||typeof a!=='object'||Array.isArray(a))throw Error('Invalid action');
 const exact=(keys)=>{if(Object.keys(a).some(k=>!keys.includes(k)))throw Error('Unexpected action field');};
 if(a.type==='chart'){
  exact(['type','settings']);const s=a.settings;if(!s||typeof s!=='object'||Array.isArray(s))throw Error('Invalid settings');
  const out={};
  for(const [k,v] of Object.entries(s)){
   if(k==='levels'){if(!Array.isArray(v)||!v.length||v.length>24||v.some(n=>typeof n!=='number'||!Number.isFinite(n)||n< -4||n>4))throw Error('Invalid Fibonacci levels');out[k]=[...new Set(v)].sort((a,b)=>a-b);continue;}
   if(!Object.hasOwn(fields,k))throw Error('Unsupported chart setting');
   const f=fields[k];if(f==='boolean'?typeof v!=='boolean':typeof f[0]==='number'?(!Number.isInteger(v)||v<f[0]||v>f[1]):!f.includes(v))throw Error('Invalid chart setting');out[k]=v;
  }
  if(!Object.keys(out).length)throw Error('Empty settings');return {type:'chart',settings:out};
 }
 if(a.type==='focus'){exact(['type','enabled']);if(typeof a.enabled!=='boolean')throw Error('Invalid focus');return {type:a.type,enabled:a.enabled};}
 if(a.type==='note'){exact(['type','title','text']);if(typeof a.title!=='string'||!a.title.trim()||a.title.length>80||typeof a.text!=='string'||a.text.length>2000)throw Error('Invalid note');return {type:a.type,title:a.title.trim(),text:a.text};}
 if(a.type==='backtest'||a.type==='optimise'){exact(['type']);return {type:a.type};}
 throw Error('Unsupported action');
}
function validatePlan(p){if(!Array.isArray(p)||!p.length||p.length>MAX_ACTIONS)throw Error('Invalid plan');return p.map(validateAction);}
function authorize(acct){return !!acct&&acct.u==='macro';}
function parseLocal(prompt){
 if(typeof prompt!=='string'||prompt.length>2000)return null;
 const t=prompt.trim().toLowerCase();let m;
 if((m=/^(?:add|show|enable)\s+(?:a\s+)?(\d+)\s*(ema|sma)$/.exec(t)))return validatePlan([{type:'chart',settings:{ma:true,period:Number(m[1]),maType:m[2]}}]);
 if(/^(hide|remove|disable) (ema|sma|moving average)$/.test(t))return [{type:'chart',settings:{ma:false}}];
 if(/^(show|add|enable) (auto(?:matic)? )?fibonacci$/.test(t))return [{type:'chart',settings:{fib:true,fibMode:'auto'}}];
 if(/^(hide|remove|disable) fibonacci$/.test(t))return [{type:'chart',settings:{fib:false}}];
 if(t==='focus chart'||t==='exit chart focus')return [{type:'focus',enabled:t==='focus chart'}];
 if(t==='run backtest'||t==='run test')return [{type:'backtest'}];
 if(t==='run optimisation'||t==='run optimization')return [{type:'optimise'}];
 return null;
}
module.exports={authorize,validateAction,validatePlan,parseLocal};
