// node --test tests/tester-page.test.mjs: the strategy tester page (tester.html, /tester, 16 Dec 2026). Offline: the page's source, the
// build and the route. Only the owner and the macro account see it; the engine and the saved list come from the shared files.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const page = rd('tester.html'), build = rd('scripts/build.sh'), vercel = JSON.parse(rd('vercel.json'));

test('built and routed: scripts/build.sh copies the page to out/, and /tester rewrites to it', () => {
  assert.match(build, /cp live\.html tester\.html out\//);
  assert.ok(vercel.rewrites.some((r) => r.source === '/tester' && r.destination === '/tester.html'));
});

test('gated to the owner and the macro account; anyone else is told so, and nothing loads for them', () => {
  assert.match(page, /u !== 'owner' && u !== 'macro' && u !== 'fred'/);
  assert.match(page, /This page is for the owner, the macro account and Fred/);
  assert.match(page, /\$\('#app'\)\.hidden = false/);
});

test('uses the shared engine and the account store; no model names, no keys', () => {
  assert.match(page, /<script src="\/assets\/cp-strategy\.js"><\/script>/);
  assert.match(page, /fetch\('\/api\/tester'/);
  assert.match(page, /fetch\('\/md\/bars\?/);
  assert.doesNotMatch(page, /claude|haiku|sonnet|opus|api[_-]?key|token\s*[:=]/i);
});

test('every trade is shown with its reading and every number is said in words', () => {
  assert.match(page, /t\.read \? ' · ' \+ esc\(t\.read\)/);
  assert.match(page, /What the numbers can and cannot say/);
  assert.match(page, /Long, short and all/);
});

test('the lab’s look (21 Dec 2026, the owner’s reference): tokens for light and dark, icon places with names, a gauge, no sticky shared header', () => {
  assert.match(page, /<style id="lab-css">/); assert.match(page, /:root\[data-theme="dark"\] \{ --lab-bg:/); assert.match(page, /<body class="lab" data-astraea-native data-astraea-mode="hydrogen">/);
  // 17 Dec 2026: the header is the site's own switch (the same markup as the Edge lab), not icon places
  assert.match(page, /<nav class="hdr-sw" data-mx-members hidden aria-label="Site sections">/);
  for (const n of ['Desk', 'Charts', 'Markets', 'Macro', 'ChronosTrade']) assert.match(page, new RegExp('<span>' + n + '</span>'), n);
  // 17 Dec 2026: the one top bar of every page but Charts Pro (assets/mx-hdr.css): logo, the site's switch, the member's photo
  assert.match(page, /<header class="top">/); assert.match(page, /class="brand mx-logo"/); assert.match(page, /<a class="mx-me" href="\/#profile"/, 'the member\'s photo is the way to the profile');
  assert.doesNotMatch(page, /<span>Profile<\/span>/); assert.match(page, /href="\/assets\/mx-hdr\.css"/); assert.doesNotMatch(page, /<header class="mx-top"/);
  assert.match(page, /function gauge\(p, label\)/); assert.match(page, /id="dlRep" type="button" title="Download the report \(HTML\)" aria-label="Download the report \(HTML\)"/);
  assert.match(page, /var tx = function \(v\) \{/, 'a huge t reads "over 999"');
});
