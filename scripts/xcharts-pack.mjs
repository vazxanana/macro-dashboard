// Run after stamp-assets. Limit packing to X Charts classic deferred scripts.
// Keep py-run (which reads currentScript), templates and third-party code intact.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
// Clean checkouts can reuse matching committed bundles without installing dev tools.
const compiler = await import('esbuild').catch(e => {
  if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e;
  return null;
});
const dir = process.argv[2] || 'out';
const page = join(dir, 'charts-pro.html');
let html = readFileSync(page, 'utf8');
const packs = [
  ['drawing', 'ms-dialog', 'push'],
  ['studies', 'ms-script', 'cp-scripts'],
  ['workspace', 'cp-core', 'cp-picture'],
  ['canvas', 'charts-pro', 'ms-struct-assistant']
];
const tags = [...html.matchAll(/<script src="\/assets\/([\w.-]+)\.js\?v=([a-f0-9]{10})" defer><\/script>/g)];
const hash = data => createHash('sha256').update(data).digest('hex').slice(0,10);
let preload = '';
for (const [label, first, last] of packs) {
  const start = tags.findIndex(t => t[1] === first), end = tags.findIndex(t => t[1] === last);
  if (start < 0 || end < start) throw Error('Missing X Charts group ' + label);
  const files = tags.slice(start,end+1);
  const path = 'assets/xc-'+label+'.js';
  const sources = files.map(([tag,name,stamp],i) => {
    const input = readFileSync(join(dir,'assets',name+'.js'),'utf8').replace(/\r\n/g,'\n');
    if (hash(input) !== stamp || input.includes('document.currentScript')) throw Error('Check chart script '+name);
    if (i) html = html.replace(tag,'');
    return input;
  });
  const fingerprint = '/* xc-v1 '+createHash('sha256').update(JSON.stringify(sources)).digest('hex')+' */\n';
  let bundle;
  if (compiler) {
    // Preserve top-level bindings between classic scripts and keep license notices.
    bundle = fingerprint + sources.map(input=>compiler.transformSync(input,{
      minifyWhitespace:true, minifyIdentifiers:true, legalComments:'inline'
    }).code).join('\n;\n');
    writeFileSync(join(dir,path),bundle);
  } else {
    bundle = readFileSync(join(dir,path),'utf8').replace(/\r\n/g,'\n');
    if (!bundle.startsWith(fingerprint)) throw Error('Run npm ci before rebuilding changed X Charts scripts.');
  }
  const url = '/'+path+'?v='+hash(bundle);
  html = html.replace(files[0][0],'<script src="'+url+'" defer></script>');
  preload += '<link rel="preload" as="script" href="'+url+'">\n';
}
// Leave the responsive chart sheet directly before its phone breakpoint script.
const sheets = [...html.matchAll(/<link rel="stylesheet" href="\/assets\/([\w-]+)\.css\?v=([a-f0-9]{10})">/g)];
const styles = sheets.slice(sheets.findIndex(t=>t[1]==='cp-pine-syntax'),sheets.findIndex(t=>t[1]==='mx-site-theme')+1);
if (styles.map(x=>x[1]).join(' ') !== 'cp-pine-syntax pine-help soft cp-pine-editor mx-header-refinement mx-desk-glass companion mx-deep mx-liquid mx-site-theme') throw Error('Review chart stylesheet ordering');
const css = styles.map(([link,name,stamp],i)=>{
  const raw = readFileSync(join(dir,'assets',name+'.css'),'utf8').replace(/\r\n/g,'\n');
  if (hash(raw)!==stamp || /@import\b/.test(raw)) throw Error('Check chart stylesheet '+name);
  if (i) html = html.replace(link,'');
  return raw;
}).join('\n');
writeFileSync(join(dir,'assets/xc-tools.css'),css);
html = html.replace(styles[0][0],'<link rel="stylesheet" href="/assets/xc-tools.css?v='+hash(css)+'">');
html = html.replace('<meta name="viewport"',preload+'<meta name="viewport"');
writeFileSync(page,html);
