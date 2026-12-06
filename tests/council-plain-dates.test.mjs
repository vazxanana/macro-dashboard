// node --test tests/council-plain-dates.test.mjs — plain dates in the Council panes (6 Dec 2026, docs/notes/desk.md "Plain dates in
// the Council panes"). The Overview's calendar note read "the replay of our system (2022-12-27 – 2026-11-03, backtest)", the Coach's
// rule changes "2026-12-05 · coach-stats", the forward record "1 position closed from 12 Nov 2026 to 12 Nov 2026", the NQ card
// "on 2026-12-01 ... (to 2026-11-30)", and the forward card named a repository file. Offline, page source only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const html = fs.readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');

test('plainDay writes "5 Dec 2026" and leaves anything that is not a date as it came', () => {
  const line = html.split('\n').find((l) => /^ {2}const plainDay = /.test(l));
  assert.ok(line, 'the helper sits at the top of the Desk\'s main script');
  const plainDay = new Function(line.trim().replace(/^const plainDay = /, 'return ').replace(/;$/, ''))();
  assert.equal(plainDay('2026-12-05'), '5 Dec 2026');
  assert.equal(plainDay('2022-12-27T00:00:00Z'), '27 Dec 2022');
  assert.equal(plainDay(null), ''); assert.equal(plainDay(undefined), '');
  assert.equal(plainDay('soon'), 'soon');
});

test('the Council panes show plain dates and no file name', () => {
  assert.match(html, /plus the replay of our system \(\$\{plainDay\(COUNCIL\.replay && COUNCIL\.replay\.from\)\} – \$\{plainDay\(COUNCIL\.replay && COUNCIL\.replay\.to\)\}, backtest\)/);
  assert.match(html, /on \$\{esc\(plainDay\(rg\.day\)\)\} NAS100's/);
  assert.match(html, /<span>\$\{esc\(plainDay\(h\.at\)\)\} · \$\{\/\^user\|owner\/i\.test\(String\(h\.by\)\) \? 'you' : \/\^coach\/i\.test\(String\(h\.by\)\) \? 'the Coach' : esc\(h\.by\)\}<\/span>/);
  assert.doesNotMatch(html, /String\(h\.at\)\.slice\(0, 10\)/);
  const foot = html.slice(html.indexOf('id="ms-fwd-foot"'), html.indexOf('</p>', html.indexOf('id="ms-fwd-foot"')));
  assert.doesNotMatch(foot.replace(/<[^>]+>/g, ''), /research\/proposals|\.md\b/, 'no repository file name in the card\'s words');
  assert.match(foot, /the path-to-live proposal of 12 Nov 2026 \(section 3\)/);
  assert.match(html, /' closed ' \+ \(to && to === dTxt\(r\.from\) \? 'on ' \+ esc\(to\) : 'from ' \+ esc\(dTxt\(r\.from\)\) \+ ' to ' \+ esc\(to\)\)/, 'one day reads "on 12 Nov 2026"');
});
