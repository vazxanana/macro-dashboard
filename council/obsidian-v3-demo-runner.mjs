// Server-owned composition only. Intentionally not exposed as a route, scheduled job or account switch.
import {makeDemoJournal,runDemoTick,DEMO_HOST,REVISION} from './obsidian-v3-demo-guard.mjs';
import {makeDemoWireBroker} from './obsidian-v3-demo-broker.mjs';
import {hasDemoConfirmationTime,DEMO_CONFIRMATION_RESERVE_MS} from './obsidian-v3-timing.mjs';
import {evaluateFreshMarketOpen} from '../research/edge/obsidian-paper-v2/v3-combined-market-open.mjs';

const enabled = (x,a) => x?.accountId===a && x.armed===true && x.halted===false &&
  Number.isSafeInteger(x.controlEpoch) && x.controlEpoch>=0 &&
  Number.isSafeInteger(x.armedAt) && x.armedAt>0 &&
  Number.isInteger(x.riskBps) && x.riskBps>=1 && x.riskBps<=50;
const unchanged=(a,b)=>enabled(b,a.accountId)&&a.armedAt===b.armedAt&&a.riskBps===b.riskBps&&a.controlEpoch===b.controlEpoch;
const block=reason=>({state:'blocked',reason});

export function makeDemoRunner({db,feed,loadModel,openDemo,readControl,clock,admitDemoWire}) {
  if(!db||typeof feed?.observe!=='function'||![loadModel,openDemo,readControl,clock].every(x=>typeof x==='function'))
    throw Error('demo runner dependencies missing');
  return { async run(selection){
    if(selection?.kind!=='demo'||selection.owned!==true||typeof selection.accountId!=='string'||
        !/^[1-9][0-9]{0,15}$/.test(selection.accountId)||!Number.isSafeInteger(Number(selection.accountId))||
        typeof selection.key!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(selection.key))return block('demo-only');
    const {key,accountId}=selection;
    let ctx;
    try {
      const readSettings=()=>readControl({key,kind:'demo',accountId});
      const arm=await readSettings();
      if(!enabled(arm,accountId))return block('disarmed');
      const opening=await feed.observe();
      if(opening?.state!=='observed')return opening?.state==='blocked'?opening:block('opening-feed-not-ready');
      const model=await loadModel({revision:REVISION,frames:opening.frames});
      const candidate=evaluateFreshMarketOpen({...model,frames:opening.frames,now:clock()});
      if(candidate.state!=='candidate')return candidate;
      if(candidate.signal.createdAt<=arm.armedAt)return block('stale-signal');
      if(!hasDemoConfirmationTime(candidate.signal.expiresAt,clock()))return block('broker-confirmation-window-too-short');
      if(!unchanged(arm,await readSettings()))return block('control-changed');
      if(!hasDemoConfirmationTime(candidate.signal.expiresAt,clock()))return block('broker-confirmation-window-too-short');
      if(typeof admitDemoWire!=='function')return block('demo-cutover-admission-not-configured');
      ctx=await openDemo({key,accountId,host:DEMO_HOST,dispatchBy:candidate.signal.expiresAt-DEMO_CONFIRMATION_RESERVE_MS});
      if(ctx?.wire?.host!==DEMO_HOST||ctx?.grant?.trade!==true||ctx?.grant?.demoOnly!==true||
          ctx?.grant?.accountId!==accountId||typeof ctx?.readSnapshot!=='function')return block('demo-grant-not-verified');
      const wire=admitDemoWire({wire:ctx.wire,selection,expiresAt:candidate.signal.expiresAt,
        stillAllowed:async()=>unchanged(arm,await readSettings())});
      const journal=await makeDemoJournal(db);
      const broker=makeDemoWireBroker({selection:{accountId,environment:'demo',owned:true,
        armedAt:arm.armedAt,riskBps:arm.riskBps,controlEpoch:arm.controlEpoch},wire,clock,readArm:readSettings,
        readSnapshot:async s=>{
          const data=await ctx.readSnapshot(s);
          if(data?.snapshot?.tickSize!==candidate.tickSize)throw Error('broker price scale changed');
          return data;
        }});
      return await runDemoTick({signal:candidate.signal,broker,journal,clock,mayBegin:()=>hasDemoConfirmationTime(candidate.signal.expiresAt,clock()),readSettings:async()=>{
        const current=await readSettings();
        return unchanged(arm,current)?current:{armed:false,halted:true};
      }});
    }catch{return block('runner-dependency-unavailable');}
    finally{if(typeof ctx?.close==='function')try{await ctx.close();}catch{}}
  }};
}
