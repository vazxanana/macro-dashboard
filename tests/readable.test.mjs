// Readable in both themes (23 Dec 2026, docs/notes/platform.md): Charts Pro's faint ink against its panels, no tiny text on Astraea
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const src = (p) => fs.readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const L = (h) => { const f = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
const ratio = (a, b) => (Math.max(L(a), L(b)) + .05) / (Math.min(L(a), L(b)) + .05);
test('Charts Pro: every ink of the light theme reads on its panel and its page', () => {
  const css = src('assets/charts-pro.css'), i = css.indexOf('--au-bg: #F0F0F0'), b = css.slice(i, css.indexOf('}', i));
  for (const k of ['1', '2', '3']) for (const bg of ['#FFFFFF', '#F0F0F0']) assert.ok(ratio(b.match(new RegExp('--au-ink-' + k + ': (#\\w{6})'))[1], bg) >= 4.5, k + ' on ' + bg);
});
test('Astraea: no text under 11 px in its style sheets', () => {
  for (const f of fs.readdirSync(new URL('../assets/', import.meta.url)).filter((x) => /^astraea-.*\.css$/.test(x))) assert.doesNotMatch(src('assets/' + f), /font(-size)?:[^;}]*[: ]([1-9]|10)(\.\d+)?px/, f);
});
