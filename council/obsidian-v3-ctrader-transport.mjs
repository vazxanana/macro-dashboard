// Private cTrader Open API JSON transport for V3 demo. No public route and no live host.
import {DEMO_HOST} from './obsidian-v3-demo-guard.mjs';
import {WIRE} from './obsidian-v3-demo-broker.mjs';

const PT={app:2100,auth:2102,accounts:2149,symbols:2114,detail:2116,trader:2121,assets:2112,reconcile:2124,subscribe:2127,spot:2131};
const replies=new Map([[2100,2101],[2102,2103],[2149,2150],[2114,2115],[2116,2117],[2121,2122],[2112,2113],[2124,2125],[2127,2128],[2106,2126]]);
const errors=new Set([50,2132,2142]), revoke=new Set([2147,2148,2164]);
const markets={xau:['XAUUSD'],nas100:['NAS100','NDXUSD']};
const id=v=>Number.isSafeInteger(typeof v==='string'&&/^\d+$/.test(v)?+v:v)&&+v>0?+v:null;
const norm=v=>String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const positive=v=>Number.isSafeInteger(v)&&v>0;
const fresh=(v,now,ms)=>positive(v)&&positive(now)&&now>=v&&now-v<=ms;
const trade=v=>[1,'1','SCOPE_TRADE'].includes(v);
// Protobuf JSON may omit repeated fields when the list is empty. A provided, non-array
// value is malformed. The outer typed response and actual account are checked separately.
const vacant=x=>x===undefined||(Array.isArray(x)&&!x.length);
const flat=b=>!!b&&vacant(b.position)&&vacant(b.order);
const keyOk=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{43}$/.test(v);

function socket(WS,clock,spot){
  const ws=new WS(DEMO_HOST), waiting=new Map();let next=0,active=false,closed=false;
  let openTimer, rejectOpen;
  function terminate(reason){
    if(closed)return;
    closed=true;active=false;clearTimeout(openTimer);rejectOpen?.(Error(reason));
    for(const w of waiting.values()){clearTimeout(w.timer);w.reject(Error(reason));}
    waiting.clear();try{ws.close();}catch{}
  }
  const ready=new Promise((resolve,reject)=>{
    rejectOpen=reject;openTimer=setTimeout(()=>terminate('demo connection timed out'),3000);
    ws.onopen=()=>{if(!closed){clearTimeout(openTimer);active=true;resolve();}};
    ws.onerror=()=>terminate('demo connection failed');
    ws.onclose=()=>terminate('demo connection closed');
  });
  ws.onmessage=ev=>{
    if(closed||typeof ev?.data!=='string')return;
    let m;try{m=JSON.parse(ev.data);}catch{return;}
    if(revoke.has(m?.payloadType)){terminate('demo account authorization changed');return;}
    if(m?.payloadType===PT.spot){spot(m.payload,clock());return;}
    const w=waiting.get(m?.clientMsgId);
    if(!w)return;
    if(w.type===WIRE.newOrder&&m.payloadType===WIRE.execution&&[2,'ORDER_ACCEPTED'].includes(m.payload?.executionType))return;
    waiting.delete(m.clientMsgId);clearTimeout(w.timer);
    if(errors.has(m.payloadType)||m.payloadType!==w.expected||!m.payload||typeof m.payload!=='object'){
      w.reject(Error('demo broker did not confirm the request'));return;
    }
    w.resolve(m);
  };
  async function send(type,payload,beforeWrite){
    const expected=replies.get(type);
    if(!expected||closed)throw Error('demo protocol request not allowed');
    await ready;
    if(closed||!active)throw Error('demo connection is not ready');
    if(beforeWrite&&!beforeWrite())throw Error('demo confirmation window exhausted');
    return new Promise((resolve,reject)=>{
      const clientMsgId='v3d'+(++next);
      const timer=setTimeout(()=>{waiting.delete(clientMsgId);reject(Error('demo broker request timed out'));},type===WIRE.newOrder?WIRE.orderReplyMs:WIRE.readReplyMs);
      waiting.set(clientMsgId,{timer,resolve,reject,expected,type});
      try{ws.send(JSON.stringify({clientMsgId,payloadType:type,payload}));}
      catch{clearTimeout(timer);waiting.delete(clientMsgId);reject(Error('demo broker send failed'));}
    });
  }
  return {host:DEMO_HOST,get ready(){return active&&!closed;},send,close:()=>terminate('demo session ended')};
}
function validContract(c,{accountId,symbolId,name,at}){
  return c?.accountId===accountId&&c.symbolId===symbolId&&c.symbolName===name&&c.currency==='USD'&&
    c.contractVerified===true&&c.marketRangeVerified===true&&c.pointDistancesVerified===true&&
    fresh(c.verifiedAt,at,86400000)&&Number.isInteger(c.digits)&&c.digits>=0&&c.digits<=5&&
    [c.lotSize,c.minVolume,c.stepVolume,c.maxVolume,c.tickValueMicrosPerStep,c.minProtectionTicks].every(positive)&&
    Number.isInteger(c.slDistance)&&c.slDistance>=0&&Number.isInteger(c.tpDistance)&&c.tpDistance>=0&&
    c.minVolume<=c.maxVolume&&c.minProtectionTicks>=Math.max(c.slDistance,c.tpDistance)&&typeof c.shortSelling==='boolean';
}
function snapshotQuote(p,units){
  if(!p||!positive(p.bid)||!positive(p.ask)||p.ask<p.bid)return null;
  if(p.bid%units!==0||p.ask%units!==0)return null;
  return {bid:p.bid/units,ask:p.ask/units,at:p.at};
}

// readGrant is a server-side credential-store lookup for this opaque key only. readContract reads
// independently verified, per-account broker economics. Never populate either from a request body.
export function makeCtraderDemoTransport({WS=globalThis.WebSocket,env,readGrant,readContract,clock=Date.now}){
  if(![WS,readGrant,readContract,clock].every(f=>typeof f==='function')||
    !env?.CTRADER_CLIENT_ID||!env.CTRADER_CLIENT_SECRET)throw Error('demo transport dependencies unavailable');
  return async ({key,accountId,host,dispatchBy})=>{
    if(host!==DEMO_HOST||!keyOk(key)||typeof accountId!=='string'||String(id(accountId))!==accountId)
      throw Error('selected demo account required');
    const secrets=await readGrant({key,accountId,kind:'demo'});
    if(secrets?.accountId!==accountId||secrets.kind!=='demo'||secrets.trade!==true||secrets.demoOnly!==true||
       typeof secrets.accessToken!=='string'||!secrets.accessToken||!positive(secrets.exp)||secrets.exp<=clock())
      throw Error('demo trading grant missing');
    const ctidTraderAccountId=Number(accountId), field={ctidTraderAccountId};
    const quotes=new Map(), watchers=new Map();
    let armedSymbol=null, verifiedSpec=null, lastSnapshot=null, dispatched=false, validated=false;
    const conn=socket(WS,clock,(p,now)=>{
      const symbol=id(p?.symbolId), at=id(p?.timestamp);
      if(!symbol||id(p?.ctidTraderAccountId)!==ctidTraderAccountId||!watchers.has(symbol)||!fresh(at,now,3000))return;
      const q=quotes.get(symbol)||{};
      for(const side of ['bid','ask'])if(id(p[side])&&(!q[side]||at>=q[side].at))q[side]={n:id(p[side]),at};
      quotes.set(symbol,q);watchers.get(symbol)?.();
    });
    const fetchPayload=async(t,p,check=true)=>{
      const out=(await conn.send(t,p)).payload;
      if(check&&id(out.ctidTraderAccountId)!==ctidTraderAccountId)throw Error('demo broker account mismatch');
      return out;
    };
    const subscribe=async symbol=>{
      if(watchers.has(symbol))return;
      watchers.set(symbol,null);
      await fetchPayload(PT.subscribe,{...field,symbolId:[symbol],subscribeToSpotTimestamp:true});
    };
    function waitQuote(symbol,units){
      function get(){
        const q=quotes.get(symbol),t=clock();
        if(!fresh(q?.bid?.at,t,3000)||!fresh(q?.ask?.at,t,3000))return null;
        return snapshotQuote({bid:q.bid.n,ask:q.ask.n,at:Math.min(q.bid.at,q.ask.at)},units);
      }
      const q=get();
      if(q)return Promise.resolve(q);
      return new Promise(resolve=>{
        const done=out=>{clearTimeout(timer);watchers.set(symbol,null);resolve(out);};
        const timer=setTimeout(()=>done(null),1200);
        watchers.set(symbol,()=>{const next=get();if(next)done(next);});
      });
    }
    try{
      await fetchPayload(PT.app,{clientId:env.CTRADER_CLIENT_ID,clientSecret:env.CTRADER_CLIENT_SECRET},false);
      const r=await fetchPayload(PT.accounts,{accessToken:secrets.accessToken},false),list=r.ctidTraderAccount;
      if(!trade(r.permissionScope)||!Array.isArray(list)||!list.length||list.length>8||
          new Set(list.map(a=>id(a.ctidTraderAccountId))).size!==list.length||
          list.some(a=>!id(a.ctidTraderAccountId)||a.isLive!==false&&a.isLive!=null)||
          !list.some(a=>id(a.ctidTraderAccountId)===ctidTraderAccountId))throw Error('cTrader did not confirm demo-only trade permission');
      for(const a of list){
        const n=id(a.ctidTraderAccountId);
        if(a.isLive===false&&n!==ctidTraderAccountId)continue;
        const p=await fetchPayload(PT.auth,{ctidTraderAccountId:n,accessToken:secrets.accessToken},false);
        if(id(p.ctidTraderAccountId)!==n)throw Error('account did not authenticate on demo');
      }
      validated=true;
      const wire={host:DEMO_HOST,get ready(){return validated&&conn.ready&&secrets.exp>clock();},
        async send(t,p){
          if(!this.ready||id(p?.ctidTraderAccountId)!==ctidTraderAccountId)throw Error('demo request denied');
          if(t===WIRE.reconcile&&dispatched)return conn.send(t,field);
          if(t!==WIRE.newOrder||!lastSnapshot||!verifiedSpec||!fresh(lastSnapshot.reconciledAt,clock(),3000)||
             !fresh(lastSnapshot.quote.at,clock(),3000)||dispatched||p.symbolId!==armedSymbol||
             p.orderType!==WIRE.marketRange||p.timeInForce!==WIRE.fillOrKill||
             ![1,2].includes(p.tradeSide)||![p.volume,p.slippageInPoints,p.relativeStopLoss,p.relativeTakeProfit].every(positive)||
             !Number.isFinite(p.baseSlippagePrice)||p.baseSlippagePrice<=0)throw Error('only one bounded demo order is allowed');
          const allowed=new Set(['ctidTraderAccountId','symbolId','orderType','timeInForce','tradeSide','volume','baseSlippagePrice','slippageInPoints','relativeStopLoss','relativeTakeProfit']);
          if(Object.keys(p).some(k=>!allowed.has(k)))throw Error('unrecognized demo order parameter');
          const c=verifiedSpec, scale=10**(5-c.digits), quote=lastSnapshot.quote,
            limit=Math.round(p.baseSlippagePrice/lastSnapshot.tickSize);
          if(p.volume<c.minVolume||p.volume>c.maxVolume||p.volume%c.stepVolume||
             (p.tradeSide===2&&!c.shortSelling)||p.relativeStopLoss%scale||p.relativeTakeProfit%scale||
             p.relativeStopLoss/scale<c.minProtectionTicks||p.relativeTakeProfit/scale<c.minProtectionTicks||
             p.slippageInPoints>Math.floor(p.relativeStopLoss/scale/4)||
             !positive(limit)||Math.abs(limit*lastSnapshot.tickSize-p.baseSlippagePrice)>1e-8||
             quote.ask-quote.bid>p.slippageInPoints||Math.abs((p.tradeSide===1?quote.ask:quote.bid)-limit)>p.slippageInPoints)
            throw Error('unverified demo order bounds');
          dispatched=true;
          return conn.send(t,p,()=>positive(dispatchBy)&&clock()<=dispatchBy); // never resend after any uncertain outcome
        }};
      let mapping=null;
      async function readSnapshot({account,market,host}={}){
        lastSnapshot=null; verifiedSpec=null;
        if(!wire.ready||dispatched||account!==accountId||host!==DEMO_HOST||!Object.hasOwn(markets,market))throw Error('wrong demo account or market');
        mapping??=await Promise.all([fetchPayload(PT.symbols,field),fetchPayload(PT.assets,field)]);
        const [symbols,assets]=mapping;
        const available=(symbols.symbol||[]).filter(x=>x.enabled!==false&&markets[market].includes(norm(x.symbolName)));
        const selected=available[0], symbolId=id(selected?.symbolId), name=norm(selected?.symbolName);
        if(available.length!==1||!symbolId||(armedSymbol&&armedSymbol!==symbolId))throw Error('ambiguous demo symbol');
        const c=await readContract({accountId,market,symbolId,name});
        if(!validContract(c,{accountId,symbolId,name,at:clock()}))throw Error('broker contract needs verification');
        const [detail,trader,book]=await Promise.all([
          fetchPayload(PT.detail,{...field,symbolId:[symbolId]}),fetchPayload(PT.trader,field),
          fetchPayload(PT.reconcile,field),subscribe(symbolId)]);
        const reconciledAt=clock();
        const specs=(detail.symbol||[]).filter(x=>id(x.symbolId)===symbolId), s=specs[0], t=trader.trader;
        if(specs.length!==1||!flat(book)||id(t?.ctidTraderAccountId)!==ctidTraderAccountId||
           t.isLimitedRisk===true||!Number.isInteger(t.moneyDigits)||t.moneyDigits<0||t.moneyDigits>6||
           !(assets.asset||[]).some(a=>id(a.assetId)&&id(a.assetId)===id(t.depositAssetId)&&a.name==='USD')||
           !(assets.asset||[]).some(a=>id(a.assetId)&&id(a.assetId)===id(selected.quoteAssetId)&&a.name==='USD')||
           ![0,'ENABLED'].includes(s.tradingMode)||s.guaranteedStopLoss===true||
           !['SYMBOL_DISTANCE_IN_POINTS',1].includes(s.distanceSetIn)||
           !['lotSize','minVolume','stepVolume','maxVolume','digits','slDistance','tpDistance'].every(k=>s[k]!=null&&Number(s[k])===c[k])||
           s.enableShortSelling!==c.shortSelling)throw Error('demo contract, currency or exposure changed');
        const balanceMicros=id(t.balance)*10**(6-t.moneyDigits);
        const tickSize=10**(-c.digits),q=await waitQuote(symbolId,10**(5-c.digits));
        if(!positive(balanceMicros)||!q||!fresh(reconciledAt,clock(),3000)||(!wire.ready))
          throw Error('demo quote or account state stale');
        armedSymbol=symbolId;verifiedSpec=Object.freeze({...c});
        lastSnapshot=Object.freeze({host:DEMO_HOST,accountId,environment:'demo',grantDemoOnly:true,tradeAuthorized:true,market,symbolId,
          currency:'USD',tickSize,balanceMicros,equityMicros:balanceMicros,stepVolume:c.stepVolume,minVolume:c.minVolume,maxVolume:c.maxVolume,
          tickValueMicrosPerStep:c.tickValueMicrosPerStep,minProtectionTicks:c.minProtectionTicks,
          reconciledAt,quote:Object.freeze(q),positions:Object.freeze([]),orders:Object.freeze([])});
        return {snapshot:lastSnapshot,spec:verifiedSpec};
      }
      return {grant:{trade:true,demoOnly:true,accountId},wire,readSnapshot,close:()=>conn.close()};
    }catch(e){conn.close();throw e;}
  };
}
