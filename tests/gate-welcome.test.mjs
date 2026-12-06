// The signed-in screen (18 Nov 2026): both sign-in paths (password, passkey) play msGateWelcome before the reload, the
// screen sits inside the card, names the account only as text, and has a reduced-motion end state.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const H = readFileSync(new URL('../market-structure.html', import.meta.url), 'utf8');
test('gate welcome: markup, both paths, reduced motion, text only, the photo from the account\'s own profile', () => {
  assert.match(H, /<div class="gate-ok" id="ms-gate-ok" hidden>/);
  assert.equal((H.match(/window\.msGateWelcome \? window\.msGateWelcome\(j\.account\) : Promise\.resolve\(\)\)\.then\(function \(\) \{ location\.reload\(\); \}\)/g) || []).length, 2);
  const css = H.slice(H.indexOf('<style id="ms-gate-ok-css">'), H.indexOf('</style>', H.indexOf('<style id="ms-gate-ok-css">')));
  assert.match(css, /prefers-reduced-motion: reduce/);
  assert.doesNotMatch(css, /infinite/);
  const js = H.slice(H.indexOf('<script id="ms-gate-ok-js">'), H.indexOf('</script>', H.indexOf('<script id="ms-gate-ok-js">')));
  assert.doesNotMatch(js, /innerHTML|localStorage\.setItem|method: 'POST'/);
  assert.equal((js.match(/fetch\(/g) || []).length, 1, 'one read: the account\'s own profile');
  assert.match(js, /fetch\(window\.MS_API \+ 'profile'/);
  assert.match(js, /data:image\\\/\(jpeg\|png\|webp\);base64,/, 'a photo is a data: image only');
  assert.match(js, /catch \(e\) \{ done\(\); \}/);
});

test('sign-in by email or username (18 Nov 2026): the card asks for both, the page sends id, sign-up asks for a username', () => {
  assert.match(H, /<label for="ms-gate-u">Email or username<\/label>/);
  assert.match(H, /id="ms-gate-u"[^>]*autocomplete="username"/);
  assert.match(H, /JSON\.stringify\(uid \? \{ id: uid, password: pw \} : \{ password: pw \}\)/);
  assert.match(H, /<label for="ms-su-u">Username<\/label>/);
  assert.match(H, /username: \$\('ms-su-u'\)\.value\.trim\(\)\.toLowerCase\(\)/);
});

test('sign-in screen keeps dark-surface win / loss inks in every theme (6 Dec 2026)', () => {
  // The page-wide .pos / .neg paint var(--buy) / var(--sell) with !important; the gate (dark in every theme) scopes them.
  assert.match(H, /\.pos \{ color: var\(--buy\) !important; \} \.neg \{ color: var\(--sell\) !important; \}/);
  const m = H.match(/#ms-gate \{ --buy: (#[0-9a-f]{6}); --sell: (#[0-9a-f]{6}); --au-gain: (#[0-9a-f]{6}); --au-loss: (#[0-9a-f]{6}); \}/);
  assert.ok(m, 'the gate sets its own win / loss inks');
  const lum = (h) => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  // The proof card: rgba(26,28,31,.82) over the gate's #121315 is about #181a1d.
  for (const ink of m.slice(1)) assert.ok(ratio(ink, '#181a1d') >= 4.5, ink + ' reads on the proof card');
  assert.ok(ratio('#17654b', '#181a1d') < 4.5, 'the light theme ink the gate used before did not');
});
