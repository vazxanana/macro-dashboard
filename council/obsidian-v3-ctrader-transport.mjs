// Private cTrader Open API JSON transport for V3 demo. No public route and no live host.
import {DEMO_HOST} from './obsidian-v3-demo-guard.mjs';
import {WIRE,MARKET_NAMES} from './obsidian-v3-demo-broker.mjs';
import {openersOf,isNetted} from './order-kind.mjs';

const PT={app:2100,auth:2102,accounts:2149,symbols:2114,detail:2116,trader:2121,assets:2112,reconcile:2124,subscribe:2127,spot:2131,convert:2118,close:2111,deals:2133,orders:2175};
const replies=new Map([[2100,2101],[2102,2103],[2149,2150],[2114,2115],[2116,2117],[2121,2122],[2112,2113],[2124,2125],[2127,2128],[2118,2119],[2106,2126],[2111,2126],[2133,2134],[2175,2176]]);
const errors=new Set([50,2132,2142]), revoke=new Set([2147,2148,2164]);
const markets=MARKET_NAMES;
const id=v=>Number.isSafeInteger(typeof v==='string'&&/^\d+$/.test(v)?+v:v)&&+v>0?+v:null;
const norm=v=>String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
const positive=v=>Number.isSafeInteger(v)&&v>0;
const fresh=(v,now,ms)=>positive(v)&&positive(now)&&now>=v&&now-v<=ms;
const trade=v=>[1,'1','SCOPE_TRADE'].includes(v);
// Protobuf JSON may omit repeated fields when the list is empty. A provided, non-array
// value is malformed. The outer typed response and actual account are checked separately.
const rows=x=>x===undefined?[]:Array.isArray(x)?x:null;
// Other trades may be open on the account; nothing may be open or waiting on the market V3 is about to trade.
const freeOf=(b,symbol)=>!!b&&[b.position,b.order].every(x=>rows(x)?.every(r=>id(r?.tradeData?.symbolId)&&id(r.tradeData.symbolId)!==symbol));
const keyOk=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{43}$/.test(v);

// Which step of connecting failed, and the broker's own error code: fixed words only, never a message, an account or a key.
const STEP_OF={2100:'app-login',2149:'account-list',2102:'account-login',2114:'symbols',2112:'assets',2116:'contract',2121:'trader',2127:'prices',2118:'conversion'};
const why=(message,detail)=>Object.assign(Error(message),{detail});
const codeOf=p=>typeof p?.errorCode==='string'&&/^[A-Z][A-Z0-9_]{2,47}$/.test(p.errorCode)?p.errorCode:'refused';

function socket(WS,clock,spot){
  const ws=new WS(DEMO_HOST), waiting=new Map();let next=0,active=false,closed=false;
  let openTimer, rejectOpen;
  function terminate(reason){
    if(closed)return;
    closed=true;active=false;clearTimeout(openTimer);rejectOpen?.(why(reason,'socket'));
    for(const w of waiting.values()){clearTimeout(w.timer);w.reject(why(reason,(STEP_OF[w.type]||'request')+':closed'));}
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
    if(m?.payloadType===PT.spot){spot?.(m.payload,clock());return;}
    const w=waiting.get(m?.clientMsgId);
    if(!w)return;
    if((w.type===WIRE.newOrder||w.type===PT.close)&&m.payloadType===WIRE.execution&&[2,'ORDER_ACCEPTED'].includes(m.payload?.executionType))return;
    waiting.delete(m.clientMsgId);clearTimeout(w.timer);
    // the app login's yes has nothing to say, so cTrader sends it with no payload at all; every other answer must carry one
    if(w.type===PT.app&&m.payloadType===w.expected&&m.payload==null)m.payload={};
    if(errors.has(m.payloadType)||m.payloadType!==w.expected||!m.payload||typeof m.payload!=='object'){
      w.reject(why('demo broker did not confirm the request',(STEP_OF[w.type]||'request')+':'+codeOf(m.payload)));return;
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
      const timer=setTimeout(()=>{waiting.delete(clientMsgId);reject(why('demo broker request timed out',(STEP_OF[type]||'request')+':timeout'));},type===WIRE.newOrder||type===PT.close?WIRE.orderReplyMs:WIRE.readReplyMs);
      waiting.set(clientMsgId,{timer,resolve,reject,expected,type});
      try{ws.send(JSON.stringify({clientMsgId,payloadType:type,payload}));}
      catch{clearTimeout(timer);waiting.delete(clientMsgId);reject(Error('demo broker send failed'));}
    });
  }
  return {host:DEMO_HOST,get ready(){return active&&!closed;},send,close:()=>terminate('demo session ended')};
}
// The account behind the grant: trade permission, and the chosen account is a demo account. The connection may hold other accounts,
// live ones too: they are never signed in, and this module only knows the demo server.
async function signIn(conn,env,secrets,ctid){
  const ask=async(t,p)=>(await conn.send(t,p)).payload;
  await ask(PT.app,{clientId:env.CTRADER_CLIENT_ID,clientSecret:env.CTRADER_CLIENT_SECRET});
  const r=await ask(PT.accounts,{accessToken:secrets.accessToken}),list=r.ctidTraderAccount;
  if(!trade(r.permissionScope)||!Array.isArray(list)||!list.length||list.length>80||
      new Set(list.map(a=>id(a.ctidTraderAccountId))).size!==list.length||
      !list.some(a=>id(a.ctidTraderAccountId)===ctid&&(a.isLive===false||a.isLive==null)))
    throw why('cTrader did not confirm trade permission on this demo account',!trade(r.permissionScope)?'view-only':'account-not-approved');
  const p=await ask(PT.auth,{ctidTraderAccountId:ctid,accessToken:secrets.accessToken});
  if(id(p.ctidTraderAccountId)!==ctid)throw Error('account did not authenticate on demo');
}
const grantOk=(g,accountId,now)=>g?.accountId===accountId&&g.kind==='demo'&&g.trade===true&&g.demoOnly===true&&
  typeof g.accessToken==='string'&&!!g.accessToken&&positive(g.exp)&&g.exp>now;
// Contract terms from the account's own symbol sheet, read on the same demo connection. A step is worth
// tick x units in the quote currency (volume is in hundredths of a unit); the transport separately requires a USD quote
// and a USD account, and every snapshot must still carry these exact terms.
export function brokerContract(s,{accountId,symbolId,name,at}){
  const n=k=>Number.isSafeInteger(Number(s?.[k]))&&s[k]!=null?Number(s[k]):NaN;
  const digits=n('digits'),stepVolume=n('stepVolume'),micros=10**(4-digits)*stepVolume;
  return {accountId,symbolId,symbolName:name,currency:'USD',lotSize:n('lotSize'),minVolume:n('minVolume'),stepVolume,
    maxVolume:n('maxVolume'),digits,slDistance:n('slDistance'),tpDistance:n('tpDistance'),shortSelling:s?.enableShortSelling,
    minProtectionTicks:Math.max(1,n('slDistance'),n('tpDistance')),tickValueMicrosPerStep:Math.round(micros),
    contractVerified:Math.abs(micros-Math.round(micros))<1e-6,marketRangeVerified:true,
    pointDistancesVerified:['SYMBOL_DISTANCE_IN_POINTS',1].includes(s?.distanceSetIn),verifiedAt:at};
}

// Housekeeping on the same demo host: read the book and the deals, and close one named position. It cannot open anything.
export function makeCtraderDemoKeeper({WS=globalThis.WebSocket,env,readGrant,clock=Date.now}){
  return async ({key,accountId})=>{
    if(!keyOk(key)||typeof accountId!=='string'||String(id(accountId))!==accountId)throw Error('selected demo account required');
    const secrets=await readGrant({key,accountId,kind:'demo'});
    if(!grantOk(secrets,accountId,clock()))throw Error('demo trading grant missing');
    const field={ctidTraderAccountId:Number(accountId)}, conn=socket(WS,clock,null);
    const ask=async(t,p)=>{
      const out=(await conn.send(t,{...field,...p})).payload;
      if(id(out.ctidTraderAccountId)!==field.ctidTraderAccountId)throw Error('demo broker account mismatch');
      return out;
    };
    try{await signIn(conn,env,secrets,field.ctidTraderAccountId);}catch(e){conn.close();throw e;}
    return {
      async positions(){const b=await ask(PT.reconcile,{});if(b.position!==undefined&&!Array.isArray(b.position))throw Error('malformed demo book');return b.position||[];},
      async deals(from,to){
        const out=[];
        for(let a=from;a<to;a+=604800000){
          const r=await ask(PT.deals,{fromTimestamp:a,toTimestamp:Math.min(to,a+604800000),maxRows:1000});
          if(r.hasMore===true)throw Error('incomplete demo deal history');
          out.push(...(r.deal||[]));
        }
        return out;
      },
      // the kind of order that opened each position, for telling V3's own from another strategy's
      async openers(from,to){
        const r=await ask(PT.orders,{fromTimestamp:from,toTimestamp:to});
        if(r.order!==undefined&&!Array.isArray(r.order))throw Error('malformed demo orders');
        if(r.hasMore===true)throw Error('incomplete demo order history');
        return openersOf(r.order);
      },
      async close(positionId,volume){
        if(!id(positionId)||!positive(volume))throw Error('position to close not identified');
        const e=await ask(PT.close,{positionId:id(positionId),volume});
        if(!['ORDER_FILLED',3].includes(e.executionType))throw Error('close not confirmed');
      },
      end:()=>conn.close()};
  };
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
// readShared: does another of the owner's strategies trade this account? Then its positions and orders on V3's market do not stop V3
// (each bot knows its own, council/order-kind.mjs), except on an account that keeps one net position a market.
export function makeCtraderDemoTransport({WS=globalThis.WebSocket,env,readGrant,readContract,readShared=async()=>false,clock=Date.now}){
  if(![WS,readGrant,readContract,clock].every(f=>typeof f==='function')||
    !env?.CTRADER_CLIENT_ID||!env.CTRADER_CLIENT_SECRET)throw Error('demo transport dependencies unavailable');
  return async ({key,accountId,host,dispatchBy})=>{
    if(host!==DEMO_HOST||!keyOk(key)||typeof accountId!=='string'||String(id(accountId))!==accountId)
      throw Error('selected demo account required');
    const secrets=await readGrant({key,accountId,kind:'demo'});
    if(!grantOk(secrets,accountId,clock()))
      throw why('demo trading grant missing','no-trading-approval');
    const shared=await readShared({key,accountId})===true;
    const ctidTraderAccountId=Number(accountId), field={ctidTraderAccountId};
    const quotes=new Map(), watchers=new Map();
    let armedSymbol=null, verifiedSpec=null, lastSnapshot=null, dispatched=false, validated=false;
    const conn=socket(WS,clock,(p,now)=>{
      const symbol=id(p?.symbolId);let at=id(p?.timestamp);
      if(at>now&&at-now<=500)at=now;   // the broker's clock may run a little ahead of ours
      if(!symbol||id(p?.ctidTraderAccountId)!==ctidTraderAccountId||!watchers.has(symbol)||!positive(at)||at>now)return;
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
    // A conversion price only sizes the trade: up to ten minutes old is fine.
    function waitPrice(symbol,side){
      const get=()=>{const q=quotes.get(symbol)?.[side];return q&&clock()-q.at<=600000?q.n:null;};
      const p=get();
      if(p)return Promise.resolve(p);
      return new Promise(resolve=>{
        const done=v=>{clearTimeout(timer);watchers.set(symbol,null);resolve(v);};
        const timer=setTimeout(()=>done(null),1200);
        watchers.set(symbol,()=>{const v=get();if(v)done(v);});
      });
    }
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
      await signIn(conn,env,secrets,ctidTraderAccountId);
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
      const readMapping=async()=>mapping??=await Promise.all([fetchPayload(PT.symbols,field),fetchPayload(PT.assets,field)]);
      const find=(symbols,market)=>{const on=(symbols.symbol||[]).filter(x=>x.enabled!==false);
        for(const n of markets[market]){const hit=on.filter(x=>norm(x.symbolName)===n);if(hit.length)return hit;}return [];};
      const terms=new Map();
      const readTerms=async symbolId=>{
        if(!terms.has(symbolId))terms.set(symbolId,((await fetchPayload(PT.detail,{...field,symbolId:[symbolId]})).symbol||[]).find(x=>id(x.symbolId)===symbolId));
        return terms.get(symbolId);
      };
      // What one unit of the account's currency is worth in US dollars, from the broker's own conversion symbols (null: unknown).
      let usdRate=null;
      async function readRate(assets){
        const t=(await fetchPayload(PT.trader,field)).trader,list=assets.asset||[];
        if(shared&&isNetted(t))throw why('one net position a market: strategies cannot share it','netted-account');
        const from=list.find(a=>id(a.assetId)&&id(a.assetId)===id(t?.depositAssetId)),usd=list.find(a=>a.name==='USD');
        if(!from||!usd)return null;
        if(from.name==='USD')return 1;
        const path=(await fetchPayload(PT.convert,{...field,firstAssetId:from.assetId,lastAssetId:usd.assetId})).symbol||[];
        if(!path.length||path.length>4)return null;
        await Promise.all(path.map(x=>subscribe(id(x.symbolId))));
        let at=id(from.assetId),rate=1;
        for(const x of path){
          const forward=id(x.baseAssetId)===at;
          if(!forward&&id(x.quoteAssetId)!==at)return null;
          const p=await waitPrice(id(x.symbolId),forward?'bid':'ask');
          if(!p)return null;
          rate*=forward?p/1e5:1e5/p;at=id(forward?x.quoteAssetId:x.baseAssetId);
        }
        return at===id(usd.assetId)&&Number.isFinite(rate)&&rate>0?rate:null;
      }
      // Before the opening: names, contract sheets and prices of both markets, so that a signal needs only the last checks.
      async function warm(){
        const [symbols,assets]=await readMapping();
        const ids=Object.keys(markets).map(m=>find(symbols,m)).filter(x=>x.length===1).map(x=>id(x[0].symbolId));
        await Promise.all([...ids.flatMap(x=>[readTerms(x),subscribe(x)]),readRate(assets).then(r=>{usdRate=r;})]);
        return usdRate!==null&& ids.length===Object.keys(markets).length;
      }
      async function readSnapshot({account,market,host}={}){
        lastSnapshot=null; verifiedSpec=null;
        if(!wire.ready||dispatched||account!==accountId||host!==DEMO_HOST||!Object.hasOwn(markets,market))throw Error('wrong demo account or market');
        const [symbols,assets]=await readMapping();
        const available=find(symbols,market);
        const selected=available[0], symbolId=id(selected?.symbolId), name=norm(selected?.symbolName);
        if(available.length!==1||!symbolId||(armedSymbol&&armedSymbol!==symbolId))throw Error('ambiguous demo symbol');
        const c=await readContract({accountId,market,symbolId,name,terms:()=>readTerms(symbolId)});
        if(!validContract(c,{accountId,symbolId,name,at:clock()}))throw Error('broker contract needs verification');
        const [detail,trader,book]=await Promise.all([
          fetchPayload(PT.detail,{...field,symbolId:[symbolId]}),fetchPayload(PT.trader,field),
          fetchPayload(PT.reconcile,field),subscribe(symbolId)]);
        const reconciledAt=clock();
        const specs=(detail.symbol||[]).filter(x=>id(x.symbolId)===symbolId), s=specs[0], t=trader.trader;
        usdRate??=await readRate(assets);
        if(usdRate===null||specs.length!==1||!(freeOf(book,symbolId)||(shared&&!isNetted(t)))||id(t?.ctidTraderAccountId)!==ctidTraderAccountId||
           t.isLimitedRisk===true||!Number.isInteger(t.moneyDigits)||t.moneyDigits<0||t.moneyDigits>6||
           !(assets.asset||[]).some(a=>id(a.assetId)&&id(a.assetId)===id(selected.quoteAssetId)&&a.name==='USD')||
           ![0,'ENABLED'].includes(s.tradingMode)||s.guaranteedStopLoss===true||
           !['SYMBOL_DISTANCE_IN_POINTS',1].includes(s.distanceSetIn)||
           !['lotSize','minVolume','stepVolume','maxVolume','digits','slDistance','tpDistance'].every(k=>s[k]!=null&&Number(s[k])===c[k])||
           s.enableShortSelling!==c.shortSelling)throw Error('demo contract, currency or exposure changed');
        const balanceMicros=Math.floor(id(t.balance)*10**(6-t.moneyDigits)*usdRate);   // in US dollars, whatever the account's currency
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
      return {grant:{trade:true,demoOnly:true,accountId},wire,readSnapshot,warm,close:()=>conn.close()};
    }catch(e){conn.close();throw e;}
  };
}
