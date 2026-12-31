import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {run} from '../scripts/pwa.mjs';

test('private pages get the shared theme once and the public landing page stays untouched', () => {
  const dir = mkdtempSync(join(tmpdir(), 'desk-appearance-'));
  try {
    mkdirSync(join(dir, 'welcome'));
    const html = '<html><head></head><body></body></html>';
    for (const name of ['index','studio','welcome/index','markets']) {
      writeFileSync(join(dir, name+'.html'), name==='markets' ? html.replace('<body>', '<body><main id="mk-grid"></main>') : html);
    }
    run(dir);
    assert.equal(run(dir).pages, 0);
    assert.equal(readFileSync(join(dir,'welcome/index.html'),'utf8'), html);
    for (const name of ['index','studio','markets']) {
      const page = readFileSync(join(dir,name+'.html'),'utf8');
      for (const ext of ['css','js']) assert.equal(page.split('/assets/mx-site-theme.'+ext).length, 2);
      assert.equal(page.split('/assets/aureum-suite.mjs').length, 2);
      assert.equal(page.includes('/assets/mx-markets-glass.css'), name==='markets');
    }
  } finally { rmSync(dir, {recursive:true,force:true}); }
});

test('X Charts candle and indicator overlays never receive the shared panel fill or blur', () => {
  for (const file of ['assets/mx-site-theme.css','out/assets/mx-site-theme.css']) {
    const css = readFileSync(file, 'utf8');
    assert.doesNotMatch(css, /\.cp-(?:x|il)\b/);
    assert.match(css, /\.cp-bar\b/);
  }
});
