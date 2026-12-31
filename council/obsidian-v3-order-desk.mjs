// Obsidian V3 on the owner's own demo accounts: the site's side. The market job (council/obsidian-v3-demo-job.mjs) only says
// "the next opening is due" and "this is the signal"; it never holds a broker grant. Here the site opens the demo connection
// before the opening, repeats every check against the account itself, sends one protected order, and later looks after it.
// Demo host only: the transport refuses a grant that holds any live account. A trade carries its stop and target on the order.
import {DEMO_HOST,REVISION,makeDemoJournal,runDemoTick} from './obsidian-v3-demo-guard.mjs';
import {WIRE,makeDemoWireBroker} from './obsidian-v3-demo-broker.mjs';
import {saveChecks,saveSkipped,saveSpeed} from './obsidian-v3-record.mjs';
import {V3_DEMO_TIMING,DEMO_CONFIRMATION_RESERVE_MS,hasDemoConfirmationTime} from './obsidian-v3-timing.mjs';

export const STEP=300000, SIGNAL_UNIT=0.000001, DEFAULT_RISK_BPS=25, MAX_HOLD_MS=14*86400000, BEAT_MS=7*60000;
const WINDOW=V3_DEMO_TIMING.openingMs, MAX_ACCOUNTS=4, SETTLE_MS=60000;
const positive=x=>Number.isSafeInteger(x)&&x>0;
const int=v=>{const n=typeof v==='string'&&/^\d+$/.test(v)?Number(v):v;return positive(n)?n:null;};
const block=reason=>({state:'blocked',reason});
const span=x=>Number.isSafeInteger(x)&&x>=0&&x<=60000?x:null;   // milliseconds after the opening
const same=(a,b)=>b?.armed===true&&b.halted===false&&a.accountId===b.accountId&&a.armedAt===b.armedAt&&
  a.riskBps===b.riskBps&&a.controlEpoch===b.controlEpoch;

// The job's message, checked field by field: this opening, a known market, a whole bracket the right way round, a time limit.
export function readSignal(m,now){
  const s=m?.signal, edge=Math.floor(now/STEP)*STEP;
  if(!s||s.revision!==REVISION||s.origin!=='verified-incremental'||s.kind!=='market'||
    typeof s.id!=='string'||!/^[A-Za-z0-9._:-]{1,120}$/.test(s.id)||!['xau','nas100'].includes(s.market)||
    !['buy','sell'].includes(s.side)||s.createdAt!==edge||!positive(s.expiresAt)||s.expiresAt<=edge||s.expiresAt>edge+WINDOW||
    ![s.entry,s.stop,s.target].every(positive)||!positive(m.until)||m.until<=edge||m.until-edge>MAX_HOLD_MS)return null;
  const d=s.side==='buy'?1:-1, loss=d*(s.entry-s.stop), gain=d*(s.target-s.entry);
  if(!(loss>0)||!(gain>0)||loss>s.entry*0.05||gain>s.entry*0.3)return null;
  return {signal:{revision:s.revision,origin:s.origin,id:s.id,kind:s.kind,createdAt:s.createdAt,expiresAt:s.expiresAt,
    market:s.market,side:s.side,entry:s.entry,stop:s.stop,target:s.target},until:m.until};
}
const inTicks=(signal,tickSize)=>{
  const t=k=>Math.round(signal[k]*SIGNAL_UNIT/tickSize);
  return {...signal,entry:t('entry'),stop:t('stop'),target:t('target')};
};

export async function prepareStore(db){
  await db.prepare(`CREATE TABLE IF NOT EXISTS obsidian_v3_beat (
    revision TEXT PRIMARY KEY, at INTEGER NOT NULL, state TEXT NOT NULL)`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS obsidian_v3_demo_settled (
    account_id TEXT NOT NULL, signal_id TEXT NOT NULL, position_id TEXT, at INTEGER NOT NULL, why TEXT NOT NULL, net REAL,
    PRIMARY KEY (account_id, signal_id))`).run();
  return makeDemoJournal(db);
}
export async function beat(db,state,now){
  await db.prepare(`INSERT INTO obsidian_v3_beat(revision,at,state) VALUES(?,?,?)
    ON CONFLICT(revision) DO UPDATE SET at=excluded.at,state=excluded.state`).bind(REVISION,now,state).run();
}
// Is the market job alive right now? A missing table, a broken database or a silent job all mean no.
export async function jobAlive(db,now){
  try{
    const r=await db.prepare('SELECT at FROM obsidian_v3_beat WHERE revision=?').bind(REVISION).first();
    return positive(r?.at)&&r.at<=now+1000&&now-r.at<=BEAT_MS;
  }catch{return false;}
}

export function makeOrderDesk({db,openDemo,openKeeper,readState,readControl,readHeld=async()=>false,clock=Date.now}){
  if(!db||![openDemo,openKeeper,readState,readControl,clock].every(x=>typeof x==='function'))throw Error('order desk dependencies missing');
  let store=null;const journalOf=()=>store??=prepareStore(db);
  const armed=async()=>{
    const s=await readState();
    return s.stopped?[]:s.enabled.filter(a=>a.kind==='demo').slice(0,MAX_ACCOUNTS);
  };

  const unsettled=async()=>new Set(((await db.prepare(`SELECT j.account_id FROM obsidian_v3_demo_journal j
    LEFT JOIN obsidian_v3_demo_settled s ON s.account_id=j.account_id AND s.signal_id=j.signal_id
    WHERE j.revision=? AND s.signal_id IS NULL`).bind(REVISION).all()).results||[]).map(r=>r.account_id));

  async function connect(account,boundary){
    const selection={key:account.key,kind:'demo',accountId:account.accountId,owned:true};
    const settings=()=>readControl(selection), arm=await settings();
    if(!same(arm,arm))return {fail:block('disarmed')};
    // the owner's daily loss limit (api/_bot-guard.js): an account past it opens nothing more that day. Not readable = held
    if(await readHeld(account).catch(()=>true))return {fail:block('daily-loss-limit')};
    let ctx;
    try{
      ctx=await openDemo({key:account.key,accountId:account.accountId,host:DEMO_HOST,
        dispatchBy:boundary+WINDOW-DEMO_CONFIRMATION_RESERVE_MS});
      if(ctx?.wire?.host!==DEMO_HOST||ctx.grant?.trade!==true||ctx.grant.demoOnly!==true||
        ctx.grant.accountId!==account.accountId)throw Error('demo grant not verified');
      if(await ctx.warm()!==true){ctx.close();return {fail:block('market-not-on-this-account')};}
      return {selection,settings,arm,ctx};
    }catch(e){try{ctx?.close();}catch{}
      const detail=typeof e?.detail==='string'&&/^[a-z-]{3,20}(:[A-Za-z0-9_-]{1,50})?$/.test(e.detail)?e.detail:null;
      return {fail:block('demo-connection-unavailable'),detail};}
  }

  async function trade(link,signal,until,journal,times={}){
    const {selection,ctx}=link;
    // The signed opening stream supplies X's protected market entries. Y uses only
    // the L8 entry with its research stop multiplier, reward and five-day cap.
    const gold=signal.market==='xau', match=(gold?/^obsidian-(g[12])-[bs]\d+(?:-\d+)?$/:/^nas100:obsidian-(f1|l8|l9)-[bs]\d+(?:-\d+)?$/).exec(signal.id);
    if(!match)return block('unsupported-entry');
    const plan=match[1]==='l8'&&link.arm.plans?.y?'y':'x';
    if(!link.arm.plans?.[plan])return block('strategy-off');
    const settings=()=>readControl(selection,plan),arm=await settings();
    if(!same(arm,arm)||arm.controlEpoch!==link.arm.controlEpoch)return block('control-changed');
    if(plan==='y'){
      const delta=Math.round((signal.entry-signal.stop)*1.25);
      const adjusted={...signal,stop:signal.entry-delta,target:signal.entry+7*delta};
      until=signal.createdAt+5*86400000;
      if(!readSignal({signal:adjusted,until},clock()))return block('signal-refused');
      signal=adjusted;
    }

    if(signal.createdAt<=arm.armedAt)return block('stale-signal');
    const inTime=()=>hasDemoConfirmationTime(signal.expiresAt,clock());
    if(!inTime())return block('broker-confirmation-window-too-short');
    const now=async()=>{const x=await settings();return same(arm,x)?x:{armed:false,halted:true};};
    // The steps in between may use a switch read of the last quarter second. The one that counts is always read anew: the last
    // thing before the order leaves (wire.send below).
    let last={at:-Infinity,read:null};
    const recent=()=>{const t=clock();if(!last.read||t-last.at>250)last={at:t,read:now()};return last.read;};
    // The owner's switch is read once more in the last step before the order leaves.
    const wire={host:DEMO_HOST,get ready(){return ctx.wire.ready;},async send(type,payload){
      if(type===WIRE.newOrder&&(!inTime()||(await now()).armed!==true||!inTime()))throw Error('demo order no longer allowed');
      if(type!==WIRE.newOrder)return ctx.wire.send(type,payload);
      times.sent=clock();
      const r=await ctx.wire.send(type,payload);times.filled=clock();return r;
    }};
    const base=makeDemoWireBroker({selection:{accountId:selection.accountId,environment:'demo',owned:true,
      armedAt:arm.armedAt,riskBps:arm.riskBps,controlEpoch:arm.controlEpoch},wire,clock,readArm:async()=>{const x=await recent();return x.armed?{...x,accountId:selection.accountId}:x;},readSnapshot:ctx.readSnapshot});
    // The first read gives the broker's own price step; the signal is then put into that account's ticks.
    let first=null;
    const [look,switched]=await Promise.allSettled([base.snapshot(selection.accountId,signal.market),recent()]);
    if(switched.value?.armed!==true)return block('control-changed');
    if(look.status!=='fulfilled')return block('broker-unavailable');
    first=look.value;
    return runDemoTick({signal:inTicks(signal,first.tickSize),clock,mayBegin:inTime,readSettings:recent,
      broker:{snapshot:async()=>first,submitProtectedMarket:o=>base.submitProtectedMarket(o)},
      // What the housekeeping needs later is saved with the claim, before anything is sent.
      journal:{...journal,claim:o=>{base.recheck();return journal.claim({...o,plan,key:selection.key,market:signal.market,until,createdAt:signal.createdAt});}}});
  }

    // Every trade V3 opened is followed until it is closed, also after the switch is turned off: a position with no stop is closed
    // at once, one past its time limit is closed, and an order whose answer was lost is looked up at the broker, never sent again.
  async function keep(){
      const journal=await journalOf();
      const rows=(await db.prepare(`SELECT j.state, j.position_id, j.intent_json FROM obsidian_v3_demo_journal j
        LEFT JOIN obsidian_v3_demo_settled s ON s.account_id=j.account_id AND s.signal_id=j.signal_id
        WHERE j.revision=? AND s.signal_id IS NULL LIMIT 50`).bind(REVISION).all()).results||[];
      const byAccount=new Map();
      for(const r of rows){const o=JSON.parse(r.intent_json);
        if(!byAccount.has(o.accountId))byAccount.set(o.accountId,[]);byAccount.get(o.accountId).push({o,positionId:r.position_id,sending:r.state==='sending'});}
      const out={open:0,closed:0,unfilled:0,failed:0};
      const settle=(o,positionId,why,net=null)=>db.prepare(`INSERT INTO obsidian_v3_demo_settled(account_id,signal_id,position_id,at,why,net)
        VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING`).bind(o.accountId,o.id,positionId,clock(),why,net).run();
      for(const list of byAccount.values()){
        let k=null;
        try{
          k=await openKeeper({key:list[0].o.key,accountId:list[0].o.accountId});
          const book=await k.positions();
          for(const row of list){
            const {o}=row, side=o.side==='buy'?1:2;
            const mine=t=>int(t?.symbolId)===o.symbolId&&(t.tradeSide===side||t.tradeSide===o.side.toUpperCase());
            const inWindow=at=>at!==null&&at>=o.createdAt-1000&&at<=o.createdAt+30000;
            let positionId=row.positionId;
            if(!positionId){
              // another strategy may have opened the same trade at the same moment: only the kind of order V3 sends counts as V3's
              const kinds=await k.openers(o.createdAt-1000,o.createdAt+30000),other=x=>{const v=kinds.get(String(int(x.positionId)));return v!==undefined&&v!=='range';};
              let doubt=false;const seenAs=x=>{if(!other(x))return true;if(kinds.get(String(int(x.positionId)))==='market')doubt=true;return false;};
              const hit=book.filter(p=>mine(p.tradeData)&&int(p.tradeData.volume)===o.volume&&inWindow(int(p.tradeData.openTimestamp))&&seenAs(p));
              if(hit.length===1)positionId=String(int(hit[0].positionId));
              else if(!hit.length&&clock()-o.createdAt>=SETTLE_MS){
                const deal=(await k.deals(o.createdAt-1000,o.createdAt+30000)).filter(d=>mine(d)&&!d.closePositionDetail&&int(d.filledVolume)&&seenAs(d));
                // a plain market order of the very same size, side and seconds: left alone for a day before it is taken as not V3's
                if(!deal.length&&(!doubt||clock()-o.createdAt>=86400000)){await journal.unfilled(o,clock());await settle(o,null,'not-filled');out.unfilled++;continue;}
                if(deal.length===1)positionId=String(int(deal[0].positionId));
              }
              if(!positionId){out[clock()-o.createdAt<SETTLE_MS?'open':'failed']++;continue;}
              await journal.confirm(o,positionId,clock());
            }
            const p=book.find(x=>String(int(x.positionId))===positionId);
            if(!p){
              let net=null;
              try{
                const ds=(await k.deals(o.createdAt-1000,clock())).filter(d=>String(int(d.positionId))===positionId&&d.closePositionDetail);
                if(ds.length)net=ds.reduce((n,d)=>{const c=d.closePositionDetail,m=10**(Number.isInteger(c.moneyDigits)?c.moneyDigits:2);
                  return n+(Number(c.grossProfit||0)+Number(c.swap||0)+Number(c.commission||0))/m;},0);
              }catch{}
              await settle(o,positionId,'closed',net===null?null:Number(net.toFixed(2)));out.closed++;continue;
            }
            const why=!(Number(p.stopLoss)>0)?'no-stop':clock()>=o.until?'time-limit':null;
            if(!why){out.open++;continue;}
            await k.close(positionId,int(p.tradeData.volume));
            out.closed++;   // written as settled, with its result, on the next look at the broker
          }
        }catch{out.failed++;}
        finally{try{k?.end();}catch{}}
      }
      return out;
    }

  return {
    async open({boundary}){
      const journal=await journalOf(), now=clock();
      if(!positive(boundary)||boundary%STEP||boundary<=now-1000||boundary-now>60000)throw Error('not the next opening');
      const accounts=await armed();
      // One V3 trade an account at a time. One that may have just closed is looked up first, so the account is free again.
      let busy=await unsettled();
      if(accounts.some(a=>busy.has(a.accountId))){await keep();busy=await unsettled();}
      const links=await Promise.all(accounts.map(a=>busy.has(a.accountId)?{fail:block('v3-trade-open')}:connect(a,boundary)));
      const checks=links.map((l,i)=>({key:accounts[i].key,reason:l.detail?l.fail.reason+':'+l.detail:l.fail?.reason??null}));let seen=null;
      return {
        // For the owner's page, written after the order work is done; a failed note never touches a trade.
        async note(){try{
          await saveChecks(db,checks,clock());
          if(seen)await saveSpeed(db,seen.signal,seen.times.flatMap((t,i)=>t?[{key:accounts[i].key,...t}]:[]),clock());
          if(seen)await saveSkipped(db,seen.signal,seen.results.flatMap((r,i)=>r.state==='blocked'&&r.reason!=='changed-after-claim-review-required'?
            [{key:accounts[i].key,reason:r.reason}]:[]),clock());
        }catch{}},
        accounts:accounts.length,ready:links.filter(x=>!x.fail).length,reasons:links.filter(x=>x.fail).map(x=>x.fail.reason),
        async signal(message){
          const received=clock(), good=readSignal(message,received);
          if(!good)return [block('signal-refused')];
          const times=links.map(()=>({}));
          const results=await Promise.all(links.map((l,i)=>l.fail??trade(l,good.signal,good.until,journal,times[i]).catch(()=>block('order-desk-unavailable'))));
          seen={signal:good.signal,results,times:times.map(t=>t.sent?{price:span(message.priceMs),decided:span(message.decidedMs),
            received:received-good.signal.createdAt,sent:t.sent-good.signal.createdAt,filled:t.filled?t.filled-good.signal.createdAt:null}:null)};
          return results.map((r,i)=>seen.times[i]?{...r,ms:seen.times[i]}:r);
        },
        close(){for(const l of links)if(!l.fail)try{l.ctx.close();}catch{}}
      };
    },

    keep
  };
}
