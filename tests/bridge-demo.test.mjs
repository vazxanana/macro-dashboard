// node --test tests/bridge-demo.test.mjs
// 12 Nov 2026, owner decision 45 approved ("Yes to all"): every program in mt5/ and ctrader/ that sends orders refuses an account that
// is not a demo, on start and right before every order, using the platform's own account-type flag, and stops itself without
// sending anything. These programs cannot be compiled here (no MetaTrader or cTrader in the build sandbox): this pins the text.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const list = (dir, ext) => fs.readdirSync(new URL('../' + dir, import.meta.url)).filter((f) => f.endsWith(ext)).map((f) => dir + '/' + f);
const MQ = [...list('mt5', '.mq5'), ...list('mt4', '.mq4')], CS = list('ctrader', '.cs');
const ORDER_MQ = /\btrade\.(Buy|Sell|BuyLimit|SellLimit|BuyStop|SellStop|PositionOpen|OrderOpen)\s*\(|\bOrderSend(Async)?\s*\(/g;
const ORDER_CS = /\b(ExecuteMarketOrder|PlaceLimitOrder|PlaceStopOrder|PlaceStopLimitOrder|ExecuteMarketOrderAsync|PlaceLimitOrderAsync|PlaceStopOrderAsync)\s*\(/g;
// the code line before an order call (skipping comment lines) must be the guard
const prevCode = (src, i) => { const lines = src.slice(0, i).split('\n'); lines.pop(); while (lines.length && /^\s*(\/\/.*)?$/.test(lines[lines.length - 1])) lines.pop(); return lines[lines.length - 1] || ''; };

test('every order-placing program is covered: the bridges', () => {
  assert.deepEqual(MQ.sort(), ['mt4/XChartsBridge.mq4', 'mt5/CouncilBridge.mq5', 'mt5/ObsidianBridge.mq5', 'mt5/XChartsBridge.mq5']);
  assert.deepEqual(CS.sort(), ['ctrader/CouncilBridge.cs', 'ctrader/ObsidianBridge.cs']);
  for (const f of [...MQ, ...CS]) assert.ok([...rd(f).matchAll(f.endsWith('.cs') ? ORDER_CS : ORDER_MQ)].length > 0, f + ' sends orders');
});

test('MetaTrader 5: the guard reads ACCOUNT_TRADE_MODE == ACCOUNT_TRADE_MODE_DEMO, removes the program, OnInit fails, and every order call is guarded', () => {
  for (const f of MQ) {
    const s = rd(f), g = s.slice(s.indexOf('bool DemoOnly() {'), s.indexOf('\n}\n', s.indexOf('bool DemoOnly() {')));
    assert.ok(g.length > 0, f);
    assert.match(g, /if \(AccountInfoInteger\(ACCOUNT_TRADE_MODE\) == ACCOUNT_TRADE_MODE_DEMO\) return true;/);
    assert.match(g, /Print\("[^"]*refused: account /); assert.match(g, /ExpertRemove\(\);\s*return false;/);
    assert.match(s, /int OnInit\(\) \{\s*if \(!DemoOnly\(\)\) return INIT_FAILED;/, f + ': refused on start');
    assert.ok(s.indexOf('bool DemoOnly()') < s.indexOf('int OnInit()'), f + ': defined before it is used');
    for (const m of s.matchAll(ORDER_MQ)) assert.match(prevCode(s, m.index), /^\s*if \(!DemoOnly\(\)\) return;\s*$/, `${f}: ${m[0]} is guarded`);
  }
  assert.match(rd('mt5/CouncilBridge.mq5'), /void OnTimer\(\) \{\s*if \(!DemoOnly\(\)\) return;/);
});

test('cTrader: the guard reads Account.IsLive, stops the bot, OnStart and OnTimer refuse first, and every order call is guarded', () => {
  for (const f of CS) {
    const s = rd(f), i = s.indexOf('private bool DemoOnly()'), g = s.slice(i, s.indexOf('\n        }\n', i));
    assert.ok(i > 0, f);
    assert.match(g, /if \(!Account\.IsLive\) return true;/); assert.match(g, /Print\("[^"]*refused: account \{0\} is a LIVE account/); assert.match(g, /Stop\(\);\s*return false;/);
    assert.match(s, /protected override void OnStart\(\)\s*\{\s*if \(!DemoOnly\(\)\) return;/, f + ': refused on start');
    assert.match(s, /protected override void OnTimer\(\)\s*\{\s*(try\s*\{\s*)?(if \(!DemoOnly\(\)\) return;)/, f + ': every poll');
    for (const m of s.matchAll(ORDER_CS)) assert.match(prevCode(s, m.index), /^\s*if \(!DemoOnly\(\)\) return;\s*$/, `${f}: ${m[0]} is guarded`);
  }
});

test('the READMEs say so, and the owner decision is ticked', () => {
  assert.match(rd('mt5/README.md'), /\*\*Demo accounts only \(12 Nov 2026, owner decision 45\)\.\*\*/);
  assert.match(rd('ctrader/README.md'), /\*\*Demo accounts only \(12 Nov 2026, owner decision 45\)\.\*\*/);
  assert.match(rd('docs/owner-decisions.md'), /### \[x\] 45\. /);
});



// 4 Dec 2026 (owner: "no labels on the trades placed on ctrader, no footprints nothing", every account): the cBot's orders carry no
// label and no comment; it knows its own by the ids the platform answered with (LocalStorage "CB.ids"); old "CB:" labels still read
test('cTrader: no label or comment on any order; own positions by id; old labels still recognised', () => {
  const s = rd('ctrader/CouncilBridge.cs');
  const calls = [...s.matchAll(/\b(ExecuteMarketOrder|PlaceLimitOrder)\(([^;]*)\);/g)];
  assert.equal(calls.length, 2);
  for (const c of calls) { assert.ok(!/LabelPrefix|s\.Id/.test(c[2]), c[1] + ' carries no label or comment'); assert.match(c[2], /, null, /); assert.match(c[2], /, null$/); }
  assert.match(s, /_ids\[s\.Id\] = "P:" \+ r\.Position\.Id; SaveIds\(\); r\.Position\.ModifyStopLossPrice\(sl\)/, 'the stop is still set right after the fill (rule 1)');
  assert.match(s, /_ids\[s\.Id\] = "O:" \+ r\.PendingOrder\.Id/); assert.match(s, /PendingOrders\.Filled \+=/);
  assert.match(s, /LocalStorage\.SetString\("CB\.ids"/); assert.match(s, /p\.Label == LabelPrefix \+ id/, 'positions opened before the change are still found');
  assert.match(s, /if \(n != 1\) return null;/, 'a filled limit seen later is matched to exactly one position, never guessed');
});

test('cTrader Obsidian bot: dry run first, a stop in the order, no label or comment, no wide access rights', () => {
  const s = rd('ctrader/ObsidianBridge.cs'), calls = [...s.matchAll(ORDER_CS)];
  assert.equal(calls.length, 1); assert.match(s, /name, units, null, dist \/ s\.PipSize, target\.HasValue \? [^;]*null\);/);
  assert.match(s, /"Dry run \(log only\)", DefaultValue = true/); assert.match(s, /AccessRights = AccessRights\.None\)/); assert.doesNotMatch(s, /key=[a-z0-9]/i);
});
