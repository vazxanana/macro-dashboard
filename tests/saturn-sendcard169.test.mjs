import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';

// Capture the private review instead of mounting the trusted browser UI.
const source=readFileSync(new URL('../assets/cp-trade.js',import.meta.url),'utf8')
  .replace('if (review) return attachDemoReview(outcome,review);','if (review) return captureReview(outcome,review);');
const draft={action:'draft',market:'nq',side:'buy',kind:'market',stop:90,target:120,lots:0.25};
const preview={action:'preview',market:'nq'};
const key='a'.repeat(43),other='b'.repeat(43);
const account={key,kind:'demo',on:true,tail:'1234',riskBps:25,dayBps:300};
const plan={key,ok:true,lots:0.25,risk:3,ccy:'USD',price:100,stop:90,target:120};
const yes=()=>true;

async function fixture(change=()=>{},order=draft){
  const noop=()=>{},sent=[],cell={token:1,i:0};
  function element(){
    const children=new Map();
    const node={dataset:{},style:{},classList:{toggle:noop},hidden:false,innerHTML:'',
      append:noop,prepend:noop,contains:()=>false,focus:noop,addEventListener:noop,setAttribute:noop,removeAttribute:noop,
      scrollIntoView:noop,querySelector(q){
        if(q==='input:focus'||q==='.ct-plan')return null;
        if(!children.has(q))children.set(q,element());
        return children.get(q);
      }};
    return node;
  }
  const state={now:100000,key:'nq',px:100,current:true,cell,sent,
    settings:{state:'ok',settingsVersion:'v'.repeat(22),master:null,
      limits:{risk:{min:5,max:100},day:{min:50,max:1000},accounts:12},accounts:[{...account}]},
    reply:{state:'ok',ticket:'private-ticket',plans:[{...plan}]},
    result:{state:'ok',results:[{key,state:'open',lots:.25,risk:3,ccy:'USD'}]}};
  const guard={current:yes,reviewCurrent:()=>state.current};
  change(state,guard);
  const document={hidden:false,createElement:()=>({...element(),lastElementChild:element()}),
    body:element(),documentElement:element(),querySelector:()=>null,getElementById:q=>q==='cp-grid'?document.body:null,addEventListener:noop};
  const window={navigator:{onLine:true},addEventListener:noop};
  runInNewContext(source,{window,document,AbortController,Date:{now:()=>state.now},
    captureReview:(outcome,review)=>{state.review=review;return outcome;},
    setInterval:noop,clearInterval:noop,setTimeout:state.schedule||noop,clearTimeout:state.unschedule||noop,
    getComputedStyle:()=>({getPropertyValue:()=>''}),fetch:async(url,init)=>{
      const body=JSON.parse(init.body);
      const ok=data=>({ok:true,json:async()=>data});
      switch(body.action){
        case 'chart-accounts':return ok(state.settings);
        case 'account-prefs':return ok({accounts:[]});
        case 'chart-book':return ok(state.book||{trades:[],done:[],bad:[]});
        case 'chart-preview':return ok(state.reply);
        case 'chart-send':
          sent.push(body);
          if(state.pendingSend)await state.pendingSend;
          if(state.thrown)throw Error('Lost connection');
          return ok(state.result);
        default:return new Promise(()=>{});
      }
    }});
  const api=window.CPTrade;
  api.mount({S:{act:0,cells:[{get k(){return state.key;}}]},C:{BY:{nq:{dec:2},eth:{dec:2}},fmtPx:v=>String(v),labelOf:k=>k},
    act:()=>cell,shown:()=>[{close:state.px}],cells:()=>[]});
  state.request=cmd=>api.saturn(cmd,guard);
  assert.equal((await state.request(order)).ok,true);
  await new Promise(setImmediate);
  state.outcome=await state.request(preview);
  return state;
}

test('review includes the checked order and account, consumes the signed ticket once',async()=>{
  const {outcome,review,sent}=await fixture();
  assert.equal(outcome.ok,true,outcome.text);
  assert.equal(review.valid(),true);
  assert.match(review.title,/buy nq.*market/i);
  assert.match(review.lines.join(' '),/Stop 90.*Target 120.*1234.*0.25 lots at 100.*risk \$3.00/);
  assert.doesNotMatch(JSON.stringify([outcome,review]),/private-ticket/);
  assert.equal(outcome.execute,undefined);
  assert.match(await review.execute(()=>false),/Nothing sent/);
  let gate=0;
  assert.match(await review.execute(()=>++gate===1),/Nothing sent/);
  assert.equal(sent.length,0);
  const answers=await Promise.all([review.execute(yes),review.execute(yes)]);
  assert.match(answers[0],/Open 1/);
  assert.match(answers[1],/Nothing sent/);
  assert.deepEqual(sent,[{action:'chart-send',ticket:'private-ticket'}]);
  assert.equal(review.valid(),false);
});

test('pending orders display exact entries and expire if the order type changes',async()=>{
  for(const [kind,entry] of [['limit',95],['stop',105]]){
    const s=await fixture(s=>{s.reply.plans[0].price=entry;},{...draft,kind,entry});
    assert.ok(s.review.title.includes(kind));
    assert.ok(s.review.lines[0].includes('Entry '+entry));
    assert.equal(s.review.valid(),true);
    s.px=kind==='limit'?94:106;
    assert.match(await s.review.execute(yes),/Nothing sent/);
    assert.equal(s.sent.length,0);
  }
});

test('unverified accounts, malformed estimates and unguarded previews get no review',async()=>{
  for(const change of [
    (s,g)=>delete g.reviewCurrent,
    s=>s.settings.accounts=[],
    s=>s.settings.accounts[0].kind='live',
    s=>s.settings.accounts[0].on=false,
    s=>s.settings.accounts.push({...account}),
    s=>s.reply.plans.push({...plan}),
    s=>s.reply.plans[0].risk=-1,
    s=>s.reply.plans[0].key=other,
  ]){
    const s=await fixture(change);
    assert.equal(s.review,undefined,String(change));
    assert.equal(s.sent.length,0);
  }
});

test('review expires on chart, account, draft, conversation, time or preview changes',async()=>{
  for(const change of [
    s=>s.key='eth',s=>s.cell.token++,s=>s.current=false,s=>s.now+=55000,
    s=>s.settings.accounts[0].kind='live',s=>s.settings.accounts[0].riskBps++,
    s=>s.reply.plans[0].lots++,s=>s.request({action:'adjust',market:'nq',stop:89}),s=>s.request(preview)
  ]){
    const s=await fixture(),old=s.review;
    assert.equal(old.valid(),true);
    await change(s);
    assert.equal(old.valid(),false,String(change));
    assert.match(await old.execute(yes),/Nothing sent/);
    assert.equal(s.sent.length,0);
  }
});

test('partial, missing and unknown results never trigger automatic resends',async()=>{
  for(const [extra,pattern] of [[[],/Open 1.*Not confirmed 1/],[[{key:other,state:'refused'}],/Open 1.*Refused 1/],
    [[{key:other,state:'unclear'}],/Open 1.*Not confirmed 1/],[[{key,state:'open'}],/not confirmed/i],[null,/not confirmed/i]]){
    const s=await fixture(s=>{
      s.settings.accounts.push({...account,key:other,tail:'5678'});
      s.reply.plans.push({...plan,key:other});
      if(extra)s.result.results.push(...extra);else s.thrown=true;
    });
    assert.match(await s.review.execute(yes),pattern);
    assert.match(await s.review.execute(yes),/Nothing sent/);
    assert.equal(s.sent.length,1);
  }
});

test('a stalled submission times out once and a late broker reply cannot overwrite a fresh ticket',async()=>{
  const timers=new Set();
  let release;
  const s=await fixture(state=>{
    state.schedule=(fn,ms)=>{
      const timer={fn,ms};
      timers.add(timer);
      return timer;
    };
    state.unschedule=timer=>timers.delete(timer);
    // Model an unresponsive transport that ignores cancellation.
    state.pendingSend=new Promise(resolve=>{release=resolve;});
  });
  const original=s.review;
  const result=original.execute(yes);
  await new Promise(setImmediate);
  assert.equal(s.sent.length,1);
  const deadlines=[...timers].filter(t=>t.ms===20000);
  assert.equal(deadlines.length,1);
  assert.match(await original.execute(yes),/Nothing sent/);
  s.now+=20000;
  timers.delete(deadlines[0]);
  deadlines[0].fn();
  const receipt=await result;
  assert.match(receipt,/timed out/i);
  assert.match(receipt,/may still/i);
  assert.match(receipt,/check open/i);
  assert.doesNotMatch(receipt,/nothing sent|open 1|private-ticket/i);
  assert.equal(original.valid(),false);
  assert.match(await original.execute(yes),/Nothing sent/);
  assert.equal(s.sent.length,1);

  s.reply={...s.reply,ticket:'new-private-ticket'};
  assert.ok((await s.request(draft)).ok);
  assert.ok((await s.request(preview)).ok);
  const fresh=s.review;
  assert.notEqual(fresh,original);
  assert.equal(fresh.valid(),true);
  release();
  await new Promise(setImmediate);
  assert.equal(fresh.valid(),true);
  assert.equal(original.valid(),false);
  assert.equal(s.sent.length,1);
  assert.match(await fresh.execute(yes),/Open 1/);
  assert.deepEqual(s.sent.map(v=>v.ticket),['private-ticket','new-private-ticket']);
  assert.equal([...timers].some(t=>t.ms===20000),false);
});

test('lost send checks the exact order id, never a similar position or a signed ticket',async()=>{
 const reviewId='X'.repeat(16);
 const s=await fixture(state=>{
  state.thrown=true;
  state.reply.reviewId=reviewId;
  state.book={checkedGroups:true,incomplete:false,bad:[],done:[],trades:[]};
 });
 const r=s.review;
 assert.equal(r.canCheck(),false);
 await r.execute(yes);
 assert.ok(r.canCheck());
 const t={ticket:'Y'.repeat(16),market:'nq',side:'buy',copies:[{key,state:'open',lots:.25,price:100,stop:90,target:120}]};
 s.book.trades.push(t);
 assert.match(await r.check(yes),/Not listed/);
 t.ticket=reviewId;
 const result=await r.check(yes);
 assert.match(result,/Open.*0.25 lots.*Stop 90/);
 assert.doesNotMatch(result,/private-ticket|X{16}|a{43}/);
 assert.equal(s.sent.length,1);
 s.current=false;
 assert.equal(r.canCheck(),false);
});
test('an older preview without an order id offers no lookup on connection loss',async()=>{
 const s=await fixture(state=>state.thrown=true);
 await s.review.execute(yes);
 assert.equal(s.review.canCheck(),false);
});
