import {allocate} from './allocation.mjs';

export const V3_VERSION = 'obsidian-v3-volume20-50-adx14';
// Binds this historical policy to the exact paper release it reproduced.
export const V3_PAPER_REVISION = '7b86f4d67e56';

// Keep backtest behavior unchanged: missing readings never veto a historical row.
export function v3Reason(row, state, facts) {
  if (facts.ema) return 'ema-cross';
  if (facts.band) return 'bollinger-rsi';
  if (facts.big) return 'big-candle-fade';
  if (state.gap===0 && state.same && !state.repeat) return 'immediate-reversal';
  const v = facts[48]?.[0];
  if (row.market==='gold' && v && v.prior>=2 && v.z<2) return 'vwap-reentry';
  const m5 = facts[5];
  if (row.market==='nasdaq' && m5?.rv!=null && m5.rv<0.5) return 'relative-volume';
  if (m5 && m5.adx>=25 && m5.dir<0 && m5.rising) return 'adx-direction';
  return null;
}
export function runV3(groups, facts) {
  return groups.map(rows=>allocate(rows,{skip:(x,s)=>!!v3Reason(x,s,facts.get(x)??{})}));
}

const step = 300;
const marketOf = { gold:'XAUUSD', nasdaq:'NAS100' };
const feeds = { gold:'xau',nasdaq:'nas100' };
const rulesOf = { gold:new Set(['g1','g2','g3']),nasdaq:new Set(['f1','l8','l9','m1']) };
const pendingLimit = new Set(['g3','m1']);
const current = (v,t) => Number.isSafeInteger(v) && v<=t && t-v<step;

// A shadow consumer only. It never reads broker credentials, writes a queue or submits an order.
// The caller must supply the same eligible opportunity set and features as the historical model,
// plus feed, as-of and observation metadata from an actual forward replay. A historical export
// of closed trades deliberately cannot pass this boundary.
export function forwardV3(group, facts, {now,start,readThrough,source,seen,brokerFlat,releaseRevision}={}) {
  if(releaseRevision!==V3_PAPER_REVISION)return {state:'release-mismatch',intents:[]};
  if (source!=='oanda-mid-m5-forward' || !Number.isSafeInteger(now) || !Number.isSafeInteger(start) ||
      start>now || brokerFlat!==true || !(seen instanceof Set) || !Array.isArray(group) || !(facts instanceof Map) ||
      !current(readThrough?.xau,now) || !current(readThrough?.nas100,now)) return {state:'not-ready',intents:[]};
  const edge=Math.min(readThrough.xau,readThrough.nas100);
  const ids=new Set();
  for(const x of group) {
    if(!x || typeof x.id!=='string'||!x.id||ids.has(x.id)||!Object.hasOwn(marketOf,x.market)||
        !rulesOf[x.market].has(x.rule)||!Number.isSafeInteger(x.t)||x.t>edge||![1,-1].includes(x.direction)||
        (x.end!=null&&x.end!==Infinity&&(!Number.isSafeInteger(x.end)||x.end<x.t||x.end>edge)))
      return {state:'invalid-opportunities',intents:[]};
    ids.add(x.id);
  }
  const recent=x=>x.t>start && current(x.t,now) && x.t<=edge;
  // Fail the complete decision, rather than handing the single slot to another market because one input went stale.
  const ready=x=>{
    const f=facts.get(x), m=f?.[5], v=f?.[48]?.[0];
    return f?.readyThrough===x.t&&m&&current(m.end,x.t)&&[m.adx,m.dir].every(Number.isFinite)&&
      typeof m.rising==='boolean'&&typeof f.ema==='boolean'&&
      (x.market==='nasdaq'?Number.isFinite(m.rv)&&typeof f.big==='boolean'&&typeof f.band==='boolean':
        !!v&&[v.prior,v.z].every(Number.isFinite));
  };
  if(group.some(x=>recent(x)&&!ready(x)))return {state:'feature-gap',intents:[]};
  const picks=runV3([group],facts)[0], recentPicks=picks.filter(x=>recent(x)&&x.net==null&&(x.end==null||x.end===Infinity));
  if(!recentPicks.length)return {state:'no-signal',intents:[]};
  const x=recentPicks.at(-1), r=x.record;
  if(seen.has(x.id))return {state:'already-seen',intents:[]};
  // These research records describe a limit fill after the touch. A future broker integration
  // must see and reconcile the resting limit, never substitute a market order after the fill.
  if(pendingLimit.has(x.rule))return {state:'requires-resting-limit',intents:[]};
  if(!r||r.kind!=='obsidian-'+x.rule||r.status!=='open'||r.t!==x.t||r.side!==x.direction||r.market!==feeds[x.market]||
      !Number.isSafeInteger(r.first)||r.first<x.t||r.first>now||!current(r.first,now)||
      ![r.entry,r.stop].every(n=>Number.isFinite(n)&&n>0)||(r.entry-r.stop)*r.side<=0||
      (r.target!=null&&(!Number.isFinite(r.target)||r.target<=0||(r.target-r.entry)*r.side<=0)))
    return {state:'invalid-ticket',intents:[]};
  const intent={id:V3_VERSION+':'+x.id,model:V3_VERSION,releaseRevision:V3_PAPER_REVISION,kind:'shadow-only',orderType:'market-review',symbol:marketOf[x.market],side:r.side===1?'buy':'sell',
    entryReference:r.entry,stop:r.stop,target:r.target??null,signalAt:x.t,expiresAt:x.t+step};
  if(seen.has(intent.id))return {state:'already-seen',intents:[]};
  return {state:'review',intents:[intent]};
}
