'use strict';
// Server-rendered exclusively after the tester session's owner check.
function render(nonce){return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>AureumDesk · Development</title>
<style nonce="${nonce}">
*{box-sizing:border-box}body{margin:0;color:#e8ecec;background:#0a0e12;font:15px/1.5 system-ui,sans-serif;color-scheme:dark}
main{width:min(1120px,94%);margin:auto;padding:24px 0 54px}
header,nav,.line,.row{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
header,.line{justify-content:space-between}header{padding-bottom:20px;border-bottom:1px solid #29313a}
strong{font-size:18px;letter-spacing:-.6px}small,.tag,th{font:12px/1.5 ui-monospace,monospace;color:#a6b3be}
.tag{color:#e1c48b;letter-spacing:1.6px;text-transform:uppercase}
h1{font-size:clamp(28px,4vw,44px);line-height:1.12;letter-spacing:-1.6px;margin:12px 0}
h2{font-size:19px;margin:0 0 10px;letter-spacing:-.5px}p{color:#a7b3bd;margin:5px 0 16px}
button,input,textarea,select{font:inherit;border:1px solid #35404b;background:#10171e;color:inherit;border-radius:9px;padding:10px 13px;min-width:0;max-width:100%}
button{cursor:pointer;font-weight:550}button:hover,select:hover{border-color:#d9bd87}button:disabled{opacity:.5;cursor:default}
.primary,nav [aria-pressed=true]{background:#e4c891;color:#151619;border-color:#e4c891}
button:focus-visible,input:focus-visible,textarea:focus-visible,select:focus-visible{outline:2px solid #7ae2cd;outline-offset:3px}
nav{margin:22px 0 18px;gap:6px}nav button{flex:1}
article,aside,details{background:#10161d;border:1px solid #27313a;border-radius:16px;padding:22px;min-width:0}
.grid{display:grid;grid-template-columns:minmax(0,1fr) 315px;gap:16px;margin-top:18px}
label{display:block;color:#b6c1ca;font-size:14px;margin:12px 0 6px}
aside select,aside input,textarea{width:100%;background:#090e13}textarea{resize:vertical;min-height:144px;margin:4px 0 9px}
pre{white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.6 ui-monospace,monospace;color:#d9e8ef}
#answer{margin-top:22px;padding-top:16px;border-top:1px solid #303943}
.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:20px 0}
.stats div{border-left:2px solid #40505a;padding-left:13px}.stats b{display:block;font:550 23px/1.6 system-ui}
#chart{width:100%;height:160px;display:block;margin:10px 0}
#state,.mint{color:#7adac3}.warn{color:#ffb596}summary{cursor:pointer}
table{width:100%;border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums}th,td{text-align:right;border-bottom:1px solid #28333d;padding:10px 5px}td:first-child,th:first-child{text-align:left}
.scroll{overflow:auto}#status{margin-top:10px}#status:empty{margin:0}
[hidden]{display:none!important}.gap{margin-top:16px}
@media(max-width:780px){main{width:92%;padding-top:16px}.grid{grid-template-columns:1fr}nav{display:grid;grid-template-columns:1fr 1fr}.stats{grid-template-columns:1fr 1fr}article,aside{padding:16px}input,textarea,select{font-size:16px}header{gap:4px}small{font-size:11px}.row{gap:7px}.stats b{font-size:20px}button{min-height:43px}#chart{height:115px}}
</style>
<main>
<header><strong>AureumDesk <span class="tag"> / Development</span></strong><button id="settings">AI settings ↓</button></header>
<nav aria-label="Research tools"><button aria-pressed="true">Obsidian V3</button><button>Edge Lab</button><button>Saturn</button><button>Astraea</button></nav>
<section id="research">
<article>
<div class="line"><div><div class="tag" id="kicker">Historical simulation</div><h1 id="title">Obsidian V3</h1></div>
<div class="row"><select id="market" aria-label="Market"><option value="">All markets</option><option value="xau">Gold</option><option value="nas100">Nasdaq 100</option></select>
<select id="side" aria-label="Direction"><option value="">Both directions</option><option value="1">Long</option><option value="-1">Short</option></select></div></div>
<p id="history" role="status">Loading private history…</p>
<div id="metrics" hidden>
<div class="stats" id="stats"></div>
<div id="equity"><small>CUMULATIVE R · CLOSED TRADES IN EXIT ORDER</small><canvas id="chart" role="img" aria-label="Simulated cumulative R by exit"></canvas></div>
<div id="lab" hidden><h2>Filter combinations</h2>
<p>Ranked by average R in the first 70% of entry times. The final 30% is shown separately. Trades open at the split are excluded from training. Overlapping groups and prior research can bias results.</p>
<div class="scroll"><table><thead><tr><th>Market / side / UTC</th><th>Train n</th><th>R/trade</th><th>Later n</th><th>R/trade</th></tr></thead><tbody id="rows"></tbody></table></div>
<small id="sample"></small></div>
<div class="line gap"><small>After costs · 1R = initial risk</small><button id="review">Prepare Saturn review ↓</button></div>
</div></article></section>
<div class="grid">
<article>
<div class="tag" id="modeLabel">Saturn · Chat</div>
<h2 class="gap" id="askTitle">Research question</h2>
<div id="codeMode" class="row" hidden><select id="lang" aria-label="Language"><option value="pine">Pine v6</option><option value="python">Python</option></select><select id="kind" aria-label="Type"><option>indicator</option><option>strategy</option></select></div>
<label for="prompt">Preview the full message before sending</label>
<textarea autocomplete="off" maxlength="2000" id="prompt" placeholder="How should I test whether a session filter is robust?"></textarea>
<div class="line"><small id="count">0 / 2000</small><button class="primary" id="send" disabled>Ask Saturn</button></div>
<p id="status" role="status"></p>
<div id="answer" hidden><div class="line"><small id="source"></small><button id="copy">Copy</button></div><pre id="result"></pre><p id="explain"></p></div>
</article>
<aside>
<div class="line"><h2>AI settings</h2><small id="state">Local only</small></div>
<label for="provider">Provider</label><select id="provider"><option value="local">Local analytics</option><option value="nvidia">NVIDIA Developer</option></select>
<div id="credentials" hidden>
<label for="key">Free Developer key</label><input id="key" type="password" maxlength="206" autocomplete="off" spellcheck="false" placeholder="Session only">
<button class="gap" id="check">Connect &amp; test</button>
<p class="gap">The test sends one sample question to NVIDIA. Use only a free development key. No paid fallback.</p></div>
<div class="gap"><small id="limit">Checking shared allowance…</small></div>
<p class="gap">Nemotron 3.5 Lightning · Owner testing</p>
<small>Only your current message and built-in instructions go to NVIDIA. History stays local unless you include it. No execution or automatic trading.</small>
</aside></div>
</main>
<script nonce="${nonce}">
'use strict';
const $=id=>document.getElementById(id);
let trades=[],tab=0,summary='',busy=false,connected=false,epoch=0;
$('settings').onclick=()=>{$('provider').scrollIntoView({block:'center'});$('provider').focus();};
const drafts={code:'',chat:''};
const buttons=Array.from(document.querySelectorAll('nav button'));
const sum=a=>a.reduce((n,r)=>n+r.R,0);
const avg=a=>a.length?(sum(a)/a.length).toFixed(3):'—';
const marketName=x=>x==='xau'?'Gold':'Nasdaq 100';
const date=t=>new Date(t*1000).toISOString().slice(0,10);
function draw(){
 if(tab>1||!trades.length)return;
 const a=trades.filter(r=>(!$('market').value||r.market===$('market').value)&&(!$('side').value||r.side===Number($('side').value)));
 $('metrics').hidden=!a.length;
 if(!a.length){$('history').textContent='No closed trades for these filters.';return;}
 const split=a[Math.floor(a.length*.7)].t;
 const c=[0];let peak=0,dd=0;
 for(const r of a.slice().sort((x,y)=>x.endT-y.endT)){const v=c.at(-1)+r.R;c.push(v);peak=Math.max(v,peak);dd=Math.max(dd,peak-v);}
 const period=date(a[0].t)+' – '+date(a.at(-1).t);
 $('history').textContent=period+' · Simulated trades after costs · Entry dates';
 const stats={'Closed trades':a.length,'Net R':sum(a).toFixed(2),'Win rate':(100*a.filter(r=>r.R>0).length/a.length).toFixed(1)+'%','Max drawdown':dd.toFixed(2)+'R'};
 $('stats').replaceChildren();
 for(const [k,v] of Object.entries(stats)){const box=document.createElement('div'),label=document.createElement('small'),n=document.createElement('b');label.textContent=k;n.textContent=v;box.append(label,n);$('stats').append(box);}
 summary='Evaluate this after-cost historical simulation for overfitting. Suggest one independent test. No trading instructions. '+period+' · '+$('market').selectedOptions[0].text+' · '+$('side').selectedOptions[0].text+' '+JSON.stringify(stats);
 if(!tab){
  const el=$('chart'),ctx=el.getContext('2d'),w=el.width=el.clientWidth*2,h=el.height=el.clientHeight*2;
  const lo=Math.min(...c),hi=Math.max(...c),y=v=>12+(hi-v)/(hi-lo||1)*(h-24);
  ctx.strokeStyle='#29353f';ctx.lineWidth=2;
  for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(0,12+(h-24)*i/4);ctx.lineTo(w,12+(h-24)*i/4);ctx.stroke();}
  ctx.beginPath();c.forEach((v,i)=>ctx.lineTo(w*i/(c.length-1),y(v)));ctx.strokeStyle='#79dac1';ctx.lineWidth=3;ctx.stroke();
  const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,'#79dac137');g.addColorStop(1,'#79dac100');ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.fillStyle=g;ctx.fill();return;
 }
 const groups=[];
 for(const m of ['xau','nas100'])for(const side of [1,-1])for(const start of [0,6,12,18]){
  const list=a.filter(r=>r.market===m&&r.side===side&&Math.floor((r.t%86400)/21600)===start/6);
  const x=list.filter(r=>r.endT<split),z=list.filter(r=>r.t>=split);
  if(x.length>=30)groups.push({label:marketName(m)+' / '+(side===1?'Long':'Short')+' / '+start+'–'+(start+6),x,z});
 }
 groups.sort((a,b)=>sum(b.x)/b.x.length-sum(a.x)/a.x.length);
 $('rows').replaceChildren();
 const note=groups.length+' groups with 30+ training trades. Later sample starts '+new Date(split*1000).toISOString().slice(0,16).replace('T',' ')+' UTC.';
 $('sample').textContent=note;summary+=' '+note+' Market, side, UTC hours, train n, train R/trade, later n, later R/trade:';
 for(const {label,x,z} of groups){const tr=document.createElement('tr'),values=[label,x.length,avg(x),z.length,avg(z)];for(const v of values){const td=document.createElement('td');td.textContent=v;tr.append(td);}$('rows').append(tr);summary+=' '+values.join(', ')+';';}
}
function select(i){
 if((tab===3)!==(i===3)){
  $('answer').hidden=true;
  const previous=tab===3?'code':'chat',next=i===3?'code':'chat';
  drafts[previous]=$('prompt').value;$('prompt').value=drafts[next];$('prompt').oninput();
 }
 tab=i;buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
 $('research').hidden=i>1;$('lab').hidden=i!==1;$('equity').hidden=i!==0;
 $('title').textContent=i===1?'Edge Lab':'Obsidian V3';$('kicker').textContent=i===1?'V3 · Market × direction × session':'Historical simulation';
 $('codeMode').hidden=i!==3;$('modeLabel').textContent=i===3?'Astraea · Code':'Saturn · Chat';
 $('askTitle').textContent=i===3?'Draft code for review':'Research question';
 $('send').textContent=i===3?'Draft code':'Ask Saturn';draw();
}
buttons.forEach((b,i)=>b.onclick=()=>select(i));
$('market').onchange=$('side').onchange=draw;window.addEventListener('resize',draw);
$('review').onclick=()=>{if((tab===3?drafts.chat:$('prompt').value).trim()&&!confirm('Replace the current chat prompt with this review?'))return;select(2);$('prompt').value=summary;$('prompt').oninput();$('prompt').focus();};
$('prompt').oninput=()=>$('count').textContent=$('prompt').value.length+' / 2000';
async function post(data){
 const res=await fetch('/api/tester',{method:'POST',headers:{'Content-Type':'application/json'},cache:'no-store',redirect:'error',body:JSON.stringify({action:'nemotronDev',...data})});
 const value=await res.json();if(!res.ok)throw Error(value.error||'Request unavailable.');return value;
}
async function limits(){try{const s=await post({mode:'status'});$('limit').textContent=s.callsRemaining+' shared requests left today · resets 00:00 UTC';}catch{$('limit').textContent='Shared allowance unavailable';}}
function reset(){
 epoch++;connected=false;$('send').disabled=true;$('key').value='';$('key').disabled=false;
 $('credentials').hidden=$('provider').value==='local';$('state').textContent=$('credentials').hidden?'Local only':'Disconnected';
 $('check').textContent='Connect & test';$('status').textContent='';$('answer').hidden=true;$('result').textContent='';$('explain').textContent='';
}
$('provider').onchange=reset;
window.addEventListener('pagehide',()=>{$('provider').value='local';reset();drafts.code=drafts.chat='';$('prompt').value='';});
async function run(test){
 if(busy)return;
 if(test&&connected){reset();return;}
 if(!test&&!connected)return;
 const key=$('key').value.trim(),prompt=test?'Reply with the single word Ready. No actions.':$('prompt').value.trim();
 if(!key.startsWith('nvapi-')||!prompt||prompt.length>2000){$('status').textContent='Enter a developer key and a valid prompt.';return;}
 const mode=test||tab!==3?'chat':$('lang').value+'-'+$('kind').value,stamp=epoch;
 busy=true;$('send').disabled=$('check').disabled=true;$('key').disabled=true;$('answer').hidden=true;
 $('status').textContent='Waiting for NVIDIA…';$('state').textContent='Testing…';
 try{
  const result=await post({mode,key,prompt,developer:true});
  if(epoch!==stamp)return;
  connected=true;$('status').textContent=test?'NVIDIA connection verified.':'';
  if(!test&&((tab===3)===(mode!=='chat'))){$('answer').hidden=false;$('result').textContent=result.code||result.reply;$('explain').textContent=result.explanation||'';$('source').textContent=mode==='chat'?'SATURN · NVIDIA':'ASTRAEA · REVIEW ONLY';}
 }catch(e){if(epoch===stamp){connected=false;$('status').textContent=e.message;}}
 finally{busy=false;$('check').disabled=false;$('send').disabled=!connected;$('key').disabled=connected;
 if(epoch===stamp){$('check').textContent=connected?'Disconnect':'Connect & test';$('state').textContent=connected?'Connected':'Disconnected';}limits();}
}
$('check').onclick=()=>run(true);$('send').onclick=()=>run(false);
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('result').textContent);$('copy').textContent='Copied';}catch{$('copy').textContent='Select text to copy';}setTimeout(()=>$('copy').textContent='Copy',1500);};
limits();
fetch('/api/data?p=obsidian/v3.json',{cache:'no-store'}).then(r=>r.ok?r.json():Promise.reject()).then(v=>{
 trades=v.records.filter(r=>['xau','nas100'].includes(r.market)&&[1,-1].includes(r.side)&&['target','stopped','time'].includes(r.status)&&Number.isFinite(r.R)&&Number.isFinite(r.t)&&Number.isFinite(r.endT)&&r.endT>=r.t&&Number.isFinite(r.entry)&&Number.isFinite(r.stop)&&r.entry!==r.stop)
  // Match assets/mosha-sop.js costed(records,true,'obsidian3') before aggregating.
  .map(r=>({...r,R:r.R-(r.market==='nas100'?0.000054*r.entry:0.20)/Math.abs(r.entry-r.stop)})).sort((a,b)=>a.t-b.t);
 if(!trades.length)throw Error();draw();
}).catch(()=>{$('history').textContent='V3 history unavailable. Refresh after signing in. Chat and drafting are separate.';});
</script></html>`;}
module.exports={render};
