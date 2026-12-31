import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {stampOnly} from '../scripts/pwa.mjs';

test('Polaris identifies each private app and leaves the public page untouched', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'polaris-'));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  const page = '<head><script src="/assets/pwa.js"></script></head><body></body>';
  const read = file => fs.readFileSync(path.join(root,file),'utf8');
  fs.mkdirSync(path.join(root,'welcome'));
  for (const file of ['index.html','charts-pro.html','welcome/index.html','embed.html']) {
    fs.writeFileSync(path.join(root,file),page);
  }
  const first = stampOnly(root).version;
  assert.equal(stampOnly(root).version,first);
  assert.ok(read('sw.js').includes(first));
  for (const file of ['welcome/index.html','embed.html']) assert.equal(read(file),page);
  for (const [file,mark] of [['index.html','aureum-gold'],['charts-pro.html','x-charts-silver']]) {
    assert.ok(read(file).includes('data-polaris-build="'+first+'"'));
    assert.ok(read(file).includes('/assets/polaris/'+mark+'.svg'));
    assert.equal(read(file).split('id="pl-launch"').length,2);
  }
  fs.writeFileSync(path.join(root,'pro.webmanifest'),'{}');
  assert.notEqual(stampOnly(root).version,first);
});
