if(location.hash && !['#home','#markets','#platform','#intelligence','#academy','#support','#legal','#demo'].includes(location.hash))location.replace('/market-structure.html'+location.search+location.hash);
'use strict';
const $=id=>document.getElementById(id),els=s=>Array.from(document.querySelectorAll(s)),light=()=>document.documentElement.classList.contains('light');
const clocks=[['New York','America/New_York',-74,40.7,8,17],['London','Europe/London',-.1,51.5,8,17],['Tokyo','Asia/Tokyo',139.7,35.7,9,18],['Sydney','Australia/Sydney',151,-33.9,8,17],['Dubai','Asia/Dubai',55.27,25.2,8,17],['Singapore','Asia/Singapore',103.8,1.35,9,18]];
function local(zone,seconds=false){return new Date().toLocaleTimeString('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',...(seconds?{second:'2-digit'}:{})})}
function tick(){
 $('utc').textContent=local('UTC',true)+' UTC';
 els('[data-time]').forEach(e=>e.textContent=local(e.dataset.time));
}
setInterval(tick,1000);tick();
function theme(mode){
 document.documentElement.classList.toggle('light',mode);
 document.documentElement.dataset.theme=mode?'light':'dark';
 $('theme').innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">'+(mode?'<path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z"/>':'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>')+'</svg>';
 
}
theme(false);
$('theme').onclick=()=>{theme(!light());paint()};
$('navigation').append(document.querySelector('.signin').cloneNode(true));
function menu(b){$('navigation').classList.toggle('open',b);$('hamb').setAttribute('aria-expanded',b);$('hamb').textContent=b?'×':'☰'}
$('hamb').onclick=()=>menu(!$('navigation').classList.contains('open'));
$('navigation').onclick=()=>menu(false);
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});
document.addEventListener('click',e=>{if(!e.target.closest('header'))menu(false)});
const earth=$('globe'),g=earth.getContext('2d'),rad=Math.PI/180;
let land=[],yaw=9,tilt=27,drag=null;
const pins=clocks.map(([name,zone,lon,lat])=>{
 const el=document.createElement('button');el.className='pin';el.dataset.open='sessions';el.innerHTML=name+'<small data-time="'+zone+'"></small>';$('cities').append(el);return {el,lon,lat};
});tick();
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
get('earth.json').then(j=>{land=j;paint()});
const markets={xau:['Gold','XAU/USD',2,'◆','#e5bc6c'],nas100:['Nasdaq 100','NAS100',2,'▥','#80bfff'],xag:['Silver','XAG/USD',3,'◇','#c7cdd5'],eurusd:['EUR/USD','EUR/USD',5,'€','#90a6fd'],btc:['Bitcoin','BTC/USD',2,'₿','#f8a344'],spx500:['S&P 500','SPX500',2],gbpusd:['GBP/USD','GBP/USD',5],usdjpy:['USD/JPY','USD/JPY',3],audusd:['AUD/USD','AUD/USD',5],usdcad:['USD/CAD','USD/CAD',5],usdchf:['USD/CHF','USD/CHF',5],nzdusd:['NZD/USD','NZD/USD',5]};
let data={},hist=[],selected='xau',period=120,heatPeriod=24;
const number=(n,d=2)=>n.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}),percent=n=>(n>0?'+':'')+n.toFixed(2)+'%',tone=n=>n<0?'down':'up',keys=()=>Object.keys(markets).filter(k=>data[k]?.length),last=k=>data[k].at(-1)[1],move=(k,n=24)=>100*(last(k)/(data[k].at(-n-1)||data[k][0])[1]-1),money=(k,n)=>number(n,markets[k][2]),dateStr=t=>new Date(t*1000).toLocaleString('en-GB',{timeZone:'UTC',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+' UTC';
function spark(k){let a=data[k].slice(-42).map(b=>b[1]),min=Math.min(...a),max=Math.max(...a);return '<svg viewBox="0 0 84 29" aria-hidden="true"><polyline points="'+a.map((v,i)=>i*2+','+(26-23*(v-min)/(max-min||1))).join(' ')+'" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.4"/></svg>'}
function series(a,w,h,right,el,id,col){
 let v=a.map(x=>x[1]),min=Math.min(...v),max=Math.max(...v),X=i=>6+i*(w-right-6)/(a.length-1),Y=n=>15+(h-45)*(max-n)/(max-min||1);
 const path=v.map((n,i)=>(i?'L':'M')+X(i).toFixed(1)+' '+Y(n).toFixed(1)).join(' ');
 let s='<defs><linearGradient id="'+id+'" x1="0" x2="0" y1="0" y2="1"><stop stop-color="'+col+'" stop-opacity=".32"/><stop offset="1" stop-color="'+col+'" stop-opacity="0"/></linearGradient></defs>';
 const label=(x,y,t,align='start')=>'<text fill="var(--mut)" font-family="Inter" font-size="'+(innerWidth<650?17:12)+'" text-anchor="'+align+'" x="'+x+'" y="'+y+'">'+t+'</text>';
 for(let i=0;i<5;i++){let n=min+(max-min)*i/4;s+='<path stroke="var(--line)" d="M6 '+Y(n)+'H'+(w-right)+'"/>'+label(w-1,Y(n)+4,id!=='qfill'?number(n,0)+'%':money(selected,n),'end')}
 for(let i=0;i<5;i++){let j=Math.round(i*(a.length-1)/4);s+=label(X(j),h-5,a[j][0],i===0?'start':i===4?'end':'middle')}
 el.innerHTML=s+'<path d="'+path+'V'+(h-26)+'H6Z" fill="url(#'+id+')"/><path d="'+path+'" stroke="'+col+'" stroke-width="2.2" fill="none" stroke-linejoin="round"/><circle cx="'+X(v.length-1)+'" cy="'+Y(v.at(-1))+'" r="4" fill="'+col+'"/><path id="'+id+'hover" stroke="var(--mut)" stroke-dasharray="3 3" />';
}
function chart(){
 const k=selected,a=data[k].slice(-period-1),n=move(k,period);
 $('symbol').value=k;$('price').innerHTML='<b>'+money(k,last(k))+'</b><span class="'+tone(n)+'">'+percent(n)+'</span>';
 series(a.map(([t,v])=>[new Date(t*1000).toLocaleString('en-GB',period===24?{hour:'2-digit',minute:'2-digit',timeZone:'UTC'}:{month:'short',day:'numeric',timeZone:'UTC'}),v]),700,255,100,$('line'),'qfill','var(--accent)');
 $('feed').innerHTML='<span>'+'Simulation'+' · Hourly bars</span><span>Last bar '+dateStr(a.at(-1)[0])+'</span>';
 $('line').onpointermove=e=>{let b=$('line').getBoundingClientRect(),x=e.clientX-b.left,j=Math.max(0,Math.min(a.length-1,Math.round((x/b.width*700-6)/594*(a.length-1))));$('qfillhover').setAttribute('d','M'+(6+594*j/(a.length-1))+' 5V225');$('tip').hidden=false;$('tip').style.left=Math.min(x,b.width-155)+'px';$('tip').innerHTML=dateStr(a[j][0])+'<br>'+money(k,a[j][1])};
 $('line').onpointerleave=()=>{$('tip').hidden=true;$('qfillhover').removeAttribute('d')};
}
function heat(){
 $('heat').innerHTML=keys().map(k=>{let n=move(k,heatPeriod);return '<button data-market="'+k+'" style="--tint:color-mix(in srgb,var(--'+tone(n)+') '+Math.min(38,8+Math.abs(n)*8)+'%,var(--card))">'+markets[k][0]+'<b class="'+tone(n)+'">'+percent(n)+'</b></button>'}).join('')
}
function render(){
 if(!keys().includes(selected))selected=keys()[0];
 $('symbol').innerHTML=keys().map(k=>'<option value="'+k+'">'+markets[k][0]+'</option>').join('');
 $('ticker').innerHTML=keys().slice(0,5).map(k=>{let [name,sym,d,icon,color]=markets[k],n=move(k);return '<button class="quote" data-market="'+k+'" title="'+dateStr(data[k].at(-1)[0])+' · 24 bars"><span><label><span class="symbol" style="--metal:'+color+'">'+icon+'</span>'+name+'</label><b>'+money(k,last(k))+'</b></span><span class="'+tone(n)+'">'+spark(k)+'<small>'+(n>=0?'↗ ':'↘ ')+percent(n)+'</small></span></button>'}).join('');
 chart();heat();
 let up=keys().filter(k=>move(k)>.1).length,dn=keys().filter(k=>move(k)<-.1).length,flat=keys().length-up-dn;
 $('mood').innerHTML='<div class="row"><span class="'+(up>dn?'up':dn>up?'down':'')+'">'+(up>dn?'Bullish':up<dn?'Bearish':'Neutral')+' breadth</span><span class="fine" style="margin:0">'+keys().length+' markets</span></div><div class="bar">'+[up,flat,dn].map((n,i)=>n?'<i style="flex:'+n+';background:var(--'+['up','mut','down'][i]+')"></i>':'').join('')+'</div><div class="row fine"><span>'+up+' rising</span><span>'+flat+' flat</span><span>'+dn+' falling</span></div>';
 const fx=[['USD',1],...keys().filter(k=>k.length===6&&k.includes('usd')).map(k=>[k.replace('usd','').toUpperCase(),(1+move(k)/100)**(k.startsWith('usd')?-1:1)])];
 const avg=fx.reduce((s,x)=>s+Math.log(x[1]),0)/fx.length;fx.forEach(x=>x[1]=100*(Math.log(x[1])-avg));fx.sort((a,b)=>b[1]-a[1]);
 $('strength').innerHTML=fx.map(([cc,n])=>'<div><div class="row">'+cc+'<span class="'+tone(n)+'">'+percent(n)+'</span></div><div class="track"><i style="width:'+Math.min(100,50+50*n/Math.max(.001,...fx.map(x=>Math.abs(x[1]))))+'%"></i></div></div>').join('');
 briefing();
}
$('symbol').onchange=e=>{selected=e.target.value;chart()};
function tabs(id,fn){els('#'+id+' button').forEach(b=>b.setAttribute('aria-pressed',b.classList.contains('active')));$(id).onclick=e=>{const chosen=e.target.closest('button');if(!chosen)return;let a=els('#'+id+' button');a.forEach(b=>{b.classList.toggle('active',b===chosen);b.setAttribute('aria-pressed',b===chosen)});fn(a.indexOf(chosen))}}
tabs('ranges',i=>{period=[24,120,720][i];chart()});tabs('heatTabs',i=>{heatPeriod=[24,120,720][i];heat()});
async function update(){try{const fresh=await get('sample.json');if(fresh.xau?.length){data=fresh;render()}}catch{if(!data.xau)$('ticker').textContent='Quotes unavailable. Please reload to retry.'}}
update();
const calendar=[['2027-01-05T15:00Z','Job openings','US job openings and hiring data for November 2026.'],['2027-01-08T13:30Z','Employment report','US payrolls, unemployment and earnings for December 2026.'],['2027-01-13T13:30Z','Consumer inflation','December change in the US Consumer Price Index.'],['2027-01-14T13:30Z','Producer inflation','December change in prices received by US producers.'],['2027-01-27T00:00Z','Federal Reserve meeting','Second day of the scheduled 26–27 January FOMC meeting. Dates remain tentative.']];
let utc=true;
function events(){
 $('zone').textContent=(utc?'UTC':'Local time')+' ⇄';
 $('events').innerHTML=calendar.map(([t,n],i)=>{let d=new Date(t),opts={timeZone:utc||i===4?'UTC':undefined};return '<button class="event" data-event="'+i+'"><time>'+d.toLocaleDateString('en-GB',{...opts,day:'2-digit',month:'short'})+'</time><span>'+n+'</span><small>'+(i===4?'Day 2':d.toLocaleTimeString('en-GB',{...opts,hour:'2-digit',minute:'2-digit'}))+' ↗</small></button>'}).join('')
}
events();$('zone').onclick=()=>{utc=!utc;events()};
let note='';
function briefing(){
 const editorial='<p>Fictional hourly prices for practice. No live data.</p>';
 let a=keys().slice(0,5).sort((a,b)=>move(b)-move(a)),leader=a[0],lag=a.at(-1),gain=a.filter(k=>move(k)>0).length;
 const title=gain===a.length?'All five markets rise, led by '+markets[leader][0]:gain===0?markets[lag][0]+' leads a broad decline':markets[leader][0]+' leads a mixed session';
 const copy=markets[leader][0]+' moved '+percent(move(leader))+' over its last 24 hourly bars. '+markets[lag][0]+' trailed the group at '+percent(move(lag))+'.';
 $('asof').textContent=new Date(Math.max(...a.map(k=>data[k].at(-1)[0]))*1000).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
 $('briefing').innerHTML='<h4>'+title+'</h4><p>'+copy+'</p><p class="fine">Simulated price summary · Sessions can close at different times.</p>';
 note='<h2>Sample briefing</h2>'+editorial+'<h3>Illustrative moves</h3><p>'+copy+'</p><div class="mini">'+a.map(k=>'<div class="row"><span>'+markets[k][0]+'<br><small class="fine">'+dateStr(data[k].at(-1)[0])+'</small></span><b class="'+tone(move(k))+'">'+percent(move(k))+'</b></div>').join('')+'</div><p>The gap between the strongest and weakest move was '+(move(leader)-move(lag)).toFixed(2)+' percentage points. Markets use different trading hours, so their measurement windows can differ.</p><p class="fine">Calculated from hourly closes. This preview uses a rules-based summary.</p>';
}
$('readNote').onclick=()=>modal(note);
const modules=[
 ['Position sizing','Estimate the risk of a hypothetical trade.','Choose an account value, risk percentage and stop distance. Review the estimated size before recording your practice trade.','calc'],
 ['Astraea','See how a trading idea behaves on sample prices.','Try a simple moving average on gold. Change the lookback to see how often the latest closes sit above their trailing average.','average'],
 ['Markets','Compare currencies, metals, indices and Bitcoin.','Pick an instrument on the heatmap to see its price chart. Switch between one day, one trading week and a longer history.','markets'],
 ['Macro Desk','Follow the events behind the next trading session.','Review scheduled economic releases in UTC or your local time. Open any event for its reporting period and source.','intelligence'],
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
 else if(i===3)a.innerHTML=calendar.slice(0,3).map(([t,n])=>'<div class="row">'+n+'<span class="fine">'+dateStr(Date.parse(t)/1000)+'</span></div>').join('');
 else if(i===4)a.innerHTML='<span class="badge">Example journal</span><div class="row">Gold · London <b class="up">+1.5R</b></div><p>Waited for the candle to close before entering. Review the exit next time.</p>';
 else a.innerHTML=keys().slice(0,3).map(k=>'<div class="row">'+markets[k][0]+' <span class="'+tone(move(k))+'">'+spark(k)+'</span>'+money(k,last(k))+'</div>').join('')
}
const journal=[];
function openTool(k){
 if(k==='login'){location.assign('/market-structure.html');return}

 if($(k)&&['markets','intelligence','support','platform','academy'].includes(k))return jump(k);
 if(k==='tour')return tour();
 if(k==='tools')modal('<h2>Trading tools</h2>'+btn('support','Help centre')+btn('calc','Position size calculator')+btn('sessions','Market sessions')+btn('average','Moving average lab')+btn('journal','Practice journal')+btn('intelligence','Economic calendar'));
 if(k==='sources')modal('<h2>Data and sources</h2><p>Charts, heatmaps, moving averages and summaries use fictional hourly prices. These are practice examples, not live quotes. City clocks use your device time. The illustrative calendar links to the US Bureau of Labor Statistics and Federal Reserve. Globe geography uses Natural Earth.</p>');
 if(k==='sessions'){
 modal('<h2>Market sessions</h2>'+clocks.map(([name,z,lon,lat,start,end])=>{
 const day=new Date().toLocaleDateString('en-US',{timeZone:z,weekday:'short'}),hr=parseInt(local(z)),inside=day!=='Sat'&&day!=='Sun'&&hr>=start&&hr<end;
 return '<div class="event"><b data-time="'+z+'">'+local(z)+'</b><span>'+name+'<br><small>'+start+':00 – '+end+':00 local</small></span><small class="'+(inside?'up':'')+'">'+(inside?'In window':'Outside')+'</small></div>'
 }).join('')+'<p class="fine">Illustrative weekday trading windows in local time. Holidays, breaks and exchange-specific schedules are excluded. Drag the globe to rotate it.</p>');
 }
 if(k==='sentiment')modal('<h2>Reading the market</h2><p>Each displayed market gets one vote. A change above +0.10% over 24 hourly bars counts as rising, below −0.10% as falling. The rest count as flat. The larger directional group determines the label.</p><p>Currency strength compares the eight currencies against their geometric average using USD exchange rates. Positive readings indicate relative strength. Neither measure forecasts the next move.</p>');



 if(k==='average'){
 modal('<h2>Moving average lab</h2><p>Gold · Hourly closes · 100 recent observations</p><label>Lookback <select id="look"><option>10</option><option selected>20</option><option>50</option></select></label><div class="mini" id="avg"></div><p class="fine">Each average uses the preceding bars, excluding the current close. This describes price history, not trade returns.</p>');
 const test=()=>{let n=+$('look').value,a=data.xau.map(b=>b[1]),hits=0,avg;for(let i=a.length-100;i<a.length;i++){avg=a.slice(i-n,i).reduce((a,b)=>a+b,0)/n;if(a[i]>avg)hits++}$('avg').innerHTML='<div class="big">'+hits+' / 100</div>closes above the average<p>Last average '+number(avg)+' · Latest close '+number(a.at(-1))+'</p>'};
 $('look').onchange=test;if(data.xau)test()
 }
 if(k==='journal'){
 modal('<h2>Practice journal</h2><form id="entry"><label>Market<select id="instrument">'+keys().map(k=>'<option>'+markets[k][0]+'</option>').join('')+'</select></label><label>Outcome in R<input type="number" id="outcome" step="0.01" required value="1"></label><label style="grid-column:1/-1">Review note<input maxlength="180" id="note" placeholder="What would you change?"></label><button class="cta small">Add entry</button></form><div id="entries"></div><p class="fine">Session only. Reloading deletes these practice entries.</p>');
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
 if(d.market){selected=d.market;chart();jump('markets')}
 if(d.event!==undefined){let [date,note,desc]=calendar[+d.event];modal('<h2>'+note+'</h2><p>'+desc+'</p><div class="mini">'+(+d.event===4?'26–27 January 2027':dateStr(Date.parse(date)/1000)+' · 2027')+'</div><p>Confirm the schedule with the <a href="'+(+d.event===4?'https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm':'https://www.bls.gov/schedule/2027/01_sched.htm')+'" target="_blank" rel="noopener">official calendar ↗</a>.</p>')}

});


const navLinks=els('#navigation a');
function activeSection(){
 let active=navLinks[0];
 for(const link of navLinks)if(document.querySelector(link.hash).getBoundingClientRect().top<=125)active=link;
 if(innerHeight+scrollY>=document.documentElement.scrollHeight-3)active=navLinks.at(-1);
 navLinks.forEach(a=>{a.classList.toggle('active',a===active);if(a===active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')})
}
window.addEventListener('scroll',activeSection,{passive:true});activeSection();

