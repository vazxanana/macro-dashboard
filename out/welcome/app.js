if(location.hash && !['#home','#markets','#platform','#intelligence','#calendar','#news','#academy','#subscriptions','#support','#legal','#demo'].includes(location.hash))location.replace('/market-structure.html'+location.search+location.hash);
'use strict';
const $=id=>document.getElementById(id),els=s=>Array.from(document.querySelectorAll(s)),light=()=>document.documentElement.classList.contains('light');
const clocks=[['New York','America/New_York',-74,40.7,8,17],['London','Europe/London',-.1,51.5,8,17],['Tokyo','Asia/Tokyo',139.7,35.7,9,18],['Sydney','Australia/Sydney',151,-33.9,8,17],['Dubai','Asia/Dubai',55.27,25.2,8,17],['Singapore','Asia/Singapore',103.8,1.35,9,18]];
const clocksByZone=new Map();
function local(zone,seconds=false,now=new Date()){
 const key=zone+(seconds?'s':'m');
 if(!clocksByZone.has(key))clocksByZone.set(key,new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',...(seconds?{second:'2-digit'}:{})}));
 return clocksByZone.get(key).format(now)
}
let lastMinute=-1,clockTimer;
function tick(){
 if(document.hidden)return;
 const now=new Date(),minute=Math.floor(now.getTime()/60000);
 $('utc').textContent=local('UTC',true,now)+' UTC';
 if(lastMinute===minute)return;
 lastMinute=minute;
 els('[data-time]').forEach(e=>{
  const time=local(e.dataset.time,false,now);e.textContent=time;
  const state=e.nextElementSibling?.nextElementSibling;
  if(!state?.hasAttribute('data-window'))return;
  const zone=e.dataset.time,[,,,,start,end]=clocks.find(c=>c[1]===zone);
  const day=now.toLocaleDateString('en-US',{timeZone:zone,weekday:'short'}),hr=parseInt(time);
  const active=day!=='Sat'&&day!=='Sun'&&hr>=start&&hr<end;
  state.classList.toggle('up',active);state.textContent=active?'In window':'Outside'
 })
}
function clockState(){
 clearInterval(clockTimer);
 if(!document.hidden){lastMinute=-1;tick();clockTimer=setInterval(tick,1000)}
}
document.addEventListener('visibilitychange',clockState);
function theme(mode){
 document.documentElement.classList.toggle('light',mode);
 document.documentElement.dataset.theme=mode?'light':'dark';
 $('theme').innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">'+(mode?'<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z"/>':'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>')+'</svg>';
 
}
theme(false);
$('theme').onclick=()=>{theme(!light());paint()};
const earth=$('globe'),g=earth.getContext('2d'),rad=Math.PI/180;
let land=[],yaw=9,tilt=27,drag=null;
const pins=clocks.map(([name,zone,lon,lat])=>{
 const el=document.createElement('button');el.className='pin';el.dataset.open='sessions';el.innerHTML=name+'<small data-time="'+zone+'"></small>';$('cities').append(el);return {el,lon,lat};
});clockState();
function paint(){
 const w=earth.clientWidth,h=earth.clientHeight;if(!w||!land.length)return;
 const dpr=Math.min(devicePixelRatio||1,2),R=Math.min(w*.31,h*.361),cx=w*.503,cy=h*.5;
 earth.width=w*dpr;earth.height=h*dpr;g.scale(dpr,dpr);g.translate(cx,cy);
 const c=Math.cos(tilt*rad),s=Math.sin(tilt*rad),tone=light()?'29,35,44':'223,229,240';
 const ink=a=>'rgba('+tone+','+a+')';
 function project(l,b,z=1){let a=(l-yaw)*rad,m=b*rad,u=Math.cos(m)*Math.cos(a);return [R*z*Math.cos(m)*Math.sin(a),R*z*(s*u-c*Math.sin(m)),s*Math.sin(m)+c*u]}
 let seed=262;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 for(let i=0;i<960;i++){const x=(rand()-.5)*w,y=(rand()-.5)*h,r=Math.hypot(x,y)/R;if(r<1||r>1.67)continue;g.fillStyle=ink((1.67-r)*rand()*.8);g.fillRect(x,y,rand()*1.6,1.2)}
 function disc(r,fill){g.beginPath();g.arc(0,0,r,0,2*Math.PI);g.fillStyle=fill;g.fill()}
 let halo=g.createRadialGradient(0,0,R*.7,0,0,R*1.34);halo.addColorStop(0,ink(0));halo.addColorStop(.62,ink(.07));halo.addColorStop(1,ink(0));disc(R*1.34,halo);
 function orbit(a,sx,sy,front,alpha){g.save();g.rotate(a);g.strokeStyle=ink(alpha);g.lineWidth=.75;g.beginPath();g.ellipse(0,0,R*sx,R*sy,0,front?0:Math.PI,front?Math.PI:Math.PI*2);g.stroke();g.restore()}
 orbit(-.43,1.43,.42,false,.4);orbit(-.51,1.32,.69,false,.26);orbit(.46,1.36,.34,false,.25);
 const glass=g.createRadialGradient(-R*.27,-R*.52,0,0,0,R);
 const stops=light()?[[0,'#ffffffeb'],[.44,'#f5f6f7dd'],[.8,'#d2d6d9bc'],[.94,'#b7bec4de'],[.987,'#f8f9fab8'],[1,'#9da5ae']]:[[0,'#414a5ee6'],[.48,'#121824da'],[.81,'#070a12d9'],[.96,'#334055dd'],[1,'#b7c8e4']];
 stops.forEach(([t,fill])=>glass.addColorStop(t,fill));
 g.save();g.shadowOffsetY=R*.095;g.shadowColor=light()?'#171a2038':'#0008';g.shadowBlur=R*.18;disc(R,glass);g.restore();
 const rim=g.createLinearGradient(-R*.65,-R*.8,R*.65,R*.8);
 [[0,'#fff'],[.23,'#ffffff0a'],[.52,'#ffffff68'],[.76,'#ffffff05'],[1,'#fff']].forEach(([t,v])=>rim.addColorStop(t,v));
 g.strokeStyle=rim;g.lineWidth=R*.009;g.stroke();
 g.save();g.clip();g.rotate(-.47);
 const reflection=g.createLinearGradient(0,-R,0,-R*.1);reflection.addColorStop(0,'#ffffff47');reflection.addColorStop(1,'#ffffff00');
 g.fillStyle=reflection;g.beginPath();g.ellipse(0,-R*.68,R*1.22,R*.49,0,0,Math.PI*2);g.fill();g.restore();
 function curve(points,opacity,width=.55,dash=[]){g.beginPath();let last=false;for(let [x,y,z] of points){if(z<0){last=false;continue}if(last)g.lineTo(x,y);else g.moveTo(x,y);last=true}g.setLineDash(dash);g.strokeStyle=ink(opacity);g.lineWidth=width;g.stroke();g.setLineDash([])}
 for(let l=-180;l<180;l+=15)curve(Array.from({length:91},(_,i)=>project(l,i*2-90)),.15);
 for(let b=-75;b<=75;b+=15)curve(Array.from({length:181},(_,i)=>project(i*2,b)),.15);
 for(let i=0;i<land.length;i+=2){
  const [x,y,z]=project(land[i],land[i+1]);if(z<0)continue;
  let t=(.55+rand()*.45)*(.86-.32*y/R+.1*x/R);
  g.fillStyle=ink(Math.min(1,t));g.beginPath();g.arc(x,y,Math.max(.45,R*(.0032+.0016*rand())*(.52+.54*z)),0,Math.PI*2);g.fill()
 }
 function flare(x,y,large){const size=large?26:9;const beam=a=>large?(light()?"rgba(149,87,4,"+a+")":"rgba(255,202,128,"+a+")"):ink(a);const glow=g.createRadialGradient(x,y,0,x,y,size);glow.addColorStop(0,beam(.99));glow.addColorStop(.22,beam(.53));glow.addColorStop(1,ink(0));g.fillStyle=glow;g.fillRect(x-size,y-size,size*2,size*2);g.beginPath();g.arc(x,y,large?3:1.7,0,7);g.fillStyle=large?beam(1):light()?'#050505':'#fff';g.fill();if(large){g.beginPath();g.arc(x,y,7.3,0,7);g.strokeStyle=beam(.8);g.stroke()}}
 const coords=pins.map(p=>project(p.lon,p.lat));
 for(let [i,j,hgt] of [[0,1,.5],[1,4,.35],[4,5,.24],[0,4,.77],[1,5,.63],[2,3,.31],[1,2,.85],[0,3,.55]]){
  const a=coords[i],b=coords[j];if(a[2]<-.14||b[2]<-.14)continue;
  const pts=Array.from({length:91},(_,k)=>{const t=k/90;return [a[0]*(1-t)+b[0]*t,a[1]*(1-t)+b[1]*t-Math.sin(Math.PI*t)*R*hgt,1]});curve(pts,.71,1.05);flare(...pts[28].slice(0,2),false)
 }
 orbit(-.43,1.43,.42,true,.53);orbit(-.51,1.32,.69,true,.24);orbit(.46,1.36,.34,true,.41);
 for(let [a,t,sx,sy] of [[-.43,.41,1.43,.42],[-.43,2.58,1.43,.42],[.46,.74,1.36,.34],[-.51,1.82,1.32,.69]]){
 g.save();g.rotate(a);flare(Math.cos(t)*R*sx,Math.sin(t)*R*sy,false);g.restore()}
 const placed=[];
 pins.forEach(({el},i)=>{let [x,y,z]=coords[i];el.hidden=true;if(z<0)return;flare(x,y,true);
 const left=x<-R*.48||x+cx+96>w-6;
 if(placed.some(p=>Math.abs(y-p[1])<38&&Math.abs(x-p[0])<75&&Math.sign(p[0])===Math.sign(x)))return;
 if((i===5&&z<.22)||(w<570&&z<.14))return;
 el.classList.toggle('left',left);el.style.left=(cx+x)+'px';el.style.top=(cy+y)+'px';el.hidden=false;
 const at=el.getBoundingClientRect();
 if(at.left<5||at.right>innerWidth-5)el.classList.toggle('left',!left);
 placed.push([x,y])});
}
earth.onpointerdown=e=>{drag=[e.clientX,yaw];earth.setPointerCapture(e.pointerId)};
earth.onpointermove=e=>{if(drag){yaw=drag[1]-(e.clientX-drag[0])*.32;paint()}};
earth.onlostpointercapture=()=>drag=null;
earth.onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home'].includes(e.key)){e.preventDefault();yaw=e.key==='Home'?9:yaw+(e.key==='ArrowLeft'?-15:15);paint()}};
let spinFrame;
$('rotate').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 cancelAnimationFrame(spinFrame);
 const start=yaw,delta=Number(b.dataset.spin)||((9-yaw)%360+540)%360-180;
 const time=document.timeline.currentTime||0;
 function frame(now){
 if(drag)return;
 const t=document.documentElement.classList.contains('still')||matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.min(1,Math.max(0,(now-time)/440));
 yaw=start+delta*(1-(1-t)**3);paint();if(t<1)spinFrame=requestAnimationFrame(frame)
 }
 spinFrame=requestAnimationFrame(frame)
};
earth.ondblclick=()=>{yaw=9;paint()};
new ResizeObserver(paint).observe(earth);
const get=async path=>{const r=await fetch('/welcome/'+path,{cache:'no-store'});if(!r.ok)throw Error('Unavailable');return r.json()};
get('earth.json').then(j=>{land=j;paint()}).catch(()=>{earth.title='Globe unavailable. Session clocks are still available.'});
const instruments=['Gold','Nasdaq 100','Silver','EUR/USD','Bitcoin','S&P 500','GBP/USD','USD/JPY','AUD/USD','USD/CAD','USD/CHF','NZD/USD'];
const number=(n,d=2)=>n.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
let practicePrices;
function prices(){
 if(!practicePrices)practicePrices=get('sample.json').then(x=>{
  const closes=x.xau.slice(-150).map(b=>b[1]);
  if(closes.length!==150||!closes.every(Number.isFinite))throw Error('Missing practice data');
  return closes
 }).catch(err=>{practicePrices=null;throw err});
 return practicePrices
}
const modules=[
 ['Position sizing','Estimate the risk of a hypothetical trade.','Choose an account value, risk percentage and stop distance. Review the estimated size before recording your practice trade.','calc'],
 ['Astraea','See how a trading idea behaves on sample prices.','Try a simple moving average on gold. Change the lookback to see how often the latest closes sit above their trailing average.','average'],
 ['Markets','Compare currencies, metals, indices and Bitcoin.','Switch between the five markets above the chart and compare their price history.','markets'],
 ['Macro Desk','Follow the events behind the next trading session.','Check upcoming economic releases and compare reported values with the previous reading and forecast where available.','calendar'],
 ['ChronosTrade','Review trade outcomes and keep a trading journal.','Try a journal entry here. Entries stay in this browser tab and disappear on reload.','journal'],
 ['Charts','Inspect price history across multiple timeframes.','Select a symbol and range, then point at the chart to inspect individual hourly closes.','markets']
];
const lessons=[
 ['01','What does 1R mean?','R measures a result against the initial risk of a trade. If a hypothetical trade risks $50 and closes with a $100 gain after costs, it earned 2R. A stop order can fill at a worse price, so a loss can exceed 1R.'],
 ['02','How to read a drawdown','A drawdown measures the fall from an earlier peak. If a simulated account rises to $12,000 and then drops to $11,100, its drawdown is 7.5%. Looking only at closing balances can miss larger moves during a trade.'],
 ['03','When should you trust a backtest?','Check which data was used to choose the strategy. Try higher costs, include losing periods and keep later data untouched. Results from the same sample used to select rules can look much stronger than subsequent performance.'],
 ['04','How do market sessions overlap?','Compare the local clocks for London, New York and Tokyo. Daylight saving changes can shift the overlap between regions. A local business window does not guarantee that a particular exchange is open.']
];
$('modules').innerHTML=modules.map(([n,d],i)=>'<button data-tour="'+i+'" class="tile"><div class="row num">0'+(i+1)+' <span>↗</span></div><h3>'+n+'</h3><p>'+d+'</p></button>').join('');
$('lessons').innerHTML=lessons.map(([i,n,d])=>'<details><summary><span class="badge">'+i+'</span> &nbsp; '+n+'</summary><p>'+d+'</p></details>').join('');
function modal(s){
 $('body').innerHTML=s;
 const h=$('body').querySelector('h2');if(h)h.id='dialogTitle';
 if(!$('modal').open)$('modal').showModal();
 $('modal').scrollTop=0;$('close').focus({preventScroll:true});
}
$('close').onclick=()=>$('modal').close();$('modal').onclick=e=>{if(e.target===$('modal')){let b=e.target.getBoundingClientRect();if(e.clientX<b.left||e.clientY<b.top||e.clientX>b.right||e.clientY>b.bottom)$('modal').close()}};
function jump(k){$('modal').close();$(k).scrollIntoView({block:'start'});history.replaceState(null,'','#'+k)}
const btn=(k,n)=>'<button class="outline" data-open="'+k+'">'+n+' <span>↗</span></button>';
function tour(i=0){
 window.stopTour?.();
 let [n,d,p,k]=modules[i];
 modal('<h2>'+n+'</h2><p>'+p+'</p><div id="sample" class="mini"></div>'+btn(k,k==='average'?'Try moving averages':k==='journal'?'Try a journal entry':'Explore '+n)+'<div class="row"><button data-tour="'+(i+5)%6+'">← Previous</button><span class="fine">'+(i+1)+' / 6</span><button data-tour="'+(i+1)%6+'">Next →</button></div>');
 window.tourControls?.(i);let a=$('sample');
 if(i===0)a.innerHTML='<div class="row">Example account <b>$10,000</b></div><div class="row">Risk at 0.5% <b>$50</b></div>';
 else if(i===3)a.innerHTML='<p>Open the economic calendar to check scheduled events. Use the full calendar link for more countries and dates.</p>';
 else if(i===4)a.innerHTML='<span class="badge">Example journal</span><div class="row">Gold · London <b class="up">+1.5R</b></div><p>Waited for the candle to close before entering. Review the exit next time.</p>';
 else a.innerHTML='<p>Choose a symbol on the TradingView chart to inspect prices. Quotes may be delayed.</p>';
}
const journal=[];
function openTool(k){
 if(k==='login'){location.assign('/market-structure.html');return}

 if($(k)&&['markets','intelligence','calendar','news','support','platform','academy','subscriptions'].includes(k))return jump(k);
 if(k==='tour')return tour();
 if(k==='tools')modal('<h2>Trading tools</h2>'+btn('support','Help centre')+btn('calc','Position size calculator')+btn('sessions','Market sessions')+btn('average','Moving average lab')+btn('journal','Practice journal')+btn('calendar','Economic calendar')+btn('news','Market news'));
 if(k==='sources')modal('<h2>Data and sources</h2><p>TradingView supplies the prices, chart and currency heatmap. Availability and delays depend on the instrument. The moving-average lab uses fictional prices for practice. City clocks use your device time. TradingView also supplies the economic calendar and market headlines. Release times can change and data can be revised. Globe geography uses Natural Earth.</p>');
 if(k==='sessions'){
 modal('<h2>Market sessions</h2>'+clocks.map(([name,z,lon,lat,start,end])=>{
 const day=new Date().toLocaleDateString('en-US',{timeZone:z,weekday:'short'}),hr=parseInt(local(z)),inside=day!=='Sat'&&day!=='Sun'&&hr>=start&&hr<end;
 return '<div class="event"><b data-time="'+z+'">'+local(z)+'</b><span>'+name+'<br><small>'+start+':00 – '+end+':00 local</small></span><small data-window class="'+(inside?'up':'')+'">'+(inside?'In window':'Outside')+'</small></div>'
 }).join('')+'<p class="fine">Illustrative weekday trading windows in local time. Holidays, breaks and exchange-specific schedules are excluded. Drag the globe to rotate it.</p>');
 }
 if(k==='sentiment')modal('<h2>Reading the market</h2><p>Each displayed market gets one vote. A change above +0.10% over 24 hourly bars counts as rising, below −0.10% as falling. The rest count as flat. The larger directional group determines the label.</p><p>Currency strength compares the eight currencies against their geometric average using USD exchange rates. Positive readings indicate relative strength. Neither measure forecasts the next move.</p>');



 if(k==='average'){
 modal('<h2>Moving average lab</h2><p>Practice only · 100 simulated gold prices</p><label>Lookback <select id="look"><option>10</option><option selected>20</option><option>50</option></select></label><div class="mini" id="avg"></div><p class="fine">Each average uses the preceding bars, excluding the current close. This describes price history, not trade returns.</p>');
 const look=$('look'),result=$('avg');
 look.disabled=true;result.textContent='Loading practice prices…';
 prices().then(a=>{
 if(!look.isConnected)return;
 const test=()=>{let n=+look.value,hits=0,avg;for(let i=a.length-100;i<a.length;i++){avg=a.slice(i-n,i).reduce((a,b)=>a+b,0)/n;if(a[i]>avg)hits++}$('avg').innerHTML='<div class="big">'+hits+' / 100</div>closes above the average<p>Last average '+number(avg)+' · Latest close '+number(a.at(-1))+'</p>'};
 look.disabled=false;look.onchange=test;test()
 }).catch(()=>{if(result.isConnected)result.innerHTML='Practice prices unavailable. <button data-open="average">Retry</button>'})
 }
 if(k==='journal'){
 modal('<h2>Practice journal</h2><form id="entry"><label>Market<select id="instrument">'+instruments.map(name=>'<option>'+name+'</option>').join('')+'</select></label><label>Outcome in R<input type="number" id="outcome" step="0.01" required value="1"></label><label style="grid-column:1/-1">Review note<input maxlength="180" id="note" placeholder="What would you change?"></label><button class="cta small">Add entry</button></form><div id="entries"></div><p class="fine">Session only. Reloading deletes these practice entries.</p>');
 const list=()=>{$('entries').replaceChildren();journal.forEach(t=>{let div=document.createElement('div');div.className='mini';div.textContent=t;$('entries').prepend(div)})};list();$('entry').onsubmit=e=>{e.preventDefault();journal.push($('instrument').value+' · '+$('outcome').value+'R · '+$('note').value);$('note').value='';list()}
 }
 if(k==='calc'){
 modal('<h2>Position sizing</h2><form id="size">'+[['Account value ($)',10000],['Risk (%)',.5],['Entry price',2400],['Stop price',2395],['USD per point per unit',1],['Costs per unit ($)',0]].map(([n,v],i)=>'<label>'+n+'<input type="number" step="any" min="0" id="v'+i+'" required value="'+v+'"></label>').join('')+'</form><div class="mini" id="answer" aria-live="polite"></div><p class="fine">Illustrative USD calculation. Size equals the risk budget divided by loss per unit. Check contract specifications and round down to a permitted size. Gaps and slippage can increase losses.</p>');
 const calculate=()=>{let a=els('#size input').map(n=>n.valueAsNumber),[bal,p,entry,stop,unit,fee]=a,r=bal*p/100,l=Math.abs(entry-stop)*unit+fee;
 $('answer').innerHTML=a.every(Number.isFinite)&&Math.min(...a.slice(0,5))>0&&fee>=0&&p<=100&&entry!==stop&&Number.isFinite(r/l)?'<span class="fine">Illustrative position</span><div class="big">'+number(Math.floor(r/l*10000)/10000,4)+' units</div>Risk budget $'+number(r)+' · Loss per unit $'+number(l,4):'Enter positive values, distinct entry and stop prices, and risk up to 100%.'};
 $('size').oninput=calculate;$('size').onsubmit=e=>e.preventDefault();calculate()
 }
}
document.addEventListener('click',e=>{
 const el=e.target.closest('button');if(!el)return;const d=el.dataset;

 if(d.open)openTool(d.open);
 if(d.tour!==undefined)tour(+d.tour);



});


const feeds=els('[data-feed]');
function loadFeed(f){
 const url='/welcome/'+(light()?'light':'dark')+'-'+f.dataset.feed+'.html';
 if(f.getAttribute('src')!==url)f.src=url
}
const nearby='IntersectionObserver' in window?new IntersectionObserver(entries=>{
 for(const entry of entries)if(entry.isIntersecting){loadFeed(entry.target);nearby.unobserve(entry.target)}
},{rootMargin:'350px 0px'}):null;
for(const f of feeds){
 if(nearby&&f.dataset.feed!=='quotes')nearby.observe(f);
 else loadFeed(f)
}
$('theme').addEventListener('click',()=>feeds.filter(f=>f.hasAttribute('src')).forEach(loadFeed));
const newsFrame=$('newsFeed');
let newsUpdated=Date.now();
function refreshNews(){
 newsUpdated=Date.now();
 if(newsFrame.hasAttribute('src'))newsFrame.src=newsFrame.src;else loadFeed(newsFrame);
}
$('refreshNews').onclick=refreshNews;
newsFrame.addEventListener('load',()=>{newsUpdated=Date.now()});
function checkNews(){
 if(document.hidden||Date.now()-newsUpdated<300000||document.activeElement===newsFrame)return;
 const pos=newsFrame.getBoundingClientRect();
 if(pos.bottom>0 && pos.top<innerHeight)refreshNews()
}
setInterval(checkNews,30000);
document.addEventListener('visibilitychange',checkNews);
if(nearby)new IntersectionObserver(checkNews).observe(newsFrame);

(()=>{
 const bar=$('topbar'), nav=$('navigation'), hamburger=$('hamb'), compact=matchMedia('(max-width: 980px)');
 const triggers=els('#navigation .navTrigger'), links=els('#navigation a[href^="#"]');
 const lens=document.createElement('span');
 lens.className='navLens';lens.setAttribute('aria-hidden','true');nav.prepend(lens);
 const panel=t=>$(t.getAttribute('aria-controls'));
 let open=null,active=null,id=0;
 function highlight(){
  if(compact.matches||!active)return;
  const item=open||active;
  const x=item.getBoundingClientRect().left-nav.getBoundingClientRect().left;
  lens.style.width=item.offsetWidth+'px';lens.style.transform='translateX('+x+'px)';
 }
 function choose(t){
  open=t;
  triggers.forEach(b=>{
   b.setAttribute('aria-expanded',String(b===t));panel(b).hidden=b!==t;
  });highlight()
 }
 function mobile(value){
  choose(null);
  nav.classList.toggle('open',value);
  hamburger.setAttribute('aria-expanded',String(value));
  hamburger.setAttribute('aria-label',value?'Close navigation':'Open navigation');
 }
 function close(){if(open||nav.classList.contains('open'))mobile(false)}
 function track(){
  id=0;
  let current='#home';
  for(const name of ['markets','intelligence','calendar','news','platform','academy','subscriptions','support']){
   if($(name).getBoundingClientRect().top<=Math.min(innerHeight*.32,230))current='#'+name;
  }
  if(current==='#intelligence')current='#calendar';
  if(innerHeight+scrollY>=document.documentElement.scrollHeight-4)current='#support';
  for(const a of links){
   const match=a.hash===current;
   a.classList.toggle('active',match);
   if(match){active=a.closest('.navGroup')?.querySelector('.navTrigger')||a;a.setAttribute('aria-current','location')}
   else a.removeAttribute('aria-current')
  }
  triggers[0].classList.toggle('active',active===triggers[0]);
  highlight()
 }
 function queue(){if(!id)id=requestAnimationFrame(track)}
 triggers.forEach(t=>t.onclick=()=>choose(t===open?null:t));
 hamburger.onclick=()=>{mobile(!nav.classList.contains('open'));if(nav.classList.contains('open'))nav.querySelector('a').focus({preventScroll:true})};
 bar.addEventListener('click',e=>{
  const el=e.target.closest('button,a');
  if(!el||el===hamburger||el.classList.contains('navTrigger'))return;
  if(el.hasAttribute('data-open'))(compact.matches?hamburger:open)?.focus({preventScroll:true});
  close()
 });
 document.addEventListener('pointerdown',e=>{if(!bar.contains(e.target))close()});
 document.addEventListener('focusin',e=>{
  if(!bar.contains(e.target))close();
  else if(open&&!open.parentElement.contains(e.target))choose(null)
 });
 window.addEventListener('blur',close);
 bar.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
   if(open){const prev=open;choose(null);prev.focus()}
   else if(compact.matches){close();hamburger.focus()}
   return
  }
  if(!['ArrowDown','ArrowUp'].includes(e.key))return;
  const trigger=e.target.closest('.navTrigger');
  if(trigger)choose(trigger);
  if(!open)return;
  e.preventDefault();
  const items=Array.from(panel(open).querySelectorAll('a,button'));
  const i=items.indexOf(document.activeElement);
  items[(i<0?(e.key==='ArrowDown'?0:items.length-1):(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length)].focus()
 });
 compact.addEventListener('change',()=>{mobile(false);queue()});
 window.addEventListener('resize',queue);
 window.addEventListener('scroll',queue,{passive:true});
 window.addEventListener('hashchange',queue);
 document.fonts.ready.then(queue);track()
})();
