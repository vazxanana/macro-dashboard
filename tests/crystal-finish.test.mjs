// node --test tests/crystal-finish.test.mjs — the crystal finish (5 Dec 2026, owner: "Put extra quality and crystal on the aesthetic
// of the Web page, and improve it such charts and interface"): lit edges on panels, the chart's crosshair tags and watermark, and the
// Desk header's open-trades pill that drew over the page switch.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const rd = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const soft = rd('assets/soft.css'), pro = rd('assets/charts-pro.js'), proCss = rd('assets/charts-pro.css'), desk = rd('market-structure.html');

test('panels catch light on their edges in every theme, with box shadows and a masked ring only', () => {
  for (const t of ['--cx-hi', '--cx-glow', '--cx-low', '--cx-rim']) {
    assert.match(soft, new RegExp(`:root:root:root:not\\(\\[data-theme="light"\\]\\) \\{[^}]*${t}:`), t + ' dark');
    assert.match(soft, new RegExp(`:root:root:root\\[data-theme="light"\\] \\{[^}]*${t}:`), t + ' light');
  }
  const ring = soft.slice(soft.indexOf('/* the cut edge itself'));
  assert.match(ring, /:where\([^)]*\.card[^)]*\) \{ position: relative; \}/, 'the position has no weight, so a sticky panel stays sticky');
  assert.match(ring, /::after \{[^}]*pointer-events: none;[^}]*mask: linear-gradient\(#000 0 0\) content-box exclude/);
  assert.match(ring, /:not\(\.h-go-i\)::after/, 'the Home tiles keep their own pseudo-elements');
  assert.doesNotMatch(soft.slice(soft.indexOf('/* Crystal finish')), /backdrop-filter/, 'no new blur: a backdrop filter would frame a chart\'s fixed overlays');
  assert.match(soft, /@media \(prefers-reduced-transparency: reduce\), \(forced-colors: active\) \{ :root \{ --cx-edge: 0 0 0 transparent; --cx-rim: none; \} \}/);
});

test('Charts Pro: lit panels, an edge over the chart grid that takes no clicks, crosshair tags by theme, a watermark that follows the cell', () => {
  assert.match(proCss, /body\.cp:not\(\[data-focus\]\) \.cp-grid::after \{[^}]*pointer-events: none;/);
  assert.match(pro, /const xhLabel = \(\) => \(isLight\(\) \? '#1f2a44' : '#353b47'\);/);
  assert.match(pro, /LW\.createTextWatermark\(chart\.panes\(\)\[0\]/);
  assert.match(pro, /visible: w >= 480/);
  assert.match(pro, /if \(c && c\.wm\) try \{ mark\(c\); \} catch \(e\) \{\}/);
});

test('the Desk header keeps the open-trades pill off the page switch until 1800 px', () => {
  assert.match(desk, /@media \(min-width: 1180px\) and \(max-width: 1799px\) \{ html:root body\.hz-one #ms-hdr-open \{ display: none !important; \} \}/);
});
