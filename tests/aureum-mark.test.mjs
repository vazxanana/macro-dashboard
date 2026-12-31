import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const png = (f) => { const b = fs.readFileSync(path.join(ROOT, f)); assert.equal(b.toString('latin1', 1, 4), 'PNG', f); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test('Polaris logos and both theme variants come from the approved masters',()=>{
 for(const [app,css] of [['aureum',['assets/soft.css','assets/aureum-mark.css','out/welcome/style.css']],['x-charts',['assets/charts-pro.css']]]){
  for(const theme of ['light',app==='aureum'?'gold':'silver']){
   const svg=read('assets/polaris/'+app+'-'+theme+'.svg')
   assert.match(svg,/<path /)
   assert.doesNotMatch(svg,/<text|<image|<script|href=/)
   for(const f of css)assert.ok(read(f).includes(Buffer.from(svg).toString('base64')),f+' '+theme)
  }
 }
 assert.equal(read('assets/aureum-mark.svg'),read('assets/polaris/aureum-small.svg'))
 assert.equal(read('out/welcome/mark.svg'),read('assets/aureum-mark.svg'))
 for(const f of ['404.html','offline.html'])assert.doesNotMatch(read(f),/aureum-planet|aureum-ring/)
})
test('Desk and X Charts retain distinct install identities and correctly sized PNGs',()=>{
 for(const [file,id,prefix] of [['app.webmanifest','/','/icons/'],['pro.webmanifest','/pro','/icons/charts/']]){
  const manifest=JSON.parse(read(file))
  assert.equal(manifest.id,id)
  for(const icon of manifest.icons){
   assert.ok(icon.src.startsWith(prefix))
   assert.equal(png(icon.src.slice(1)).join('x'),icon.sizes)
  }
 }
 assert.notDeepEqual(fs.readFileSync(path.join(ROOT,'icons/icon-192.png')),fs.readFileSync(path.join(ROOT,'icons/charts/icon-192.png')))
})
test('icons and the card exist at their sizes; the app colour is the graphite --au-bg', () => {
  for (const [f, w, h] of [['icons/icon-192.png', 192, 192], ['icons/icon-512.png', 512, 512], ['icons/maskable-192.png', 192, 192],
    ['icons/maskable-512.png', 512, 512], ['icons/apple-touch-icon.png', 180, 180], ['icons/favicon-32.png', 32, 32],
    ['icons/badge-96.png', 96, 96], ['icon-192.png', 192, 192], ['icon-512.png', 512, 512], ['icons/og-card.png', 1200, 630], ['icons/email-logo.png', 585, 96]]) {
    assert.deepEqual(png(f), [w, h], f);
  }
  const m = JSON.parse(read('app.webmanifest'));
  assert.equal(m.theme_color, '#121315'); assert.equal(m.background_color, '#121315');
  assert.match(read('scripts/pwa.mjs'), /<meta name="theme-color" content="#121315">/);
  assert.match(read('docs/design/aureum-theme.md'), /`--au-bg` \| `#121315`/);
});

test('Existing Desk and Charts installs get fresh Polaris URLs including shortcuts',()=>{
 for(const [file,id] of [['app.webmanifest','/'],['pro.webmanifest','/pro'],['manifest.json',undefined]]){
  const manifest=JSON.parse(read(file))
  assert.equal(manifest.id,id)
  for(const {src} of [...manifest.icons,...(manifest.shortcuts||[]).flatMap(item=>item.icons)]){
   assert.match(src,/\/polaris-v1-/)
   assert.deepEqual(fs.readFileSync(path.join(ROOT,src)),fs.readFileSync(path.join(ROOT,src.replace('polaris-v1-',''))))
  }
 }
})
