// Only a private, explicitly provisioned supervisor may schedule this module.
// Shadow mode cannot call the order transport. Demo mode still requires a valid
// owner arm, a broker-verified canary and the final order-stage control checks.
import {makeDemoRunner} from './obsidian-v3-demo-runner.mjs';
import {makeCtraderDemoTransport} from './obsidian-v3-ctrader-transport.mjs';
import {makeOandaOpeningFeed} from './obsidian-v3-oanda-open.mjs';
import {patientFeed} from './obsidian-v3-opening.mjs';
import {makeCausalModelLoader} from '../research/edge/obsidian-paper-v2/v3-causal-book.mjs';
import {evaluateFreshMarketOpen} from '../research/edge/obsidian-paper-v2/v3-combined-market-open.mjs';
import {REVISION} from './obsidian-v3-demo-guard.mjs';

const STEP=300000, WINDOW=10000, MAX_CANARY_AGE=86400000;
const block=reason=>({state:'blocked',reason});
const validMs=x=>Number.isSafeInteger(x)&&x>0;
const keyOk=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{43}$/.test(x);
const demo=x=>x?.kind==='demo'&&x.owned===true&&keyOk(x.key)&&typeof x.accountId==='string'&&
  /^[1-9][0-9]{0,15}$/.test(x.accountId)&&Number.isSafeInteger(Number(x.accountId));
function canary(x,selected,now){
  return x?.revision===REVISION&&x.kind==='demo'&&x.accountId===selected.accountId&&x.key===selected.key&&
    x.fullProtectedDemoFill===true&&x.exactBrokerReconciliation===true&&
    x.verifiedMarkets?.gold===true&&x.verifiedMarkets?.nasdaq===true&&validMs(x.at)&&x.at<=now&&now-x.at<=MAX_CANARY_AGE;
}

export async function makeBoundaryClaims(db){
  await db.prepare(`CREATE TABLE IF NOT EXISTS obsidian_v3_boundary (
    revision TEXT NOT NULL, boundary INTEGER NOT NULL, mode TEXT NOT NULL,
    PRIMARY KEY (revision,boundary))`).run();
  return async (boundary, mode)=>{
    const r=await db.prepare(`INSERT INTO obsidian_v3_boundary(revision,boundary,mode)
      VALUES(?,?,?) ON CONFLICT DO NOTHING`).bind(REVISION,boundary,mode).run();
    return r?.meta?.changes===1;
  };
}
export function makeBoundarySupervisor({readConfig,claim,shadow,run,clock=Date.now}){
  if(![readConfig,claim,shadow,run,clock].every(x=>typeof x==='function'))throw Error('supervisor inputs missing');
  return async function cycle({scheduledAt}={}){
    const start=clock(), boundary=Math.floor(start/STEP)*STEP;
    if(!validMs(start)||!validMs(scheduledAt)||Math.floor(scheduledAt/STEP)*STEP!==boundary||
      scheduledAt>start||start-boundary>WINDOW)return block('missed-opening-window');
    try {
      const config=await readConfig();
      if(config?.revision!==REVISION||!['demo','shadow'].includes(config.mode))return block('supervisor-disabled');
      if(config.mode==='demo'&&(!demo(config.selection)||!canary(config.canary,config.selection,start)))
        return block('demo-canary-not-verified');
      if(clock()-boundary>WINDOW)return block('missed-opening-window');
      if(!await claim(boundary,config.mode))return block('boundary-already-claimed');
      if(clock()-boundary>WINDOW)return block('missed-opening-window');
      if(config.mode==='shadow'){
        const result=await shadow();
        if(result?.state==='candidate')return {state:'shadow-signal',market:result.signal.market,ordersSent:0};
        return {...result,ordersSent:0};
      }
      return await run(config.selection);
    }catch{return block('supervisor-input-unavailable');}
  };
}

// Internal composition root. readOwnerDemoGrant is supplied by the application's
// private cTrader module; readContract and readConfig must be server-side stores.
export async function makeOwnerV3Supervisor({db,env,clock=Date.now,readConfig,readCandles,seed,readContext,
  readOwnerDemoGrant,readContract,readControl,admitDemoWire,WS,sleep}={}){
  const feed=patientFeed(makeOandaOpeningFeed({readCandles,clock}),{clock,sleep,onPending:p=>loadModel.prepare(p)});
  const loadModel=makeCausalModelLoader({seed,readContext,clock});
  const openDemo=makeCtraderDemoTransport({env,clock,WS,readGrant:readOwnerDemoGrant,readContract});
  const runner=makeDemoRunner({db,feed,loadModel,openDemo,readControl,clock,admitDemoWire});
  const claim=await makeBoundaryClaims(db);
  const shadow=async()=>{
    const observation=await feed.observe();
    if(observation.state!=='observed')return observation;
    const model=await loadModel({revision:REVISION,frames:observation.frames});
    if(model.state!=='completed-book')return model;
    return evaluateFreshMarketOpen({...model,frames:observation.frames,now:clock()});
  };
  let warmed=false;
  return {prime:async()=>{
    if(!warmed){warmed=true;await loadModel.prewarm();}   // first openings are slow on cold code; no effect on any decision
    return feed.prime();
  },cycle:makeBoundarySupervisor({readConfig,claim,shadow,run:runner.run,clock})};
}
