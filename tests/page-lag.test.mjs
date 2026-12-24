// The pages rest when nothing happens (25 Dec 2026): what made every page heavy must not come back. Detail: docs/notes/platform.md "The pages rest".
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync, readdirSync } from 'node:fs';
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8'), bare = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '');
const desk = read('market-structure.html');
test('no rule looks a fixed page up through :has(): the page says which one it is on its body', () => {
  for (const p of ['market-structure.html', 'macro-desk.html', ...readdirSync(new URL('../assets', import.meta.url)).filter((f) => f.endsWith('.css')).map((f) => 'assets/' + f)])
    assert.doesNotMatch(bare(read(p)), /body(?::not\()?:has\((?:#v-home|#md-gate)\)|body:has\(\.top-actions\)/, p);
  assert.match(desk, /^<body data-desk>/m); assert.match(read('macro-desk.html'), /^<body data-macro>/m);
});
test('no :has() of Home reaches "every child": the browser would restyle the whole page at each change', () => assert.doesNotMatch(desk, /\.hs-home:has\([^{]*\) > \* \{/));
test('the drawing under the ink or glass companion does not move', () => assert.match(read('assets/companion.css'), /\[data-pet-skin=ink\]\) :is\(\.ac-pet,\.ac-self\) svg \*\{animation-play-state:paused!important\}/));
test('scroll boxes are measured after the frame, and hidden chart panes are not measured', () => {
  assert.match(desk, /requestAnimationFrame\(\(\) => setTimeout\(\(\) => \{ wq = false; wire\(\); \}, 120\)\)/); assert.equal((desk.match(/window\.msPaneOff\(/g) || []).length, 4);
});
