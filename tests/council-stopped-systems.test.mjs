// node --test tests/council-stopped-systems.test.mjs — the Council panes stop describing switched-off systems as running (6 Dec 2026,
// docs/notes/desk.md "Stopped systems in the Council panes"). Display only: config.systemsOff (3 Dec) and config.councilObsidian
// (4 Dec, item 66) are read, never written; council/coach.mjs, the Trader and the shadow cut are untouched. Offline, page source only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');

test('Coach: the shadow line is the record up to the stop, without "will loosen" while the shadow systems are off', () => {
  const i = html.indexOf("set('ms-c-shadow-sum'"), seg = html.slice(i - 900, html.indexOf('\n', html.indexOf("'Blocked setups are followed", i)));
  assert.match(seg, /const shStop = cf\.shadowCut && \+cf\.shadowCut\.all > 0 \? \+cf\.shadowCut\.all : 0, shOff = !!shStop \|\| !!\(cf\.councilObsidian && cf\.councilObsidian\.on\);/);
  const off = seg.slice(seg.indexOf('shOff\n'), seg.indexOf('      : sh.length ?'));
  assert.match(off, /closed before the shadow systems stopped/); assert.match(off, /this is the record up to the stop, kept for reference/);
  assert.doesNotMatch(off, /loosen|will /, 'no promise of a rule change in the stopped wording');
});

test('Overview calendar: no replay of a switched-off system; the stopped NQ open run keeps only its paper record', () => {
  assert.match(html, /const sysOff = \(COUNCIL\.config && Array\.isArray\(COUNCIL\.config\.systemsOff\)\) \? COUNCIL\.config\.systemsOff : \[\], nqOff = sysOff\.includes\('nq-open'\);/);
  assert.match(html, /const rp = withRp \? \(\(COUNCIL\.replay && COUNCIL\.replay\.trades\) \|\| \[\]\)\.filter\(nqSys\)\.filter\(\(x\) => !sysOff\.includes\(x\.k\)\) : \[\];/);
  assert.match(html, /nqOff \? 'NQ New York open run \(its paper record, stopped 3 Dec 2026\)' : 'NQ New York open run \(paper, replay \+ forward\)'/);
  assert.match(html, /plus \$\{rpM\.some\(\(x\) => !x\.forward\) \? `the replay of our systems/, 'forward rows alone are not called a replay');
});

test('Systems: Mosha BO, the Mosha cycle and the replica gate say they are stopped', () => {
  assert.match(html, /if \(OFF\.includes\('mosha-bo'\)\) set\('ms-rep-mosha', `Mosha BO: stopped on 3 Dec 2026, no new trade is recorded\./);
  assert.match(html, /set\('ms-rep-mcycle', OFF\.includes\('mcycle'\) \? `Mosha cycle: stopped on 3 Dec 2026, no new trade is recorded\./);
  assert.match(html, /\$\{OFF\.includes\('mosha-bo'\) \? '' : ` · the Mosha BO system takes only/);
  assert.match(html, /\$\{v >= mn \? \(COB \? 'gate open' : 'trading live'\) : \(COB \? 'calm' : 'calm: research only'\)\}/);
  // each block that reads OFF defines it (a block of its own scope threw "OFF is not defined" in the first try)
  const uses = html.split('\n').filter((l) => /OFF\.includes\(/.test(l));
  for (const l of uses) {
    const blockStart = html.lastIndexOf('\n      { ', html.indexOf(l)), outer = html.lastIndexOf('\n    { const sn = COUNCIL.snap || {}, v = sn.goldVol;', html.indexOf(l));
    assert.ok(/const OFF = /.test(html.slice(Math.max(blockStart, outer), html.indexOf(l) + l.length)), 'OFF defined before: ' + l.trim().slice(0, 60));
  }
});
