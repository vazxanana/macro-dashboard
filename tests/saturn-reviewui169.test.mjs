import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const src=readFileSync(new URL('../assets/cp-trade.js',import.meta.url),'utf8');
const start=src.indexOf('  function attachDemoReview(');
function node(){
  return {dataset:{},style:{},children:[],isConnected:true,matches:()=>true,getClientRects:()=>[{}],
    setAttribute(){},append(child){child.parentElement=this;this.children.push(child);this.lastElementChild=child},
    addEventListener(k,fn){this[k]=fn},remove(){this.isConnected=false;this.parentElement=null}};
}
function setup(reviewOptions=()=>({})){
  const state={calls:0,current:true,valid:true};
  const attach=runInNewContext(src.slice(start,src.indexOf('  async function saturn(',start))+';attachDemoReview',{
    document:{createElement:node,hidden:false},setInterval(fn){state.tick=fn;return 1},clearInterval(){},
    setTimeout(fn){state.slow=fn;return 2},clearTimeout(){}
  });
  const row=node(),log=node();log.append(row);
  const out=attach({ok:true},{title:'Demo',lines:['Test account'],button:'Send',valid:()=>state.valid,
    execute:async live=>{assert.ok(live());state.calls++;if(state.error)throw Error();return 'Received'},
    ...reviewOptions(state,attach)});
  assert.equal(JSON.stringify(out),'{"ok":true}');
  assert.ok(out.mountDemoReview(row,()=>state.current));
  assert.equal(out.mountDemoReview(row,()=>true),false);
  const card=row.lastElementChild,[confirm,dismiss]=card.lastElementChild.children;
  return Object.assign(state,{row,log,card,dismiss,status:card.children.at(-2),
    click:(isTrusted=true)=>confirm.click({currentTarget:confirm,isTrusted})});
}
test('only a single trusted confirmation can submit',async()=>{
  const s=setup();await s.click(false);assert.equal(s.calls,0);
  await Promise.all([s.click(),s.click()]);assert.equal(s.calls,1);
  assert.equal(s.status.textContent,'Received');assert.equal(s.card.dataset.demoReceipt,'true');
});
for(const [name,change] of Object.entries({
  dismissed:s=>s.dismiss.click(),expired:s=>{s.valid=false;s.tick()},changed:s=>s.current=false,
  detached:s=>s.row.remove(),edited:s=>s.card.children[1].textContent='Other',superseded:s=>s.log.append(node())
}))test(name+' review cannot submit',async()=>{
  const s=setup();change(s);await s.click();assert.equal(s.calls,0);
});
test('missing response stays unverified without retries',async()=>{
  const s=setup();s.error=true;await s.click();await s.click();
  assert.equal(s.calls,1);assert.match(s.status.textContent,/unverified/);
});

function runningGroup(){
  const s=setup(state=>({
    execute:(live,progress)=>new Promise(resolve=>{
      state.calls++;state.progress=progress;state.live=live;state.finish=resolve;
    }),
    stop:()=>{state.stops++;return true;},
    canRecover:()=>true
  }));
  s.stops=0;
  const actions=s.card.lastElementChild;
  assert.ok(!actions.children.some(b=>b.dataset.demoStop));
  s.pending=s.click();
  s.button=actions.children.find(b=>b.dataset.demoStop==='true');
  assert.equal(s.button.textContent,'Stop remaining');
  s.stop=(isTrusted=true,currentTarget=s.button)=>s.button.click({isTrusted,currentTarget});
  return s;
}
test('stop remaining keeps the in-flight request current and suppresses automatic recovery',async()=>{
  const s=runningGroup();
  const oldTimer=s.slow;
  s.progress('Ticket 1 of 3');
  oldTimer();
  assert.equal(s.status.textContent,'Ticket 1 of 3');
  s.slow();
  assert.match(s.status.textContent,/Ticket 1 of 3.*waiting/);
  s.progress('Ticket 2 of 3');
  assert.equal(s.status.textContent,'Ticket 2 of 3');
  s.stop(false);s.stop(true,node());assert.equal(s.stops,0);
  s.stop();s.stop();await s.click();
  assert.equal(s.stops,1);assert.equal(s.calls,1);assert.equal(s.live(),true);
  assert.equal(s.button.disabled,true);
  s.progress('Ticket 3 of 3');s.slow();
  assert.match(s.status.textContent,/already sent may still complete/);
  s.finish('Stopped after 2 tickets.');await s.pending;
  s.progress('late');s.slow();s.stop();
  assert.equal(s.status.textContent,'Stopped after 2 tickets.');
  assert.equal(s.stops,1);
  assert.ok(!s.card.children.some(b=>b.dataset.demoRecover));
});
test('stale, hidden and detached controls cannot stop a request',async()=>{
  for(const change of [s=>s.current=false,s=>s.log.append(node()),s=>s.button.remove(),
    s=>s.row.remove(),s=>s.card.getClientRects=()=>[],s=>s.button.getClientRects=()=>[]]){
    const s=runningGroup();change(s);s.stop();
    s.finish('Complete');await s.pending;s.stop();
    assert.equal(s.stops,0,String(change));
  }
});
test('without a stop callback the confirmation has no stop button',async()=>{
  const s=setup(),actions=s.card.lastElementChild;
  await s.click();
  assert.equal(actions.children.length,2);
});


const chat=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
function bulkConversation(command,options={}){
  const log=node(),messages=[],state={tickets:[],messages,log};
  const attach=runInNewContext(src.slice(start,src.indexOf('  async function saturn(',start))+';attachDemoReview',{
    document:{createElement:node,hidden:false},setInterval(){},clearInterval(){},setTimeout(){},clearTimeout(){}
  });
  const driver={saturnTrade:async()=>{
    const outcome={ok:true,text:'Review these demo tickets in Trade.',groupLabel:options.groupLabel};
    if(options.tradeOnly)return outcome;
    return attach(outcome,{
      title:'Demo group',lines:['Sensitive ticket 123','Sensitive ticket 456'],button:'Confirm group',valid:()=>true,
      execute:async live=>{
        for(const ticket of ['123','456']){
          await Promise.resolve();
          if(!live())return 'Stopped';
          state.tickets.push(ticket);
        }
        return 'Confirmed two demo tickets.';
      }
    });
  }};
  const env={window:{AureumPageCompanion:{pet:driver}},input:{value:''},panel:{hidden:false},log,
    clearRecovery(){},clearPageRun(){},localOnly:{checked:false},scrollLatest(){},status:{},stop:{},
    busy:false,disposed:false,identityReady:true,planning:null,AbortController,setTimeout,clearTimeout,
    working:b=>env.busy=b,
    message(...args){
      messages.push(args);
      const row=node();row.dataset.role=args[0];log.append(row);
    }};
  const section=(a,b)=>chat.slice(chat.indexOf(a),chat.indexOf(b,chat.indexOf(a)));
  runInNewContext(section(' let activeStop=null;',' function runChartTask(')+section(' async function tradeTurn(',' async function ask('),env);
  state.open=()=>env.tradeTurn(command,()=>false,false);
  state.env=env;
  return state;
}
test('group review names its scope, keeps the receipt private and stays current for all tickets',async()=>{
  for(const [mode,wording] of [['cancel','Cancel pending orders'],['positions','Close open positions'],['flatten','Close positions and cancel pending orders']]){
    for(const scope of ['chart','all']){
      const c=bulkConversation({action:'bulk',mode,scope});
      await c.open();
      const reply=c.messages.at(-1);
      assert.equal(reply[8].private,true);
      assert.ok(reply[1].startsWith(wording));
      for(const text of [reply[1],reply[7]])assert.ok(text.includes(scope==='all'?'across all markets':'on this chart'));
      const card=c.log.lastElementChild.lastElementChild;
      assert.equal(card.dataset.demoReview,'true');
      const confirm=card.lastElementChild.children[0];
      assert.deepEqual(c.tickets,[]);
      await confirm.click({currentTarget:confirm,isTrusted:true});
      assert.deepEqual(c.tickets,['123','456']);
      assert.equal(card.dataset.demoReceipt,'true');
      assert.equal(card.children.at(-2).textContent,'Confirmed two demo tickets.');
      assert.doesNotMatch(JSON.stringify(c.messages),/123|456|Confirmed two/);
    }
  }
});
test('busy chat, a new message or local mode invalidates a mounted group before confirmation',async()=>{
  for(const change of [c=>c.env.busy=true,c=>c.log.append(node()),c=>c.env.localOnly.checked=true]){
    const c=bulkConversation({action:'bulk',mode:'flatten',scope:'all'});
    await c.open();
    const card=c.log.lastElementChild.lastElementChild,confirm=card.lastElementChild.children[0];
    change(c);
    await confirm.click({currentTarget:confirm,isTrusted:true});
    assert.deepEqual(c.tickets,[]);
  }
});
test('panel-only reviews and unknown group scopes cannot mount chat actions',async()=>{
  for(const [mode,scope,tradeOnly] of [['cancel','chart',true],['unsupported','all',false],['positions','unknown',false]]){
    const c=bulkConversation({action:'bulk',mode,scope},{tradeOnly});
    await c.open();
    assert.equal(c.log.lastElementChild.children.length,0);
    assert.equal(c.messages.at(-1)[1],'Review these demo tickets in Trade.');
    assert.deepEqual(c.tickets,[]);
  }
});

test('filtered group review repeats the panel label in the private message and spoken prompt',async()=>{
  for(const [mode,side,orderKind,groupLabel] of [
    ['positions','sell',undefined,'Close short positions'],
    ['cancel','buy','limit','Cancel buy limit orders']
  ]){
    const c=bulkConversation({action:'bulk',mode,side,scope:'chart',...(orderKind?{orderKind}:{})},{groupLabel});
    await c.open();
    const reply=c.messages.at(-1);
    for(const text of [reply[1],reply[7]])assert.ok(text.startsWith(groupLabel+' on this chart?'),text);
    assert.equal(reply[8].private,true);
    assert.deepEqual(c.tickets,[]);
  }
});

test('combined demo reviews name each step and never mount without a verified label',async()=>{
 const command={action:'bulk',mode:'combined',scope:'chart',actions:[{mode:'cancel',side:'buy',orderKind:'limit'},{mode:'positions',side:'sell'}]};
 const groupLabel='Cancel buy limit orders → Close short positions';
 const c=bulkConversation(command,{groupLabel});
 await c.open();
 const reply=c.messages.at(-1);
 assert.ok(reply[1].startsWith(groupLabel));
 assert.match(reply[7],/Cancel buy limit orders, then Close short positions on this chart/);
 assert.deepEqual(c.tickets,[]);
 assert.equal(c.log.lastElementChild.lastElementChild.dataset.demoReview,'true');
 const missing=bulkConversation(command);
 await missing.open();
 assert.equal(missing.log.lastElementChild.children.length,0);
});

test('named groups keep each market in the chat text and spoken prompt without claiming chart-wide scope',async()=>{
 const groupLabel='Cancel buy limit orders on ES → Close short positions on NQ';
 const c=bulkConversation({action:'bulk',mode:'combined',scope:'named',actions:[
  {mode:'cancel',orderKind:'limit',side:'buy',market:'es'},{mode:'positions',side:'sell',market:'nq'}
 ]},{groupLabel});
 await c.open();
 const reply=c.messages.at(-1);
 for(const text of [reply[1],reply[7]]){
  assert.match(text,/on ES.*on NQ/);
  assert.doesNotMatch(text,/this chart|all markets/);
 }
 assert.equal(c.log.lastElementChild.lastElementChild.dataset.demoReview,'true');
 assert.deepEqual(c.tickets,[]);
});

test('breakeven review repeats the precise side and does not offer to close positions',async()=>{
 const groupLabel='Move short stops to breakeven';
 const c=bulkConversation({action:'bulk',mode:'breakeven',scope:'all',side:'sell'},{groupLabel});
 await c.open();
 const reply=c.messages.at(-1);
 for(const text of [reply[1],reply[7]]){
  assert.ok(text.startsWith(groupLabel+' across all markets?'));
  assert.doesNotMatch(text,/close|cancel/i);
 }
 assert.equal(c.log.lastElementChild.lastElementChild.dataset.demoReview,'true');
 assert.deepEqual(c.tickets,[]);
});

test('a group half close always identifies the fraction in the private message and spoken prompt',async()=>{
 const groupLabel='Close half of each short position';
 const command={action:'bulk',mode:'half',scope:'chart',side:'sell'};
 const c=bulkConversation(command,{groupLabel});
 await c.open();
 const reply=c.messages.at(-1);
 for(const text of [reply[1],reply[7]])assert.ok(text.startsWith(groupLabel+' on this chart?'));
 assert.equal(c.log.lastElementChild.lastElementChild.dataset.demoReview,'true');
 assert.deepEqual(c.tickets,[]);
 const missing=bulkConversation(command);
 await missing.open();
 assert.equal(missing.log.lastElementChild.children.length,0);
});

async function failedProtection(){
 const s=setup((state,attach)=>{
  state.lookups=0;state.stopChanges=0;
  return {
   execute:async()=>{state.calls++;return 'Reduced two tickets. One stop still needs review.'},
   canRecover:()=>state.calls===1&&state.valid,
   recover:async live=>{
    assert.ok(live());
    state.lookups++;
    await state.wait;
    return attach({ok:true},{
     title:'Review the remaining stop',lines:['Open ticket 2'],button:'Move stop to entry',valid:()=>true,
     execute:async current=>{
      assert.ok(current());
      state.stopChanges++;
      return 'Stop moved to entry.';
     }
    });
   }
  };
 });
 await s.click();
 assert.equal(s.card.dataset.demoReceipt,'true');
 const button=s.card.children.find(item=>item.dataset.demoRecover==='true');
 assert.equal(button?.textContent,'Review remaining stops');
 s.recover=(isTrusted=true,currentTarget=button)=>button.click({isTrusted,currentTarget});
 s.button=button;
 return s;
}

test('recovery only opens a fresh review and never repeats the original reductions',async()=>{
 const s=await failedProtection();
 await s.recover(false);
 await s.recover(true,node());
 assert.equal(s.lookups,0);
 await Promise.all([s.recover(),s.recover()]);
 assert.equal(s.lookups,1);
 assert.equal(s.calls,1);
 assert.equal(s.stopChanges,0);
 const second=s.row.lastElementChild;
 assert.equal(second.dataset.demoReview,'true');
 assert.equal(second.children[1].textContent,'Open ticket 2');
 const confirm=second.lastElementChild.children[0];
 await confirm.click({isTrusted:false,currentTarget:confirm});
 assert.equal(s.stopChanges,0);
 await confirm.click({isTrusted:true,currentTarget:confirm});
 assert.equal(s.stopChanges,1);
 await s.recover();await s.click();
 assert.equal(s.lookups,1);assert.equal(s.calls,1);
});

test('hidden, expired, stale and disconnected recovery controls cannot request a new review',async()=>{
 for(const change of [
  s=>s.current=false,s=>s.valid=false,s=>s.row.remove(),s=>s.log.append(node()),
  s=>s.button.getClientRects=()=>[],s=>s.card.getClientRects=()=>[]
 ]){
  const s=await failedProtection();
  change(s);await s.recover();
  assert.equal(s.lookups,0,String(change));
  assert.equal(s.stopChanges,0);assert.equal(s.calls,1);
 }
});

test('switching away during a recovery read leaves no actionable stop confirmation',async()=>{
 const s=await failedProtection();
 let release;
 s.wait=new Promise(resolve=>{release=resolve});
 const pending=s.recover();
 s.log.append(node());
 release();await pending;
 assert.equal(s.lookups,1);
 assert.equal(s.row.lastElementChild,s.card);
 assert.equal(s.stopChanges,0);
});

test('a completed stop move cannot display a recovery action',async()=>{
 const s=setup(()=>({canRecover:()=>false,recover:async()=>assert.fail('unexpected recovery')}));
 await s.click();
 assert.equal(s.card.dataset.demoReceipt,'true');
 assert.equal(s.card.children.some(el=>el.dataset.demoRecover==='true'),false);
});

async function statusFixture(){
 const state=setup(s=>({
  execute:async()=>{s.calls++;return 'Order may still complete.';},
  canCheck:()=>s.valid,
  check:async live=>{
   assert.equal(live(),true);
   s.reads++;
   await s.pending;
   if(s.error)throw Error('private error');
   return 'Status read '+s.reads;
  }
 }));
 state.reads=0;
 await state.click();
 const button=state.card.children.find(n=>n.dataset.demoCheck==='true');
 const update=state.card.children.find(n=>n.dataset.demoCheckResult==='true');
 assert.equal(button.textContent,'Check order status');
 assert.ok(update.hidden);
 return Object.assign(state,{button,update,check:(isTrusted=true,currentTarget=button)=>button.click({isTrusted,currentTarget})});
}
test('checking status preserves the warning and refreshes only one private result without another submission',async()=>{
 const s=await statusFixture();
 await s.check(false);await s.check(true,node());
 assert.equal(s.reads,0);
 await Promise.all([s.check(),s.check()]);
 assert.equal(s.reads,1);
 assert.equal(s.update.hidden,false);
 assert.equal(s.update.textContent,'Status read 1');
 await s.check();await s.click();
 assert.equal(s.update.textContent,'Status read 2');
 assert.equal(s.card.children.filter(n=>n.dataset.demoCheckResult).length,1);
 assert.equal(s.calls,1);
 assert.equal(s.status.textContent,'Order may still complete.');
});
test('stale or hidden status buttons cannot read or render a late response',async()=>{
 for(const change of [s=>s.valid=false,s=>s.current=false,s=>s.log.append(node()),s=>s.row.remove(),
   s=>s.card.getClientRects=()=>[],s=>s.button.getClientRects=()=>[],s=>s.card.children[1].textContent='Changed']){
  const stale=await statusFixture();
  change(stale);await stale.check();
  assert.equal(stale.reads,0,String(change));
  const s=await statusFixture();
  await s.check();
  let release;
  s.pending=new Promise(r=>release=r);
  const request=s.check();
  assert.equal(s.update.hidden,true);
  change(s);release();await request;
  assert.equal(s.update.hidden,true,String(change));
  assert.equal(s.update.textContent,'');
  assert.equal(s.status.textContent,'Order may still complete.');
  assert.equal(s.calls,1);
 }
});
test('a failed check allows a fresh read and never reveals a raw error',async()=>{
 const s=await statusFixture();
 s.error=true;await s.check();
 assert.match(s.update.textContent,/Check Open/);
 assert.doesNotMatch(s.update.textContent,/private error/);
 s.error=false;await s.check();
 assert.equal(s.update.textContent,'Status read 2');
 assert.equal(s.calls,1);
});
test('no status lookup appears without eligibility or after dismissal',async()=>{
 for(const dismiss of [true,false]){
  const s=setup(()=>({canCheck:()=>dismiss,check:async()=>assert.fail('unexpected read')}));
  if(dismiss)s.dismiss.click();
  else await s.click();
  assert.equal(s.card.children.some(n=>n.dataset.demoCheck),false);
 }
});
