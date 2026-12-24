// The strip under a chart picture (24 Dec 2026): drawn at the picture's own scale. The scaling had slipped into a comment, so the name and the date stood
// half size in the middle of the chart.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

test('the name and the date are drawn in the strip below the chart, at every picture size', () => {
  for (const k of [1, 2, 4]) {
    const texts = []; let scale = 1;
    const x = { scale: (a) => { scale *= a; }, fillRect() {}, drawImage() {}, measureText: (t) => ({ width: t.length * 6 }), fillText: (t, a, b) => texts.push({ t, x: a * scale, y: b * scale }) };
    const cv = { getContext: () => x }, box = { document: { createElement: () => cv } }; box.window = box;
    vm.runInNewContext(fs.readFileSync(new URL('../assets/cp-picture.js', import.meta.url), 'utf8'), box);
    box.MXPicture.sheet([{ cv: {}, x: 0, y: 0, w: 800, h: 460, head: 60 }], k, { bg: '#fff', ink: '#000', dim: '#555', line: '#ccc' }, 'Thu 24 Dec');
    assert.equal(cv.height, 490 * k); assert.deepEqual(texts.map((t) => t.t), ['Aureum Charts', 'Thu 24 Dec']);
    for (const t of texts) assert.ok(t.y > 460 * k && t.y < cv.height, `${t.t} at ${t.y} of ${cv.height}`);
    assert.ok(texts[1].x > 700 * k);
  }
});
