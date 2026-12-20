// Run with the original 14 periods files via ledger.mjs --desk-audit.
// V3 market history is unchanged. Reallocate the shared slot after each veto.
import assert from 'node:assert/strict';
import { combine } from './cross.mjs';

const vetoes = {
  control: () => false,
  structure: f => f.bos12 < 0 && f.gap12 < 0,
  reversal: f => f.flip6 < 0 && f.gap6 < 0,
  dayRoom: f => f.day >= 0 && f.day < 1,
  weekRoom: f => f.week >= 0 && f.week < 1,
  exhausted: f => f.day < 0 && f.week < 0,
  macro: f => f.other1 < 0 && f.other3 < 0 && f.other5 < 0,
  failedSweep: f => f['12_6'] === 1 && f.bos6 < 0,
  nyOpen: f => f.ny >= -15 && f.ny < 15,
  cost: (f,x)=>x.cost>0.05,
  expensive: (f,x)=>x.cost>0.1,
  quiet: f=>f.vol<0.7,
  fast: f=>f.vol>1.5,
  shock: f=>f.vol>2,
  opposing: f=>f.bos6<0,
  crowded: f=>f.day>=0&&f.day<1&&f.gap6<0,
  late: f=>f.ny>=300&&f.ny<390,
};

function score(groups, accepted = []) {
  const {n, ordinary, double} = combine(groups, 1, accepted);
  return [n, ordinary.net, ordinary.dd, double.net, double.dd];
}

export function audit(selected) {
  const baseline = [];
  assert.deepEqual(score(selected, baseline), [2175,405.522,21.49753,319.10469,25.7954]);
  const keys = ['bos12','gap12','flip6','gap6','day','week','other1','other3','other5','12_6','bos6','ny','vol'];
  console.log('Missing features (unavailable comparisons do not trigger a veto)',
    Object.fromEntries(keys.map(k => [k, selected.flat().filter(x => !Number.isFinite(x.f[k])).length])));
  console.log('Each score is [closed, net R, drawdown R, double-cost net R, double-cost drawdown R]');
  function compare(name, groups) {
    const accepted = [];
    const full = score(groups, accepted);
    const ids = xs => new Set(xs.map(x => x.record.id));
    const before = ids(baseline), after = ids(accepted);
    const removed = baseline.filter(x => !after.has(x.record.id));
    const added = accepted.filter(x => !before.has(x.record.id));
    const changes = [...removed.map(x => -x.net), ...added.map(x => x.net)];
    const byYear = groups.map((rows,i) => +(score([rows])[1]-score([selected[i]])[1]).toFixed(5));
    console.log(JSON.stringify({name, full, early: score(groups.slice(0,4)), recent: score(groups.slice(4)),
      byYear, removed: removed.length, added: added.length,
      largestPositiveContribution: name.endsWith("Half") ? null : +Math.max(0,...changes).toFixed(5)}));
  }
  for (const [name, veto] of Object.entries(vetoes)) {
    compare(name, selected.map(rows => rows.filter(x => !veto(x.f,x))));
    if (name === 'control') continue;
    // Fixed half risk scales both realised P&L and costs without freeing slots.
    compare(name+'Half', selected.map(rows => rows.map(x =>
      veto(x.f,x) && x.net != null ? {...x, net:x.net/2, cost:x.cost/2} : x)));
  }
  for (const market of ['gold','nasdaq']) {
    compare('failedSweep-'+market, selected.map(rows =>
      rows.filter(x => x.market !== market || !vetoes.failedSweep(x.f))));
  }
}
