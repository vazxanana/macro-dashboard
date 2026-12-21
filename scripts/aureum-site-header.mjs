/* Render a single masthead into the product pages, before CSP generation. No runtime JS. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const files = [
 ['index.html','/'],['market-structure.html','/'],['charts-pro.html','/pro'],
 ['markets.html','/markets'],['macro-desk.html',''],['live.html',''],
 ['tester.html',''],['edge-lab.html',''],['backtest.html','']
];
const destinations = [['/','Desk'],['/pro','Charts'],['/markets','Markets']];
const css = 'aureum-site-header.css';
const mark = 'aureum-header-mark.svg';
const fingerprint = content => createHash('sha256').update(content).digest('hex').slice(0,10);
export function renderSiteHeaders(out) {
 const assets = path.join(out,'assets');
 const original = fs.readFileSync(path.join(assets,'aureum-mark.svg'),'utf8');
 const shape = name => {
  const d = original.match(new RegExp('id="aureum-'+name+'"[^>]+d="([^"]+)"'))?.[1];
  if (!d || !/^[MAZ0-9 .-]+$/.test(d)) throw Error('Invalid Aureum '+name+' path');
  return d;
 };
 // Same rear orbit geometry as Saturn (37x14, 34x12.8 at -24°).
 // Clean strokes and a restrained highlight keep the mark readable at 35px.
 const artwork = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="7 24 86 52">
 <defs>
  <linearGradient id="orbit" x2="1" y2="1"><stop stop-color="#557bcd"/><stop offset=".48" stop-color="#93b9ff"/><stop offset="1" stop-color="#657ed1"/></linearGradient>
  <radialGradient id="planet" cx="70%" cy="35%" r="65%"><stop stop-color="#2a3d6e"/><stop offset="1" stop-color="#0a1226"/></radialGradient>
 </defs>
 <g transform="rotate(-24 50 50)" fill="none" stroke="url(#orbit)">
  <ellipse cx="50" cy="50" rx="37" ry="14" opacity=".36" stroke-width="4"/>
  <ellipse cx="50" cy="50" rx="34" ry="12.8" stroke-width="3"/>
 </g>
 <g transform="translate(50 50) scale(.14) translate(-256 -262)">
  <path d="${shape('planet')}" fill="url(#planet)" stroke="#82adff" stroke-width="4"/><path d="${shape('rim')}" fill="#dce4f7"/>
 </g>
 <path d="M16 50A34 12.8 0 0 0 84 50" transform="rotate(-24 50 50)" fill="none" stroke="url(#orbit)" stroke-width="3" stroke-linecap="round"/>
 </svg>\n`;
 fs.writeFileSync(path.join(assets,mark),artwork);
 const style=fs.readFileSync(new URL('../assets/'+css,import.meta.url));
 fs.writeFileSync(path.join(assets,css),style);
 const cssUrl = '/assets/'+css+'?v='+fingerprint(style);
 const markUrl = '/assets/'+mark+'?v='+fingerprint(artwork);
 for (const [file,current] of files) {
  const target=path.join(out,file);
  let page=fs.readFileSync(target,'utf8');
  page=page.replace(/<link data-aureum-site-header [^>]+>\n?/g,'')
           .replace(/\r?\n?<!-- aureum-masthead:start -->[\s\S]*?<!-- aureum-masthead:end -->\n?/g,'');
  if(!/<\/head>/i.test(page)||!/<body\b[^>]*>/i.test(page))throw Error('Missing HTML shell: '+file);
  const links=destinations.map(([href,label])=>`<a href="${href}"${href===current?' aria-current="page"':''}>${label}</a>`).join('');
  const header=`<!-- aureum-masthead:start -->
<header class="aureum-site-header" aria-label="Aureum Desk site header">
 <a class="aureum-header-brand" href="/#home" aria-label="Aureum Desk home"><img src="${markUrl}" width="40" height="28" alt=""><span>Aureum <b>Desk</b></span></a>
 <nav aria-label="Aureum Desk main navigation">${links}</nav>
</header>
<!-- aureum-masthead:end -->\n`;
  page=page.replace(/<\/head>/i,`<link data-aureum-site-header rel="stylesheet" href="${cssUrl}">\n</head>`)
           .replace(/<body\b[^>]*>/i,body=>body+'\n'+header);
  fs.writeFileSync(target,page);
 }
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))renderSiteHeaders(path.resolve(process.argv[2]||'out'));
