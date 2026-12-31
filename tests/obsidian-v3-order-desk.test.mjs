// Obsidian V3 from the job's message to the demo broker and back, offline: the real switch store, journal, transport, order desk
// and conversation, against a fake cTrader demo server and an in-memory database.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import Module,{createRequire} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
const require=createRequire(import.meta.url), load=Module._load;
Module._load=function(r,...x){return r==='@vercel/blob'?{list:async()=>({blobs:[]})}:load.call(this,r,...x);};
const link=require('../api/ctrader-link.js'), switches=require('../api/_xy-demo.js');
const {orderDesk,conversation,v3Feed}=await import('../cloudflare/src/obsidian-v3-feed.mjs');
const {readSignal,jobAlive,prepareStore,beat}=await import('../council/obsidian-v3-order-desk.mjs');
const job=await import('../council/obsidian-v3-demo-job.mjs');
Module._load=load;

const EDGE=1797811200000-1797811200000%300000, env={CTRADER_CLIENT_ID:'app-fixture',CTRADER_CLIENT_SECRET:'secret-fixture',CTRADER_LINK_KEY:'k'.repeat(40)};
const ACCOUNT='77', KEY=link._t.linkedKey(env,{id:ACCOUNT,live:false,demoEligible:true});
function d1(){
  const db=new DatabaseSync(':memory:');
  return {raw:db,prepare(sql){const st=db.prepare(sql);let args=[];
    return {bind(...a){args=a;return this;},async run(){return {meta:{changes:Number(st.run(...args).changes)}};},
      async first(){return st.get(...args)??null;},async all(){return {results:st.all(...args)};}};}};
}
const SYM={11:{name:'GBPUSD',digits:5,step:1000,price:1.25},7:{name:'XAUUSD',digits:2,step:100,price:4000},9:{name:'NAS100',digits:1,step:10,price:25000}};
// The demo server: one account, both markets, stop and target set from the fill.
function broker(o={}){
  const b={now:EDGE-3000,book:[],deals:[],orders:[],closes:[],hosts:[],next:500};
  b.WS=class{
    constructor(h){b.hosts.push(h);queueMicrotask(()=>this.onopen?.());}
    close(){this.onclose?.();}
    emit(m){this.onmessage?.({data:JSON.stringify(m)});}
    send(text){
      const {payloadType:t,payload:p,clientMsgId}=JSON.parse(text),me={ctidTraderAccountId:77};
      const say=(payloadType,payload)=>this.emit({payloadType,payload,clientMsgId});
      queueMicrotask(()=>{
        if(t===2100)say(2101,{});
        if(t===2149)say(2150,{permissionScope:'SCOPE_TRADE',ctidTraderAccount:o.accounts??[{...me,isLive:false}]});
        if(t===2102)say(2103,me);
        if(t===2114)say(2115,{...me,symbol:Object.entries(SYM).map(([i,s])=>({symbolId:+i,symbolName:o.names?.[i]??s.name,quoteAssetId:1,enabled:true}))});
        if(t===2112)say(2113,{...me,asset:[{assetId:1,name:'USD'},{assetId:2,name:'GBP'}]});
        if(t===2116)say(2117,{...me,symbol:p.symbolId.map(i=>({symbolId:i,tradingMode:'ENABLED',distanceSetIn:'SYMBOL_DISTANCE_IN_POINTS',
          enableShortSelling:true,lotSize:10000,minVolume:SYM[i].step,stepVolume:SYM[i].step,maxVolume:1000000,digits:SYM[i].digits,slDistance:0,tpDistance:0}))});
        if(t===2121)say(2122,{...me,trader:{...me,balance:o.balance??1000000,moneyDigits:2,depositAssetId:o.gbp?2:1,...(o.netted?{accountType:'NETTED'}:{})}});
        if(t===2118)say(2119,{...me,symbol:[{symbolId:11,symbolName:'GBPUSD',baseAssetId:2,quoteAssetId:1}]});
        if(t===2124)say(2125,{...me,...(b.book.length?{position:b.book}:{})});
        if(t===2127){say(2128,me);b.quote=()=>{const s=SYM[p.symbolId[0]];this.emit({payloadType:2131,payload:{...me,symbolId:p.symbolId[0],timestamp:b.now+(o.ahead||0),bid:Math.round(s.price*1e5),ask:Math.round((s.price+0.2)*1e5)}});};
          b.quotes=(b.quotes||[]).concat(b.quote);b.quote();}
        if(t===2106){
          b.orders.push(p);
          if(o.reject){say(2132,{...me,errorCode:'X'});return;}
          const s=SYM[p.symbolId],d=p.tradeSide===1?1:-1,fill=+(s.price+(d>0?0.2:0)).toFixed(s.digits),px=r=>+(fill+r/1e5).toFixed(s.digits);
          const pos={positionId:++b.next,price:fill,stopLoss:o.noStop?undefined:px(-d*p.relativeStopLoss),takeProfit:px(d*p.relativeTakeProfit),
            tradeData:{symbolId:p.symbolId,tradeSide:p.tradeSide,volume:p.volume,openTimestamp:b.now}};
          b.book.push(pos);b.deals.push({dealId:b.next,positionId:pos.positionId,symbolId:p.symbolId,tradeSide:p.tradeSide,filledVolume:p.volume,volume:p.volume});
          if(o.silent)return;
          say(2126,{...me,executionType:2});say(2126,{...me,executionType:3,position:pos});
        }
        if(t===2175)say(2176,{...me,order:b.history||[],hasMore:false});
        if(t===2133)say(2134,{...me,deal:b.deals,hasMore:false});
        if(t===2111){b.closes.push(p);b.end(p.positionId);say(2126,{...me,executionType:2});say(2126,{...me,executionType:3});}
      });
    }
  };
  b.end=(id,profit=-2500)=>{const x=b.book.find(q=>q.positionId===id);b.book=b.book.filter(q=>q!==x);
    b.deals.push({dealId:++b.next,positionId:id,symbolId:x.tradeData.symbolId,tradeSide:3-x.tradeData.tradeSide,filledVolume:x.tradeData.volume,closePositionDetail:{grossProfit:profit,swap:0,commission:-100,moneyDigits:2}});};
  b.tick=()=>{for(const q of b.quotes||[])q();};
  return b;
}
async function setup(o={}){
  const db=d1(),b=broker(o),said=[];
  const box=link._t.seal(env,{accessToken:'demo-fixture',exp:EDGE+86400000*(o.grantDays??30),scope:'trade',demoOnly:o.demoOnly??true});
  const desk=orderDesk({db,env,WS:b.WS,clock:()=>b.now,backend:{get:async()=>({box})}});
  await switches.ensure(db);
  const turn=async(on,now=EDGE-600000)=>switches.setAccount(db,{plan:o.plan||'x',key:KEY,kind:'demo',accountId:ACCOUNT,enabled:on,epoch:(await switches.state(db)).epoch,riskBps:25,now});
  if(o.on!==false)await turn(true);
  const talk=()=>conversation({desk,db,send:m=>said.push(m),clock:()=>b.now});
  return {db,b,desk,said,turn,talk,last:()=>said.at(-1)};
}
const sig=(o={},edge=EDGE)=>({t:'signal',until:edge+6*3600000,...o.top,signal:{revision:'043c34464cc5',origin:'verified-incremental',id:'obsidian-g1-b1234567890',kind:'market',
  createdAt:edge,expiresAt:edge+20000,market:'xau',side:'buy',entry:4000100000,stop:3990100000,target:4060100000,...o.signal}});
async function run(f,m=sig(),edge=EDGE){
  const t=f.talk();f.b.now=edge-3000;await t.message(JSON.stringify({t:'open',boundary:edge}));const ready=f.last();
  f.b.now=edge+3000;f.b.tick();await t.message(JSON.stringify(m));return {t,ready,result:f.last()};
}

test('a signal becomes one demo order with its stop and target on it, no marks, at 0.25 % risk',async()=>{
  const f=await setup(),{ready,result,t}=await run(f);
  assert.deepEqual(ready,{t:'ready',accounts:1,ready:1,reasons:[]});
  assert.deepEqual(result,{t:'result',results:[{state:'confirmed',reason:null,ms:{price:null,decided:null,received:3000,sent:3000,filled:3000}}]});
  assert.equal(f.b.orders.length,1);
  const o=f.b.orders[0];
  assert.deepEqual(Object.keys(o).sort(),['baseSlippagePrice','ctidTraderAccountId','orderType','relativeStopLoss','relativeTakeProfit','slippageInPoints','symbolId','timeInForce','tradeSide','volume']);
  assert.equal(o.relativeStopLoss,1000000);assert.equal(o.relativeTakeProfit,6000000);
  assert.equal(o.volume,200);   // 10 000 USD at 0.25 % = 25 USD; one ounce loses 10 USD to the stop: two ounces
  assert.ok(f.b.hosts.every(h=>h==='wss://demo.ctraderapi.com:5036'));
  await t.message('{"t":"keep"}');assert.deepEqual(f.last(),{t:'kept',open:1,closed:0,unfilled:0,failed:0});
  f.b.end(f.b.book[0].positionId);
  await f.desk.keep();
  assert.deepEqual({...f.db.raw.prepare('SELECT why,net FROM obsidian_v3_demo_settled').get()},{why:'closed',net:-26});
  assert.deepEqual(await f.desk.keep(),{open:0,closed:0,unfilled:0,failed:0});
});
test('Nasdaq uses that account\'s own price step and size',async()=>{
  const f=await setup(),{result}=await run(f,sig({signal:{id:'nas100:obsidian-l8-s1234567890',market:'nas100',side:'sell',entry:25000000000,stop:25050000000,target:24800000000}}));
  assert.equal(result.results[0].state,'confirmed');
  assert.deepEqual([f.b.orders[0].relativeStopLoss,f.b.orders[0].volume,f.b.orders[0].tradeSide],[5000000,50,2]);
});
test('off, Stop All, a live account chosen, or an ended grant: no order',async()=>{
  const off=await setup({on:false});assert.deepEqual((await run(off)).result.results,[]);assert.equal(off.b.orders.length,0);
  const stop=await setup();const t=stop.talk();await t.message(JSON.stringify({t:'open',boundary:EDGE}));
  await switches.stopAll(stop.db);stop.b.now=EDGE+3000;stop.b.tick();await t.message(JSON.stringify(sig()));
  assert.equal(stop.last().results[0].state,'blocked');assert.equal(stop.b.orders.length,0);
  for(const o of [{accounts:[{ctidTraderAccountId:77,isLive:true}]},{grantDays:-1}]){
    const f=await setup(o),{ready,result}=await run(f);
    assert.equal(ready.ready,0);assert.equal(result.results[0].reason,'demo-connection-unavailable');assert.equal(f.b.orders.length,0);
  }
});
test('any demo account: live ones beside it, another currency, other names, other trades open',async()=>{
  for(const o of [{accounts:[{ctidTraderAccountId:77,isLive:false},{ctidTraderAccountId:78,isLive:true}],demoOnly:false},{names:{7:'GOLD',9:'US100.cash'}}]){
    const f=await setup(o);assert.equal((await run(f)).result.results[0].state,'confirmed');assert.equal(f.b.orders[0].ctidTraderAccountId,77);
  }
  const g=await setup({gbp:true});assert.equal((await run(g)).result.results[0].state,'confirmed');
  assert.equal(g.b.orders[0].volume,300);   // 10 000 GBP = 12 500 USD: 31.25 USD at risk, three ounces
  const other=(symbolId)=>({positionId:3,price:1,stopLoss:1,tradeData:{symbolId,tradeSide:1,volume:100,openTimestamp:EDGE-9e6}});
  const h=await setup();h.b.book=[other(9)];assert.equal((await run(h)).result.results[0].state,'confirmed');assert.equal(h.b.book.length,2);
  const k=await setup();k.b.book=[other(7)];assert.equal((await run(k)).result.results[0].state,'blocked');assert.equal(k.b.orders.length,0);
  await h.desk.keep();assert.equal(h.b.closes.length,0);   // never touches a trade that is not its own
});
test('switched off while the order is being prepared: the last check stops it',async()=>{
  const f=await setup();const t=f.talk();await t.message(JSON.stringify({t:'open',boundary:EDGE}));
  f.b.now=EDGE+3000;f.b.tick();const p=t.message(JSON.stringify(sig()));
  await switches.stopAll(f.db);await p;
  assert.equal(f.b.orders.length,0);
});
test('the same signal twice, an open trade, or too little time: never a second order',async()=>{
  const f=await setup();await run(f);await run(f);assert.equal(f.b.orders.length,1);
  f.b.end(f.b.book[0].positionId);await run(f);assert.equal(f.b.orders.length,1);
  const late=await setup();const t=late.talk();await t.message(JSON.stringify({t:'open',boundary:EDGE}));
  late.b.now=EDGE+14100;late.b.tick();await t.message(JSON.stringify(sig()));
  assert.equal(late.last().results[0].reason,'broker-confirmation-window-too-short');assert.equal(late.b.orders.length,0);
});
test('a malformed or out-of-time signal is refused before the broker',()=>{
  const now=EDGE+3000;assert.ok(readSignal(sig(),now));
  for(const m of [sig({signal:{stop:4001100000}}),sig({signal:{target:3999100000}}),sig({signal:{stop:1}}),sig({signal:{market:'btc'}}),
    sig({top:{until:null}}),sig({top:{until:EDGE-1}}),sig({signal:{revision:'x'}}),sig({},EDGE-300000),{},null])assert.equal(readSignal(m,now),null);
});
test('time limit reached: the position is closed; no stop on it: closed at once',async()=>{
  const f=await setup();await run(f);
  f.b.now=EDGE+6*3600000-1000;assert.equal((await f.desk.keep()).open,1);assert.equal(f.b.closes.length,0);
  await f.turn(false);   // also with the switch off
  f.b.now+=2000;assert.equal((await f.desk.keep()).closed,1);assert.equal(f.b.closes.length,1);assert.equal(f.b.book.length,0);
  const g=await setup({noStop:true}),{result}=await run(g);
  assert.equal(result.results[0].state,'unconfirmed');await g.desk.keep();assert.equal(g.b.closes.length,1);assert.equal(g.b.book.length,0);
});
test('an order with a lost answer is found at the broker, never sent again; a refused one frees the account',async()=>{
  const silent=await setup({silent:true});const s=silent.talk();await s.message(JSON.stringify({t:'open',boundary:EDGE}));silent.b.now=EDGE+3000;silent.b.tick();
  await s.message(JSON.stringify(sig()));
  assert.equal(silent.last().results[0].state,'unconfirmed');
  assert.equal((await silent.desk.keep()).open,1);
  assert.equal(silent.db.raw.prepare('SELECT state FROM obsidian_v3_demo_journal').get().state,'confirmed');
  const no=await setup({reject:true}),{result}=await run(no);
  assert.equal(result.results[0].state,'unconfirmed');
  no.b.now=EDGE+70000;assert.equal((await no.desk.keep()).unfilled,1);
  const next=EDGE+300000;await run(no,sig({signal:{id:'obsidian-g1-b1234567891'}},next),next);assert.equal(no.b.orders.length,2);
});
test('a broker clock slightly ahead of ours does not lose the price',async()=>{
  const f=await setup({ahead:200});assert.equal((await run(f)).result.results[0].state,'confirmed');
});
test('the job is alive only while it reports, and its line needs the shared key and no browser',async()=>{
  const db=d1();assert.equal(await jobAlive(db,EDGE),false);await prepareStore(db);await beat(db,'running',EDGE);
  assert.equal(await jobAlive(db,EDGE+400000),true);assert.equal(await jobAlive(db,EDGE+430000),false);
  const ask=h=>v3Feed(new Request('https://x/api/obsidian-v3-feed',{headers:h}),{...env,STORE_DB:db},async h=>h==='Bearer good');
  assert.equal((await ask({})).status,403);assert.equal((await ask({authorization:'Bearer bad'})).status,403);assert.equal((await ask({authorization:'Bearer good',origin:'https://x'})).status,403);
  assert.equal((await ask({authorization:'Bearer good'})).status,200);
});
test('the job sends a signal once, at its own opening, and only states come back',async()=>{
  const asked=[];let now=EDGE-3000;
  const l=job.siteLink({clock:()=>now,line:()=>({ask:async m=>{asked.push(m);return m.t==='open'?{t:'ready',accounts:1,ready:1,reasons:[]}:m.t==='signal'?{t:'result',results:[{state:'confirmed',reason:null}]}:{t:'kept',open:1,closed:0,unfilled:0,failed:0};},close(){}})});
  l.preconnect();now=EDGE+3000;
  const m=sig(),out=await l.deliver({edge:EDGE,result:{state:'candidate',signal:m.signal,until:m.until}});
  assert.deepEqual(asked.map(x=>x.t),['open','signal','keep']);assert.equal(asked[0].boundary,EDGE);
  assert.deepEqual(out,{site:'connected',accounts:1,ready:1,results:[{state:'confirmed',reason:null}],kept:[1,0,0,0]});
  assert.deepEqual(await l.deliver({edge:EDGE+300000,result:{state:'candidate',signal:m.signal}}),{site:'not-connected'});
  assert.equal(asked.length,3);
});
test('how fast each order left is kept for the page, measured from the first price',async()=>{
  const f=await setup(),{t}=await run(f,{...sig(),priceMs:2500,decidedMs:2900});
  await t.message('{"t":"keep"}');
  const {readRecord}=await import('../council/obsidian-v3-record.mjs');
  const row=(await readRecord(f.db)).rows[0];
  assert.deepEqual([row.sentMs,row.filledMs,row.fromPrice],[500,500,true]);
});
// Several strategies on one demo account (22 Dec 2026, owner: "and V3 and Original together")
const S2=await import('../api/_obsidian-original-switches.js').then(m=>m.default);
const pos=(id,volume,at=EDGE+9000)=>({positionId:id,price:4000,stopLoss:3990,tradeData:{symbolId:7,tradeSide:1,volume,openTimestamp:at}});
test('another strategy of the owner holds or waits on the same market: V3 trades beside it, never on a net account or beside a stranger',async()=>{
  for(const [book,o,state] of [[S2,{},'confirmed'],[S2.breakouts,{},'confirmed'],[S2,{netted:true},'blocked'],[null,{},'blocked']]){
    const f=await setup(o);if(book)await book.set(f.db,{key:KEY,accountId:ACCOUNT,enabled:true,now:EDGE-1e6});
    f.b.book=[pos(3,100,EDGE-9e6)];const {result}=await run(f);assert.equal(result.results[0].state,state);
    f.b.history=[{positionId:3,orderType:'MARKET'}];await f.desk.keep();assert.ok(f.b.book.some(p=>p.positionId===3)&&!f.b.closes.length,'the other one is never touched');
  }
});
test('a lost answer beside the very same trade of another strategy: V3 takes only the one its own kind of order opened',async()=>{
  for(const kinds of [['MARKET_RANGE','MARKET'],[5,1],[5,3]]){
    const f=await setup({silent:true});await S2.set(f.db,{key:KEY,accountId:ACCOUNT,enabled:true,now:EDGE-1e6});await run(f);
    const mine=f.b.book[0];f.b.book.push({...mine,positionId:900});f.b.deals.push({...f.b.deals[0],positionId:900,dealId:900});
    f.b.history=[{positionId:mine.positionId,orderType:kinds[0]},{positionId:900,orderType:kinds[1]}];f.b.now=EDGE+90000;await f.desk.keep();
    const j=f.db.raw.prepare('SELECT state,position_id FROM obsidian_v3_demo_journal').get();assert.equal(j.position_id,String(mine.positionId));
  }
  // V3's own order never filled, only the other strategy's: not adopted, and not called unfilled for a day
  const g=await setup({silent:true});await run(g);g.b.history=[{positionId:g.b.book[0].positionId,orderType:1}];g.b.now=EDGE+90000;assert.equal((await g.desk.keep()).failed,1);
  g.b.now=EDGE+86400000+90000;assert.equal((await g.desk.keep()).unfilled,1);assert.equal(g.b.closes.length,0);
});
test('past the owner\'s daily loss limit: no order that day, and one again the next',async()=>{
  const guard=require('../api/_bot-guard.js'),f=await setup(),at=EDGE+36e5;await guard.ensure(f.db);
  const hold=day=>f.db.raw.prepare('INSERT OR REPLACE INTO guard_held VALUES (?,?,?,?,?)').run(KEY,ACCOUNT,day,310,EDGE);
  hold(new Date(EDGE).toISOString().slice(0,10));assert.equal((await run(f,sig({},at),at)).result.results[0].reason,'daily-loss-limit');assert.equal(f.b.orders.length,0);
  const n=await setup();await guard.ensure(n.db);n.db.raw.prepare('INSERT INTO guard_held VALUES (?,?,?,?,?)').run(KEY,ACCOUNT,new Date(EDGE-864e5).toISOString().slice(0,10),310,EDGE-864e5);
  assert.equal((await run(n,sig({},at),at)).result.results[0].state,'confirmed');
});
test('Y takes only protected Nasdaq L8, applies the Y bracket and holds at most five days',async()=>{
  const f=await setup({plan:'y'});
  const m=sig({signal:{id:'nas100:obsidian-l8-s1234567890',market:'nas100',side:'sell',entry:25000000000,stop:25050000000,target:24800000000}});
  const r=await run(f,m);
  assert.equal(r.result.results[0].state,'confirmed');
  const o=f.b.orders[0];
  assert.equal(o.relativeTakeProfit,7*o.relativeStopLoss);
  const intent=JSON.parse(f.db.raw.prepare('SELECT intent_json FROM obsidian_v3_demo_journal').get().intent_json);
  assert.equal(intent.until,EDGE+432000000);assert.equal(intent.plan,'y');
  const g=await setup({plan:'y'});await run(g);assert.equal(g.b.orders.length,0);
  const h=await setup();await run(h,sig({signal:{id:'obsidian-g3-b1234567890'}}));assert.equal(h.b.orders.length,0);
});
test('existing V3 permission is ignored, independent risk and switches survive changes',async()=>{
  const f=await setup({on:false}),db=f.db,old=require('../api/_obsidian-v3-switches.js');
  const a={key:KEY,kind:'demo',accountId:ACCOUNT,enabled:true,epoch:0,riskBps:15,now:EDGE-600000};
  await old.setAccount(db,a);
  assert.equal((await switches.state(db)).enabled.length,0);
  await switches.setAccount(db,{...a,plan:'x'});
  await switches.setAccount(db,{...a,plan:'y',epoch:1,riskBps:40});
  assert.equal((await switches.readArm(db,a,'x')).riskBps,15);
  assert.equal((await switches.readArm(db,a,'y')).riskBps,40);
  await switches.setAccount(db,{...a,plan:'x',enabled:false,epoch:2});
  assert.equal((await switches.readArm(db,a,'x')).armed,false);
  assert.equal((await switches.readArm(db,a,'y')).armed,true);
  await switches.stopAll(db);assert.equal((await switches.readArm(db,a,'y')).armed,false);
});

test('two demo accounts keep distinct X and Y settings through risk edits',async()=>{
  const f=await setup({on:false}),db=f.db;
  const a={key:KEY,kind:'demo',accountId:ACCOUNT,enabled:true,epoch:0,riskBps:15,now:EDGE-600000,plan:'x'};
  const b={...a,key:'Z'.repeat(43),accountId:'94',riskBps:45,plan:'y',epoch:1};
  await switches.setAccount(db,a);await switches.setAccount(db,b);
  await switches.setRisk(db,{key:KEY,plan:'x',riskBps:30,epoch:2});
  assert.equal((await switches.readArm(db,a,'x')).riskBps,30);
  assert.equal((await switches.readArm(db,b,'y')).riskBps,45);
  assert.equal((await switches.readArm(db,a,'y')).armed,false);
  assert.equal((await switches.readArm(db,b,'x')).armed,false);
  assert.equal(await switches.setAccount(db,{...b,enabled:false}),null);
  await assert.rejects(switches.setAccount(db,{...b,kind:'live',epoch:3}));
  await assert.rejects(switches.setRisk(db,{key:KEY,plan:'x',riskBps:51,epoch:3}));
});
