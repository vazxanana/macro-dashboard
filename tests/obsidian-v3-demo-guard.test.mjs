import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { makeDemoJournal, planDemoMarketOrder, runDemoTick, recoverClosedDemoIntent, DEMO_HOST, REVISION } from '../council/obsidian-v3-demo-guard.mjs';

const NOW = 1_798_000_100_000;
const settings = { armed: true, halted: false, armedAt: NOW - 60_000, accountId: '123', riskBps: 25 };
const signal = { id: 'm5:2026:xau:1', revision: REVISION, origin: 'verified-incremental', kind: 'market',
  createdAt: NOW - 100, market: 'xau', side: 'buy', entry: 20_000, stop: 19_900, target: 20_250 };
const snapshot = { accountId: '123', host: DEMO_HOST, environment: 'demo', tradeAuthorized: true,
  grantDemoOnly: true, reconciledAt: NOW - 200, positions: [], orders: [], market: 'xau',
  symbolId: 7, minProtectionTicks: 10, quote: { bid: 19_995, ask: 20_001, at: NOW - 100 },
  currency: 'USD', balanceMicros: 10_000_000_000, equityMicros: 8_000_000_000,
  stepVolume: 100, minVolume: 100, maxVolume: 100_000, tickValueMicrosPerStep: 10_000 };
const receipt = { host: DEMO_HOST, accountId: '123', positionId: '567', symbolId: 7,
  reconciled: true, side:'buy', filledVolume:2000, fill:20_001, stop:19_901, target:20_251 };
const decide = (x = {}, b = {}, s = {}) => planDemoMarketOrder({...signal,...x}, {...snapshot,...b}, {...settings,...s}, NOW);
function db(t) {
  const local = new DatabaseSync(':memory:');
  t.after(() => local.close());
  return { prepare(sql) {
    const stmt = local.prepare(sql);
    const run = (...args) => ({meta: {changes: stmt.run(...args).changes}});
    return { run, bind: (...args) => ({ run: () => run(...args), first: () => stmt.get(...args) }) };
  }};
}

test('rounds volume down from the smaller of balance and equity; protects both sides', () => {
  const o = decide({}, { tickValueMicrosPerStep: 11_000 }).order;
  assert.equal(o.volume, 1800);
  assert.equal(o.lossTicks, 100);
  assert.equal(o.profitTicks, 250);
  const sell = decide({ side: 'sell', stop: 20_125, target: 19_800 }).order;
  assert.equal(sell.side, 'sell');
  assert.equal(sell.lossTicks, 125);
  assert.equal(sell.profitTicks, 200);
  assert.equal(decide({}, { minVolume: 2100 }).reason, 'below-minimum-volume');
  assert.equal(decide({}, { maxVolume: 525 }).order.volume, 500);
});

test('rejects live, mixed or unverified grants, mismatched account, and any active exposure', () => {
  for (const changes of [{host:'wss://live.ctraderapi.com:5036'}, {environment:'live'}, {grantDemoOnly:false},
    {tradeAuthorized:false}, {accountId:'456'}]) assert.equal(decide({},changes).reason,'demo-account-not-verified');
  assert.equal(decide({}, {orders:[{}]}).reason,'account-not-flat');
  assert.equal(decide({}, {positions:[{}]}).reason,'account-not-flat');
  assert.equal(decide({}, {orders:undefined}).reason,'reconciliation-stale');
});

test('rejects old or historical signals, replays before activation, stale quotes, spread and wrong brackets', () => {
  assert.equal(decide({revision:'7b86f4d67e56'}).reason,'invalid-source');
  assert.equal(decide({origin:'historical-ledger'}).reason,'invalid-source');
  assert.equal(decide({kind:'limit'}).reason,'pending-intent-not-supported');
  assert.equal(decide({createdAt:NOW-60_000}).reason,'stale-signal');
  assert.equal(decide({createdAt:NOW+1}).reason,'stale-signal');
  assert.equal(decide({expiresAt:NOW-1}).reason,'stale-signal');
  assert.equal(decide({expiresAt:NOW+31_000}).reason,'stale-signal');
  assert.equal(decide({}, {quote:{...snapshot.quote,at:NOW-3001}}).reason,'quote-outside-entry-band');
  assert.equal(decide({}, {quote:{...snapshot.quote,ask:20_022}}).reason,'quote-outside-entry-band');
  assert.equal(decide({stop:20_001}).reason,'invalid-protection');
  assert.equal(decide({target:19_999}).reason,'invalid-protection');
  assert.equal(decide({}, {currency:'EUR'}).reason,'invalid-sizing');
  assert.equal(decide({}, {}, {riskBps:51}).reason,'invalid-sizing');
});

function tick(journal, extras = {}) {
  return runDemoTick({ signal, journal, readSettings: () => settings, clock: () => NOW,
    broker: { snapshot: () => snapshot, submitProtectedMarket: () => receipt }, ...extras });
}

test('uses a durable per-account lock, rejects racing plans and replays even with a new journal handle', async t => {
  const local = db(t), journal = await makeDemoJournal(local);
  let count = 0, release;
  const waiting = new Promise(resolve => { release = resolve; });
  let entered;
  const sending = new Promise(resolve => { entered = resolve; });
  const first = tick(journal, { broker: {snapshot: () => snapshot, submitProtectedMarket: async () => {
    count++; entered(); await waiting; return receipt;
  }}});
  await sending;
  assert.equal((await tick(journal, { signal: {...signal, id:'later'} })).reason, 'duplicate-or-unresolved');
  release();
  assert.equal((await first).state, 'confirmed');
  const restarted = await makeDemoJournal(local);
  assert.equal((await tick(restarted)).reason, 'duplicate-or-unresolved');
  assert.equal((await tick(restarted, {signal:{...signal,id:'old-reconcile'}})).reason, 'duplicate-or-unresolved');
  assert.equal((await tick(restarted, {signal:{...signal,id:'fresh-reconcile'},clock:()=>NOW+1,
    broker:{snapshot:()=>({...snapshot,reconciledAt:NOW+1}),submitProtectedMarket:()=>receipt}})).state,'confirmed');
  assert.equal(count, 1);
});

test('lost response and missing protection require reconciliation and never silently retry', async t => {
  for (const submitProtectedMarket of [() => { throw new Error('dropped'); },
    () => ({...receipt,target:null}), () => ({...receipt,accountId:'456'})]) {
    const local = db(t), journal = await makeDemoJournal(local);
    assert.equal((await tick(journal, {broker:{snapshot:()=>snapshot,submitProtectedMarket}})).state,'unconfirmed');
    const restarted = await makeDemoJournal(local);
    assert.equal((await tick(restarted, {signal:{...signal,id:'next'}})).reason,'duplicate-or-unresolved');
  }
});

test('disarm or stale quote after claim stops sends; unavailable journal and broker fail closed', async t => {
  let reads = 0;
  let sent = 0;
  const broker = {snapshot:()=>snapshot,submitProtectedMarket:()=>{sent++;return receipt;}};
  const journal = await makeDemoJournal(db(t));
  assert.equal((await tick(journal, {broker,readSettings:()=>++reads === 1 ? settings : {...settings,halted:true}})).reason,
    'changed-after-claim-review-required');
  const journal2 = await makeDemoJournal(db(t));
  let clocks = 0;
  assert.equal((await tick(journal2, {broker,clock:()=>++clocks === 1 ? NOW : NOW+3100})).reason,
    'changed-after-claim-review-required');
  const journal3 = await makeDemoJournal(db(t));
  clocks = 0;
  assert.equal((await tick(journal3, {broker,signal:{...signal,expiresAt:NOW+50},clock:()=>++clocks===1?NOW:NOW+51})).reason,
    'changed-after-claim-review-required');
  assert.equal((await tick({claim:()=>{throw new Error('db unavailable');}}, {broker})).reason, 'journal-unavailable');
  assert.equal((await tick(journal, {broker:{...broker,snapshot:()=>{throw new Error('offline');}}})).reason,'broker-unavailable');
  assert.equal(sent, 0);
});

test('slipped fills compare actual protections in ticks, and a partial fill keeps the lock', async t => {
  const slipped = {...receipt, fill:20_020, stop:19_920, target:20_270};
  assert.equal((await tick(await makeDemoJournal(db(t)), {
    broker:{snapshot:()=>snapshot,submitProtectedMarket:()=>slipped}
  })).state,'confirmed');
  for (const bad of [{...slipped,stop:signal.stop,target:signal.target}, {...slipped,filledVolume:1900},
    {...slipped,fill:20_026,stop:19_926,target:20_276}]) {
    const journal = await makeDemoJournal(db(t));
    assert.equal((await tick(journal, {broker:{snapshot:()=>snapshot,submitProtectedMarket:()=>bad}})).state,'unconfirmed');
    assert.equal((await tick(journal, {signal:{...signal,id:'later'}})).reason,'duplicate-or-unresolved');
  }
});

test('closed trade with lost ack recovers from exact order and deal history, never submits twice', async t => {
  const local = db(t), journal = await makeDemoJournal(local);
  const actual = { ...receipt, intentId:signal.id, orderId:'890', entryDealId:'1345', exitDealId:'1346',
    openedAt:NOW-10, closedAt:NOW, closedVolume:receipt.filledVolume };
  const history = {complete:true, tradeAuthorized:true, grantDemoOnly:true, matches:[actual]};
  let sent = 0;
  const broker = {snapshot:()=>snapshot, submitProtectedMarket:()=>{
    sent++; throw new Error('response lost after simulated fill and close');
  }};
  assert.equal((await tick(journal,{broker})).state,'unconfirmed');
  const restarted = await makeDemoJournal(local);
  const recover = h => recoverClosedDemoIntent({account:settings.accountId,signalId:signal.id,journal:restarted,
    clock:()=>NOW+1,broker:{...broker,lookupClosedExecution:o=>{assert.equal(o.id,signal.id);return h;}}});
  assert.equal((await tick(restarted,{broker})).reason,'duplicate-or-unresolved');
  for (const h of [{...history,matches:[]}, {...history,complete:false}, {...history,grantDemoOnly:false},
    {...history,matches:[actual,actual]}, {...history,matches:[{...actual,closedVolume:1000}]},
    {...history,matches:[{...actual,entryDealId:actual.exitDealId}]},
    {...history,matches:[{...actual,intentId:'other'}]}]) assert.equal((await recover(h)).state,'unconfirmed');
  assert.equal((await recover(history)).state,'confirmed-closed');
  const fresh = {...broker,snapshot:()=>({...snapshot,reconciledAt:NOW+2,quote:{...snapshot.quote,at:NOW+2}})};
  assert.equal((await tick(restarted,{broker:fresh,clock:()=>NOW+2})).reason,'duplicate-or-unresolved');
  assert.equal(sent,1);
});
