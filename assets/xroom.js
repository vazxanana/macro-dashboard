(()=>{
const root=document.createElement('aside');root.id='xr';document.body.append(root);
root.innerHTML='<section hidden><header><div class="xr-headline"><span class="xr-instrument" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><div><strong>Chart room</strong><span class="xr-count"></span></div></div><div class="xr-seats" aria-hidden="true"></div><button data-a="close" aria-label="Close room controls">×</button></header><div class="xr-start"><button data-a="create">Create private room</button><label>Invitation<input class="xr-code" placeholder="Paste invite link or code"></label><button data-a="join">Join room</button></div><div class="xr-live" hidden><div class="xr-actions"><button data-a="invite">Copy invite</button><button data-a="lock">Lock</button><button data-a="leave">Leave</button></div><div class="xr-members"></div><div class="xr-log" aria-live="polite"></div><form><input maxlength="800" placeholder="Message room" aria-label="Message room"><button>Send</button></form></div><small role="status"></small></section><div class="xr-call" hidden><span class="xr-faces"></span><button data-a="mic">Mic off</button><button data-a="chat">Chat</button><button data-a="pin">Pin candle</button><button data-a="unfollow" hidden>Leave view</button></div>';
const q=s=>root.querySelector(s),panel=q('section'),call=q('.xr-call'),log=q('.xr-log'),status=text=>q('small').textContent=text;
let socket,code='',me='',host='',people=[],follow='',mic=null,muted=true,desired=false,retry=0,seq=0,focused=null,armed=false,lastView='',recent=new Map(),pointMode=false,lastPoint=0;
const peers=new Map(),audioEls=new Map(),wired=new WeakSet(),cx=()=>window.XRoomCharts?.active(),send=m=>{if(socket?.readyState===1)socket.send(JSON.stringify(m))};
const btn=(s,fn)=>{const b=document.createElement('button');b.textContent=s;b.onclick=fn;return b};
function roomCode(s){return (s.trim().match(/(?:^|[#&]room=)([a-f0-9]{32})(?:$|&)/)||[])[1]||''}
const initial=roomCode(location.hash);if(initial){q('.xr-code').value=initial;panel.hidden=false}
function view(){const c=cx(),r=c?.chart.timeScale().getVisibleRange();if(!r||!Number.isFinite(r.from)||c.replay?.())return null;return {market:c.market(),tf:c.interval(),from:r.from-c.TZ,to:r.to-c.TZ}}
function apply(v,point){
 if(!v||!window.XRoomCharts?.select(v.market,v.tf))return;const token=++seq;
 function seek(n){if(seq!==token||!desired)return;const c=cx();if(c&&c.market()===v.market&&c.interval()===v.tf&&c.bars().length){
 try{c.chart.timeScale().setVisibleRange({from:v.from+c.TZ,to:v.to+c.TZ});if(point)display(point);return}catch{}}
 if(n<18)setTimeout(()=>seek(n+1),150)}
 setTimeout(()=>seek(0),120);
}
const marker=document.createElement('span');marker.className='xr-marker';marker.hidden=true;document.body.append(marker);let markerTimer;
function display(m){const c=cx();if(!c||c.market()!==m.view.market||c.interval()!==m.view.tf)return;const x=c.chart.timeScale().timeToCoordinate(m.time+c.TZ),y=c.series.priceToCoordinate(m.price);if(x==null||y==null)return;
 const r=c.el.getBoundingClientRect();if(x<0||y<0||x>r.width||y>r.height)return;marker.style.left=r.left+x+'px';marker.style.top=r.top+y+'px';marker.textContent=(m.name||people.find(p=>p.id===m.from)?.name||'Pointer')+' · '+c.fmt(m.price);marker.hidden=false;clearTimeout(markerTimer);markerTimer=setTimeout(()=>marker.hidden=true,2200)}
let exploring=false,levelNote=null,compared=false,mutedCue=false;
const memberLevels=new Map(),watched=new Set(),activity=[],lastQuotes=new Map();
let selectedLevel='',levelLine,levelSeries;
function clearLevel(){if(levelLine)try{levelSeries.removePriceLine(levelLine)}catch{}levelLine=null}
function inspectLevel(id){clearLevel();const l=memberLevels.get(id),c=cx();if(!l||!c)return;
 if(l.view.market!==c.market()){status('Open '+l.view.market.toUpperCase()+' to see this level.');return}
 selectedLevel=id;levelSeries=c.series;levelLine=c.series.createPriceLine({price:l.price,color:layerColor(id),lineWidth:2,lineStyle:2,axisLabelVisible:true,title:l.name});status(l.name+' · '+l.text)}
function explore(){if(!follow||exploring)return;seq++;exploring=true;q('[data-a=unfollow]').textContent='Back to presenter'}
function wire(){const c=cx();if(!c||wired.has(c))return;wired.add(c);function point(p){const v=view();if(!v||c!==cx()||!p.point||!Number.isFinite(p.time))return null;const price=c.series.coordinateToPrice(p.point.y);return Number.isFinite(price)?{view:v,time:p.time-c.TZ,price}:null}
 c.chart.subscribeCrosshairMove(p=>{const pt=point(p);if(pt&&pointMode&&Date.now()-lastPoint>90){lastPoint=Date.now();send({type:'pointer',...pt})}});
 c.chart.subscribeClick(p=>{const pt=point(p);if(levelNote!==null&&pt){send({type:'level',...pt,text:levelNote});levelNote=null;return}if(armed&&pt){send({type:'pin',...pt,text:'Pinned candle'});armed=false;q('[data-a=pin]').textContent='Pin candle';panel.hidden=false}});
 let hold,touch;
 c.el.addEventListener('pointerdown',e=>{explore();if(e.pointerType!=='touch')return;touch=[e.clientX,e.clientY];hold=setTimeout(()=>{pointMode=true;const r=c.el.getBoundingClientRect(),t=c.chart.timeScale().coordinateToTime(e.clientX-r.left),price=c.series.coordinateToPrice(e.clientY-r.top);if(Number.isFinite(t)&&Number.isFinite(price))send({type:'pointer',view:view(),time:t-c.TZ,price})},420)});
 c.el.addEventListener('pointermove',e=>{if(me&&pointMode&&Date.now()-lastPoint>85){const r=c.el.getBoundingClientRect(),time=c.chart.timeScale().coordinateToTime(e.clientX-r.left),price=c.series.coordinateToPrice(e.clientY-r.top);if(Number.isFinite(time)&&Number.isFinite(price)){lastPoint=Date.now();send({type:'pointer',view:view(),time:time-c.TZ,price})}}if(touch&&Math.hypot(e.clientX-touch[0],e.clientY-touch[1])>9)clearTimeout(hold)});
 for(const evt of ['pointerup','pointercancel','pointerleave'])c.el.addEventListener(evt,()=>{clearTimeout(hold);if(touch)pointMode=false;touch=null});
 c.el.addEventListener('wheel',explore,{passive:true})}
function unfollow(){exploring=false;seq++;follow='';q('[data-a=unfollow]').hidden=true;render()}
function render(){
 const seats=q('.xr-seats');seats.replaceChildren();seats.hidden=!me;
 for(const p of people){const seat=document.createElement('span');seat.dataset.member=p.id;seat.title=p.name;seat.textContent=p.name.slice(0,1).toUpperCase();seats.append(seat)}
 q('.xr-count').textContent=me?people.length+' of 5 connected':'Private voice room';tabs.get('People').textContent='People · '+people.length;document.getElementById('cp-b-room').textContent=me?'Room · '+people.length+'/5':'Room';q('.xr-members').replaceChildren();q('.xr-faces').replaceChildren();
 for(const p of people){const b=btn((p.mic?'● ':'○ ')+p.name+(p.id===host?' · host':'')+(p.id===me?' · you':follow===p.id?' · following':' · follow'),()=>{if(p.id===me)return;exploring=false;follow=p.id;q('[data-a=unfollow]').hidden=false;q('[data-a=unfollow]').textContent='Following '+p.name+' ×';apply(recent.get(follow));render()});const group=document.createElement('div');group.append(b);if(p.id!==me){const compare=btn('Hold compare',()=>{});let original;
 const finish=()=>{if(!original)return;const restore=original;original=null;compared=false;apply(restore)};
 compare.onpointerdown=e=>{const v=recent.get(p.id);if(!v||!(original=view()))return;compare.setPointerCapture(e.pointerId);compared=true;apply(v)};
 compare.onpointerup=compare.onpointercancel=compare.onlostpointercapture=finish;group.append(compare)}
 if(memberLevels.has(p.id))group.append(btn('View level',()=>inspectLevel(p.id)));q('.xr-members').append(group);const face=btn(p.name.slice(0,1).toUpperCase(),()=>{panel.hidden=false;b.click()});face.dataset.member=p.id;face.title=p.name;face.setAttribute('aria-label',p.name);q('.xr-faces').append(face)}
 q('[data-a=lock]').hidden=host!==me}
function item(m){const row=document.createElement('div'),name=document.createElement('b');name.textContent=m.name;const time=document.createElement('time');time.textContent=new Date(m.at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});const message=document.createElement('span');message.textContent=m.text;row.append(name,time,message);
 if(m.type==='pin')row.append(btn('↗ '+m.view.market.toUpperCase()+' · '+m.view.tf+' · '+m.price.toFixed(3),()=>{unfollow();apply(m.view,m)}));
 if(m.type==='pin')row.append(btn('Replay decision',()=>{const u=new URL('backtest.html',location.href);u.search=new URLSearchParams({roomMarket:m.view.market,roomTf:m.view.tf,roomTime:m.time});window.open(u,'_blank','noopener')}));
 log.append(row);while(log.children.length>100)log.firstChild.remove();log.scrollTop=log.scrollHeight}
let audioContext;const meters=new Map();
function meter(id,stream){try{audioContext||=new AudioContext();const source=audioContext.createMediaStreamSource(stream),node=audioContext.createAnalyser();node.fftSize=256;source.connect(node);meters.set(id,{node,source,buf:new Uint8Array(256)})}catch{}}
function unmeter(id){const m=meters.get(id);if(m)m.source.disconnect();meters.delete(id)}
setInterval(()=>{let peak=0;for(const [id,{node,buf}] of meters){node.getByteTimeDomainData(buf);if(me&&id!=='test:local')for(const sample of buf)peak=Math.max(peak,Math.abs(sample-128));const loud=buf.some(v=>Math.abs(v-128)>7);const face=[...q('.xr-faces').children].find(e=>e.dataset.member===id);face?.classList.toggle('xr-speaking',loud);[...q('.xr-seats').children].find(e=>e.dataset.member===id)?.classList.toggle('xr-speaking',loud)}if(me)q('.xr-instrument').style.setProperty('--signal',Math.min(1,peak/40))},180);
const zones=new Map(),localLinks=new WeakMap(),hiddenLayers=new Set();
const layers=document.createElement('details');layers.className='xr-layers';q('.xr-live').prepend(layers);
const layerColor=id=>['#68c9ba','#ad98ed','#f0ad71','#70a9df','#d987a8'][Array.from(id).reduce((n,c)=>(n*31+c.charCodeAt(0))>>>0,0)%5];
function markMessage(z){return {type:'r',t1:z.t1,p1:z.p1,t2:z.t2,p2:z.p2}}
function zoneList(){
 const caption=document.createElement('summary');caption.textContent='Shared layers · '+zones.size;layers.replaceChildren(caption);
 if(!zones.size){const hint=document.createElement('small');hint.textContent='Select a rectangle on your chart and choose Share with room.';layers.append(hint)}
 for(const author of new Set([...zones.values()].map(z=>z.author))){
   const entries=[...zones.values()].filter(z=>z.author===author),header=document.createElement('div');header.className='xr-layer-head';
   header.textContent=entries[0].name;header.style.borderLeftColor=layerColor(author);
   header.append(btn(hiddenLayers.has(author)?'Show':'Hide',()=>{if(hiddenLayers.has(author))hiddenLayers.delete(author);else hiddenLayers.add(author);zoneList();window.msDrawRepaint?.()}));layers.append(header);
   for(const z of entries){
     const row=document.createElement('div');row.className='xr-layer-row';row.textContent=z.market.toUpperCase()+' · '+Math.min(z.p1,z.p2).toFixed(3)+' – '+Math.max(z.p1,z.p2).toFixed(3);
     row.append(btn(author===me?'Unshare':'Copy to my chart',()=>{
       if(author===me){send({type:'unshare',key:z.key});return}
       if(window.MSDraw?.copyRoomZone(z.market,z)){status('Independent copy saved to your '+z.market.toUpperCase()+' chart.')}
     }));row.append(btn(watched.has(z.key)?'Watching':'Watch touch',()=>send({type:'watch',key:z.key})));layers.append(row)
   }
 }
}
window.XRZones={
 ready:()=>!!me,
 share(market,d){
   if(!me||d.type!=='r')return;let link=localLinks.get(d);
   if(!link||link.code!==code||!zones.has(link.key)){link={code,key:crypto.randomUUID()};localLinks.set(d,link)}
   link.starting=true;this.changed(market,d,false);link.starting=false;
 },
 changed(market,d,drag,old){
   if(!me||!d)return;const link=localLinks.get(old||d);
   if(!link||link.code!==code||!link.starting&&!zones.has(link.key))return;
   localLinks.set(d,link);if(drag&&Date.now()-link.sent<100)return;link.sent=Date.now();
   send({type:'zone',key:link.key,market,t1:d.t1,t2:d.t2,p1:d.p1,p2:d.p2,drag})
 },
 paint(c,x,geo,W,H){
   if(!me||c.replay?.())return;
   for(const z of zones.values()){
     if(z.market!==c.market()||hiddenLayers.has(z.author))continue;
     const g=geo(markMessage(z));if(!g)continue;
     const l=Math.min(g.x1,g.x2),r=Math.max(g.x1,g.x2),t=Math.min(g.y1,g.y2),b=Math.max(g.y1,g.y2);
     if(r<0||l>W||t>H||b<0)continue;
     const color=layerColor(z.author);x.save();x.fillStyle=color+'28';x.fillRect(l,t,r-l,b-t);x.strokeStyle=color;x.lineWidth=2;x.strokeRect(l,t,r-l,b-t);
     x.font='600 11px system-ui';const text=z.name+' · shared',labelX=Math.max(1,l),labelY=Math.max(15,t);
     x.fillStyle=color;x.fillRect(labelX,labelY-15,x.measureText(text).width+10,15);x.fillStyle='#112032';x.textBaseline='bottom';x.fillText(text,labelX+5,labelY);x.restore()
   }
 }
};
function drop(id){unmeter(id);peers.get(id)?.pc.close();peers.delete(id);audioEls.get(id)?.remove();audioEls.delete(id)}
function peer(id){if(peers.has(id))return peers.get(id);const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}]}),tx=me<id?pc.addTransceiver('audio',{direction:'sendrecv'}):null;
 const p={pc,tx,pending:[],chain:Promise.resolve()};peers.set(id,p);if(mic&&tx)tx.sender.replaceTrack(mic.getAudioTracks()[0]).catch(()=>{});
 pc.onicecandidate=e=>{if(e.candidate)send({type:'signal',to:id,data:{ice:e.candidate}})};
 pc.ontrack=e=>{const a=document.createElement('audio');a.autoplay=true;a.setAttribute('playsinline','');a.muted=deaf;a.srcObject=new MediaStream([e.track]);root.append(a);audioEls.set(id,a);meter(id,a.srcObject);a.play().catch(()=>status('Click Enable audio to hear the call.'))};
 if(me<id)p.chain=p.chain.then(async()=>{await pc.setLocalDescription(await pc.createOffer());send({type:'signal',to:id,data:{sdp:pc.localDescription}})}).catch(()=>status('Voice connection interrupted.'));
 return p}
function signal(m){if(!people.some(p=>p.id===m.from))return;const p=peer(m.from),d=m.data||{};
 p.chain=p.chain.then(async()=>{if(d.sdp){await p.pc.setRemoteDescription(d.sdp);for(const c of p.pending)await p.pc.addIceCandidate(c);p.pending=[];
 if(d.sdp.type==='offer'){p.tx=p.pc.getTransceivers()[0];p.tx.direction='sendrecv';if(mic)await p.tx.sender.replaceTrack(mic.getAudioTracks()[0]);await p.pc.setLocalDescription(await p.pc.createAnswer());send({type:'signal',to:m.from,data:{sdp:p.pc.localDescription}})}}
 else if(d.ice){if(p.pc.remoteDescription)await p.pc.addIceCandidate(d.ice);else p.pending.push(d.ice)}}).catch(()=>status('Voice negotiation failed. Rejoin to retry.'))}
let micBusy=false;
async function enableAudio(){
 XRoomRelay.unlock();audioContext?.resume().catch(()=>{});
 const results=await Promise.allSettled([...audioEls.values()].map(a=>a.play()));
 if(results.some(r=>r.status==='rejected'))status('Playback blocked. Check this site’s sound permission and tap Enable audio again.');
}
async function microphone(){
 if(micBusy||!me)return;micBusy=true;const connection=socket;const button=q('[data-a=mic]');button.disabled=true;
 try{
  XRoomRelay.unlock();
  if(!mic||mic.getAudioTracks()[0]?.readyState==='ended'){
   const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
   if(!me||socket!==connection){stream.getTracks().forEach(t=>t.stop());return}
   const track=stream.getAudioTracks()[0];track.enabled=false;mic=stream;muted=true;
   track.onended=()=>{if(mic!==stream)return;muted=true;XRoomRelay.enable(false);send({type:'mic',on:false});button.textContent='Retry mic';status('Microphone disconnected. Select an input and tap Retry mic.')};
   await XRoomRelay.start(stream,encode=>{if(muted||socket?.bufferedAmount>32000)return;
    const to=people.filter(p=>p.id!==me&&peers.get(p.id)?.pc.connectionState!=='connected').map(p=>p.id);
    if(to.length)send({type:'audio',to,frame:encode()})}).catch(()=>status('Voice relay unavailable in this browser.'));
   if(socket!==connection||mic!==stream)return;
   await Promise.allSettled([...peers.values()].map(p=>p.tx?.sender.replaceTrack(track)));
   unmeter(me);meter(me,stream)
  }
  audioContext?.resume().catch(()=>{});muted=!muted;mic.getAudioTracks()[0].enabled=!muted;XRoomRelay.enable(!muted);
  send({type:'mic',on:!muted});button.textContent=muted?'Mic off':'Mic on'
 }catch(e){status(e.name==='NotAllowedError'?'Microphone blocked. Allow microphone access in the browser’s site settings.':'Microphone unavailable. Check the selected input and try again.');panel.hidden=false}
 finally{micBusy=false;button.disabled=false}
}
function clear(){exploring=compared=false;levelNote=null;selectedLevel='';clearLevel();memberLevels.clear();lastQuotes.clear();watched.clear();activity.length=0;bias=null;zones.clear();hiddenLayers.clear();window.msDrawRepaint?.();relaySeen.clear();XRoomRelay.close();unmeter(me);for(const id of peers.keys())drop(id);mic?.getTracks().forEach(t=>t.stop());mic=null;muted=true;armed=false;me=host=follow='';people=[];recent.clear();seq++;marker.hidden=true;q('[data-a=mic]').textContent='Mic off';q('[data-a=pin]').textContent='Pin candle';q('[data-a=unfollow]').hidden=true;call.hidden=q('.xr-live').hidden=true;q('.xr-start').hidden=false;render()}
function connect(value){if(socket&&socket.readyState<2)return;code=value;if(!code){status('Paste a valid invitation.');return}stopTest();retryButton.hidden=true;desired=true;XRoomRelay.unlock();status('Connecting…');
 const ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/api/xroom?room='+code);socket=ws;
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.type==='welcome'){me=m.id;activity.splice(0,activity.length,...(m.events||[]));for(const key of m.alerts||[])watched.add(key);for(const l of m.levels||[])memberLevels.set(l.from,l);toolsPane();showPane('Chat');zones.clear();for(const z of m.zones||[])zones.set(z.key,z);zoneList();window.msDrawRepaint?.();retry=0;log.replaceChildren();m.history.forEach(item);call.hidden=q('.xr-live').hidden=false;q('.xr-start').hidden=true;lastView='';status(wasDropped?'Reconnected · microphone off.':'Hold P to point on the chart.');wasDropped=false;wire()}
 if(m.type==='activity'){activity.push(m);if(activity.length>30)activity.shift();toolsPane()}
 if(m.type==='bias'){bias=m;toolsPane()}if(m.type==='watch'){watched.add(m.key);lastQuotes.delete(m.key);zoneList()}
 if(m.type==='level'){memberLevels.set(m.from,m);if(selectedLevel===m.from)inspectLevel(m.from);render()}
 if(m.type==='pin'&&m.touch){watched.delete(m.touch);zoneList();if(!mutedCue)try{audioContext||=new AudioContext();const osc=audioContext.createOscillator(),gain=audioContext.createGain();gain.gain.value=.035;osc.connect(gain);gain.connect(audioContext.destination);osc.start();osc.stop(audioContext.currentTime+.12)}catch{}}
 if(m.type==='zone'){lastQuotes.delete(m.zone.key);zones.set(m.zone.key,m.zone);zoneList();window.msDrawRepaint?.()}if(m.type==='unshare'){watched.delete(m.key);lastQuotes.delete(m.key);zones.delete(m.key);zoneList();window.msDrawRepaint?.()}if(m.type==='zoneError')status(m.text);if(m.type==='roster'){people=m.people;host=m.host;q('[data-a=lock]').textContent=m.locked?'Unlock':'Lock';for(const id of peers.keys())if(!people.some(p=>p.id===id))drop(id);if(follow&&!people.some(p=>p.id===follow))unfollow();render();if(window.RTCPeerConnection)people.filter(p=>p.id!==me).forEach(p=>peer(p.id));lastView=''}
 if(m.type==='audio'&&people.some(p=>p.id===m.from)){relaySeen.set(m.from,Date.now());if(!deaf&&XRoomRelay.play(m.from,m.frame))q('.xr-call').dataset.voice='relay';}if(m.type==='signal')signal(m);if(m.type==='chat'||m.type==='pin')item(m);if(m.type==='view'){recent.set(m.from,m.view);if(follow===m.from&&!exploring&&!compared)apply(m.view)}if(m.type==='pointer'&&m.from!==me)display(m)};
 ws.onclose=e=>{wasDropped=desired;clear();retryButton.hidden=!desired||e.code===4003;if(e.code===4003){desired=false;status(e.reason);return}if(desired&&retry++<5){status('Reconnecting…');setTimeout(()=>{if(desired)connect(code)},Math.min(5000,500*retry))}else status(desired?'Could not connect. Sign in and try again.':'Left room.')}}
document.getElementById('cp-b-room').onclick=()=>panel.hidden=!panel.hidden;q('form')?.addEventListener('submit',e=>{e.preventDefault();const input=q('form input');send({type:'chat',text:input.value});input.value=''});
const relaySeen=new Map();let deaf=false,testStream=null,testEpoch=0,testTimer=0,wasDropped=false;
const level=document.createElement('meter');level.min=0;level.max=1;level.hidden=true;level.setAttribute('aria-label','Microphone input');
function stopTest(){testEpoch++;clearInterval(testTimer);unmeter('test:local');testStream?.getTracks().forEach(t=>t.stop());testStream=null;level.hidden=true;testBtn.textContent='Test mic'}
const testBtn=btn('Test mic',async()=>{
 if(testStream){stopTest();status('Microphone test ended.');return}
 const epoch=++testEpoch;status('Requesting microphone…');
 try{
   const stream=await navigator.mediaDevices.getUserMedia({audio:true});
   if(epoch!==testEpoch){stream.getTracks().forEach(t=>t.stop());return}
   testStream=stream;meter('test:local',stream);await audioContext.resume();
   if(epoch!==testEpoch)return;
   testBtn.textContent='Stop test';level.hidden=false;status('Speak to check input. This test stays on your device.');
   const start=Date.now();testTimer=setInterval(()=>{
     const m=meters.get('test:local');if(m){m.node.getByteTimeDomainData(m.buf);level.value=Math.min(1,Math.max(...m.buf.map(v=>Math.abs(v-128)))/64)}
     if(panel.hidden||Date.now()-start>15000){stopTest();status('Microphone test ended.')}
   },100)
 }catch{if(epoch===testEpoch){stopTest();status('Microphone unavailable. Check browser permissions and the selected input.')}}
});
q('.xr-start').append(testBtn,level);
const health=document.createElement('details');health.className='xr-health';const summary=document.createElement('summary');summary.textContent='Call quality';health.append(summary);q('.xr-live').prepend(health);
const metrics=document.createElement('div');health.append(metrics);
const listen=btn('Mute room audio',()=>{deaf=!deaf;if(!deaf)enableAudio();audioEls.forEach(a=>a.muted=deaf);listen.textContent=deaf?'Unmute room audio':'Mute room audio';refreshHealth()});health.append(listen);
let reading=false;
async function refreshHealth(){
 if(!health.open||panel.hidden||!me||reading)return;
 reading=true;const rows=[];
 try{rows.push('Your mic '+(muted?'off':'on')+' · room audio '+(deaf?'muted':'on'));
 for(const p of people.filter(p=>p.id!==me)){
   const pc=peers.get(p.id)?.pc;let path=Date.now()-(relaySeen.get(p.id)||0)<2500?'Room relay':pc?.connectionState==='connected'?'Direct':'Awaiting audio';
   if(path==='Direct'){const stats=await pc.getStats();const pair=[...stats.values()].find(r=>r.type==='candidate-pair'&&r.state==='succeeded'&&r.nominated);
    if(Number.isFinite(pair?.currentRoundTripTime))path+=' · '+Math.round(pair.currentRoundTripTime*1000)+' ms round trip'}
   rows.push(p.name+' · '+(p.mic?'mic on':'mic off')+' · '+path);
 }
 metrics.replaceChildren(...rows.map(t=>{const line=document.createElement('div');line.textContent=t;return line}))
 }catch{}finally{reading=false}
}
health.ontoggle=refreshHealth;setInterval(refreshHealth,1500);
const retryButton=btn('Reconnect to room',()=>{retry=0;connect(code)});retryButton.hidden=true;q('.xr-start').append(retryButton);
const nav=document.createElement('nav');nav.className='xr-nav';nav.setAttribute('aria-label','Room sections');q('.xr-live').prepend(nav);
const desk=document.createElement('div');desk.className='xr-decisions';nav.after(desk);let bias=null;
function toolsPane(){
 const previousNote=desk.querySelector('input')?.value||'';
 let card;const title=(t,style)=>{card=document.createElement('div');card.className='xr-module '+style;desk.append(card);const h=document.createElement('strong');h.textContent=t;card.append(h)};
 desk.replaceChildren();title('Blind bias check','xr-bias');
 if(!bias||bias.results){if(bias){const results=document.createElement('div');results.className='xr-votes';
 const choices=['Long','Short','Wait'],counts=choices.map(choice=>bias.results.filter(x=>x===choice).length),total=bias.results.length;
 const ring=document.createElement('div');ring.className='xr-vote-ring';ring.style.setProperty('--long-end',(total?100*counts[0]/total:0)+'%');ring.style.setProperty('--short-end',(total?100*(counts[0]+counts[1])/total:0)+'%');
 const number=document.createElement('b'),caption=document.createElement('small');number.textContent=total;caption.textContent=total===1?'vote':'votes';ring.append(number,caption);card.append(ring);
 for(const [index,choice] of choices.entries()){const cell=document.createElement('span'),value=document.createElement('b');value.textContent=counts[index];cell.append(choice,' ',value);results.append(cell)}
 card.append(results);}if(me===host)card.append(btn('Start blind vote',()=>send({type:'bias',action:'start'})));else if(!bias)card.append(document.createTextNode('The host can start a vote.'))}
 else{card.append(document.createTextNode(bias.count+' voted'));for(const vote of ['Long','Short','Wait'])card.append(btn(vote,()=>send({type:'bias',vote})));if(me===host)card.append(btn('Reveal votes',()=>send({type:'bias',action:'reveal'})))}
 title('My invalidation','xr-level');const note=document.createElement('input');note.placeholder='What would change your mind?';note.maxLength=160;note.value=previousNote;card.append(note,btn('Pick price',()=>{levelNote=note.value.trim()||'Invalidation';armed=false;panel.hidden=true;status('Click your invalidation price.')}));
 card.append(btn(mutedCue?'Unmute zone cues':'Mute zone cues',()=>{mutedCue=!mutedCue;toolsPane()}));title('Catch me up','xr-feed');
 if(!activity.length)card.append(document.createTextNode('Room activity appears here.'));
 const timeline=document.createElement('div');timeline.className='xr-timeline';
 const entries=activity.slice(-5).reverse(),older=document.createElement('details'),summary=document.createElement('summary');
 summary.textContent='Earlier activity ('+Math.max(0,entries.length-3)+')';older.append(summary);
 older.open=!!desk.dataset.expanded;older.ontoggle=()=>{if(older.isConnected){if(older.open)desk.dataset.expanded='1';else delete desk.dataset.expanded}};
 for(const [index,a] of entries.entries()){
   const row=btn('',()=>{explore();apply(a.view)}),time=document.createElement('time'),label=document.createElement('span');
   time.textContent=new Date(a.at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',hour12:false});
   label.textContent=a.text;row.append(time,label);(index<3?timeline:older).append(row)
 }
 if(entries.length>3)timeline.append(older);if(timeline.childElementCount)card.append(timeline)
}
const tabs=new Map(),panes={Chat:[log,q('form')],People:[q('.xr-members'),health],Layers:[layers],Brief:[desk]};
let activePane='Chat';
function showPane(name){
 activePane=name;if(name==='Brief')toolsPane();
 for(const [key,nodes] of Object.entries(panes)){
   tabs.get(key).setAttribute('aria-pressed',String(key===name));
   for(const node of nodes)node.hidden=key!==name;
 }
 if(name==='Layers')layers.open=true;
 if(name==='Chat')log.scrollTop=log.scrollHeight;
}
for(const name of Object.keys(panes)){const tab=btn(name,()=>showPane(name));tab.dataset.pane=name;tabs.set(name,tab);nav.append(tab)}
const glyphs={
 Chat:'M3 4h14v10H8l-4 3v-3H3z',
 People:'M8 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm-6 7c0-6 12-6 12 0m0-12c4 0 4 5 1 6m1 2q3 1 3 4',
 Layers:'M2 7l8-4 8 4-8 4zm0 4 8 4 8-4m-16 4 8 4 8-4',
 Brief:'M4 3h12v14H4zm3 4h6m-6 3h6m-6 3h3'
};
for(const [name,path] of Object.entries(glyphs)){
 const tab=tabs.get(name);tab.style.setProperty('--glyph','url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="'+path+'" stroke="black" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>')+'")')
}
showPane('Chat');
q('.xr-actions').append(btn('Enable audio',enableAudio));
root.addEventListener('click',async e=>{switch(e.target.dataset.a){case 'create':connect(crypto.randomUUID().replaceAll('-',''));break;case 'join':connect(roomCode(q('.xr-code').value));break;
 case 'close':panel.hidden=true;break;case 'chat':panel.hidden=!panel.hidden&&activePane==='Chat';showPane('Chat');break;case 'invite':{const u=new URL(location.href);u.search='';u.hash='room='+code;try{await navigator.clipboard.writeText(u.href);status('Invite copied.')}catch{status(u.href)}break}
 case 'mic':microphone();break;case 'lock':send({type:'lock'});break;case 'leave':desired=false;socket?.close();clear();break;case 'pin':armed=!armed;e.target.textContent=armed?'Click a candle':'Pin candle';panel.hidden=true;break;case 'unfollow':if(exploring){exploring=false;apply(recent.get(follow));q('[data-a=unfollow]').textContent='Leave view'}else unfollow();break}});
window.addEventListener('keydown',e=>{if(me&&e.code==='KeyP'&&!e.ctrlKey&&!e.metaKey&&!/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)){e.preventDefault();e.stopImmediatePropagation();pointMode=true}},true);
window.addEventListener('keyup',()=>pointMode=false);window.addEventListener('blur',()=>pointMode=false);
setInterval(()=>{if(!me)return;wire();const v=view(),key=JSON.stringify(v);if(v&&!compared&&watched.size){const last=cx().bars().at(-1);if(last)for(const k of watched){const z=zones.get(k);if(!z||z.market!==v.market)continue;const prev=lastQuotes.get(k),price=last.close;lastQuotes.set(k,price);const lo=Math.min(z.p1,z.p2),hi=Math.max(z.p1,z.p2);
 if(prev!==undefined&&(prev<lo&&price>=lo||prev>hi&&price<=hi))send({type:'touch',key:k,view:v,time:last.time-cx().TZ,price:Math.max(lo,Math.min(hi,price))})}}
 if(v&&!compared&&!exploring&&key!==lastView){lastView=key;send({type:'view',view:v})}},350);
})();
