const fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const pw=require(process.env.XR_PLAYWRIGHT||'playwright'),{wsServer}=require(path.join(path.dirname(require.resolve(process.env.XR_PLAYWRIGHT||'playwright')),'lib/utilsBundle.js'));
(async()=>{
 const {ChartRoom}=await import('../../cloudflare/src/chart-room.mjs'),rooms=new Map(),links=new Map(),names=['Sam','Jo','Lee','Ari','Kai','Tess'];
 const srv=http.createServer((req,res)=>{
   const u=new URL(req.url,'http://localhost'),p=u.pathname;
   function json(data){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
   if(p==='/api/me')return json({account:{u:'demo',name:'Demo',role:'owner'}});
   if(p==='/md/bars'){const sec=({'1m':60,'5m':300,'15m':900,'1h':3600,'4h':14400,'1d':86400})[u.searchParams.get('tf')]||3600,t=Math.floor(Date.now()/1000/sec)*sec;
     return json({bars:Array.from({length:300},(_,i)=>{const price=3400+60*Math.sin(i/14),close=price+6*Math.cos(i/3);return {time:t-(299-i)*sec,open:price,high:Math.max(price,close)+3,low:Math.min(price,close)-3,close,volume:250+i}})})}
   if(p.startsWith('/api/')||p.startsWith('/md/')){res.writeHead(404);return res.end('{}')}
   const packaged=process.env.XR_RELEASE && ['/assets/xroom.js','/assets/xroom.css'].includes(p);
   const file=path.resolve((packaged?'out':'.')+p);if(!file.startsWith(process.cwd()+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}
   res.writeHead(200,{'Content-Type':({'.js':'application/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml'})[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res);
 });
 const wss=new wsServer({server:srv});wss.on('connection',(ws,req)=>{const code=new URL(req.url,'http://localhost').searchParams.get('room');let r=rooms.get(code);if(!r)rooms.set(code,r=new ChartRoom());
   const id=req.headers.cookie?.match(/xruser=(\w+)/)?.[1]||'Guest',err=r.join(id,id,m=>ws.send(JSON.stringify(m)));if(err)return ws.close(4003,err);
   links.set(id,ws);ws.on('message',buf=>{const m=JSON.parse(buf);if(process.env.XR_RESTRICTED&&m.type==="signal")return;r.receive(id,m)});ws.on('close',()=>r.leave(id));
 });
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+srv.address().port;
 const browser=await pw.chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
 try{
  async function page(name){const c=await browser.newContext({viewport:{width:1440,height:900},permissions:['microphone','clipboard-read','clipboard-write'],serviceWorkers:'block'});
   await c.addCookies([{name:'xruser',value:name,url}]);const p=await c.newPage();p.on('pageerror',e=>console.log('Page error',e.stack));p.setDefaultTimeout(18000);await p.addInitScript(()=>{window.testPeers=[];window.relayPlayed=0;const play=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...args){if(this.buffer?.sampleRate===16000&&this.buffer.getChannelData(0).some(v=>Math.abs(v)>.005))window.relayPlayed++;return play.apply(this,args)};const Original=window.RTCPeerConnection;window.RTCPeerConnection=class extends Original{constructor(...args){super(...args);window.testPeers.push(this)}}});await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
   await p.goto(url+'/charts-pro.html');await p.waitForTimeout(1300);await p.waitForFunction(()=>window.XRoomCharts?.active()?.bars().length>0);assert((await p.locator('.xr-launch').boundingBox()).y<85,'Room in top bar');await p.locator('.xr-launch').click();return p}
  const sam=await page('Sam'),jo=await page('Jo');await sam.getByRole('button',{name:'Test mic'}).click();await sam.waitForFunction(()=>document.querySelector('.xr-start meter').value>0);await sam.getByRole('button',{name:'Stop test'}).click();await sam.locator('[data-a=create]').click();await sam.locator('[data-a=invite]').waitFor();
  const code=[...rooms.keys()][0];await jo.locator('.xr-code').fill(code);await jo.locator('[data-a=join]').click();await sam.waitForFunction(()=>document.querySelector('.xr-launch').textContent.includes('2/5'));
  await sam.locator('#xr form input').fill('Watch the retest here.');await sam.locator('#xr form input').press('Enter');await jo.getByText('Watch the retest here.',{exact:false}).first().waitFor();
  await sam.locator('[data-a=mic]').click();if(process.env.XR_RESTRICTED){
    await jo.waitForFunction(()=>relayPlayed>=5);await jo.locator('[data-a=mic]').click();await sam.waitForFunction(()=>relayPlayed>=5);
    assert(await jo.evaluate(()=>testPeers.every(pc=>pc.connectionState!=='connected')));
    await sam.locator('[data-a=mic]').click();await jo.waitForTimeout(350);const last=await jo.evaluate(()=>relayPlayed);await jo.waitForTimeout(450);assert.equal(await jo.evaluate(()=>relayPlayed),last);
    console.log('Restrictive test passed: direct signaling blocked, non-silent relay playback both ways, mute stopped frames.');
  }else{
    await jo.waitForFunction(async()=>{for(const pc of testPeers){for(const r of (await pc.getStats()).values())if(r.type==='inbound-rtp'&&r.kind==='audio'&&r.bytesReceived>0)return true}return false});
  }
  for(const name of names.slice(2)){const member=await page(name);await member.locator('.xr-code').fill(code);await member.locator('[data-a=join]').click();
   if(name==='Tess')await member.getByText('Room full',{exact:true}).waitFor();else await member.locator('[data-a=invite]').waitFor();}
  await jo.locator('.xr-nav button').filter({hasText:'People'}).click();await jo.locator('.xr-members button').filter({hasText:'Sam'}).click();await sam.evaluate(()=>XRoomCharts.select('xag','15m'));await jo.waitForFunction(()=>XRoomCharts.active().market()==='xag'&&XRoomCharts.active().interval()==='15m');
  const plot=await sam.evaluate(()=>{const r=XRoomCharts.active().el.getBoundingClientRect();return {x:r.left+r.width*.4,y:r.top+r.height*.5}});
  await sam.waitForTimeout(900);await sam.mouse.click(plot.x,plot.y);await sam.keyboard.down('p');await sam.mouse.move(plot.x,plot.y);await sam.mouse.move(plot.x+60,plot.y+4,{steps:12});await jo.locator('.xr-marker').waitFor();await sam.keyboard.up('p');
  const phone=await sam.context().newCDPSession(sam);
  await phone.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true});
  await phone.send('Emulation.setTouchEmulationEnabled',{enabled:true});await sam.waitForTimeout(800);
  const touch=await sam.evaluate(()=>{const c=XRoomCharts.active(),r=c.el.getBoundingClientRect();return {x:r.left+r.width*.45,y:r.top+r.height*.35}});
  await jo.waitForFunction(()=>document.querySelector('.xr-marker').hidden);
  await phone.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[touch]});
  await jo.locator('.xr-marker').waitFor();await phone.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await phone.send('Emulation.setTouchEmulationEnabled',{enabled:false});await phone.send('Emulation.clearDeviceMetricsOverride');
  console.log('Phone-sized long press reached the other participant.');
  await jo.mouse.move(plot.x,plot.y);await jo.mouse.wheel(0,-120);await jo.getByRole('button',{name:'Back to presenter'}).click();
  await jo.locator('[data-a=unfollow]').click();await jo.waitForTimeout(600);await jo.evaluate(()=>XRoomCharts.select('xau','1h'));await jo.waitForTimeout(500);
  const compare=jo.locator('.xr-members>div').filter({hasText:'Sam'}).getByRole('button',{name:'Hold compare'});
  await compare.hover();await jo.mouse.down();await jo.waitForFunction(()=>XRoomCharts.active().market()==='xag');await jo.mouse.up();await jo.waitForFunction(()=>XRoomCharts.active().market()==='xau');
  await sam.locator('[data-a=pin]').click();const el=await sam.evaluate(()=>{const r=XRoomCharts.active().el.getBoundingClientRect();return {x:r.x+r.width*.5,y:r.y+r.height*.5}});await sam.mouse.click(el.x,el.y);
  await jo.locator('.xr-nav button').filter({hasText:'Chat'}).click();await jo.locator('.xr-log button').first().waitFor();await jo.locator('.xr-log button').first().click();
  await jo.waitForTimeout(650);await jo.locator('.xr-nav button').filter({hasText:'People'}).click();await jo.locator('.xr-health summary').click();await jo.waitForFunction(()=>document.querySelector('.xr-health').textContent.includes('Your mic'));await jo.getByRole('button',{name:'Mute room audio',exact:true}).click();await jo.waitForFunction(()=>document.querySelector('.xr-health').textContent.includes('room audio muted'));await jo.screenshot({path:'../../outputs/xcharts-room-quality.png'});
  await sam.evaluate(()=>{document.querySelector('#xr section').hidden=true;MSDraw.tool('r')});
  const bounds=await sam.evaluate(()=>{const r=XRoomCharts.active().el.getBoundingClientRect();return {x:r.x+r.width*.32,y:r.y+r.height*.39}});
  const {x,y}=bounds;await sam.mouse.move(x,y);await sam.mouse.down();await sam.mouse.move(x+125,y+72,{steps:8});await sam.mouse.up();
  await sam.mouse.click(x+65,y+1);
  await sam.getByRole('button',{name:'Share with room'}).click();
  await jo.locator('.xr-nav button').filter({hasText:'Layers'}).click();await jo.getByRole('button',{name:'Copy to my chart'}).waitFor();
  const before={...[...rooms.get(code).zones.values()][0]};
  await jo.getByRole('button',{name:'Copy to my chart'}).click();const copy=await jo.evaluate(()=>MSDraw.saved('xag').filter(z=>z.type==='r').at(-1));assert.equal(copy.p1,before.p1);
  const drag=await sam.evaluate(()=>{const cx=XRoomCharts.active(),r=cx.el.getBoundingClientRect(),g=msDrawState().geo.find(v=>v.mk==='xag').g.at(-1);return {x:r.x+(g.x1+g.x2)/2,y:r.y+(g.y1+g.y2)/2}});
  await sam.mouse.move(drag.x,drag.y);await sam.mouse.down();await sam.mouse.move(drag.x+35,drag.y+32,{steps:10});await sam.mouse.up();
  await jo.waitForTimeout(500);const moved=[...rooms.get(code).zones.values()][0];assert.notDeepEqual([moved.t1,moved.t2,moved.p1,moved.p2],[before.t1,before.t2,before.p1,before.p2],'shared zone follows drag');assert.equal(await jo.evaluate(()=>MSDraw.saved('xag').filter(z=>z.type==='r').at(-1).p1),copy.p1);
  rooms.get(code).receive('Jo',{...moved,type:'zone',p1:99});assert.notEqual(rooms.get(code).zones.get(moved.key).p1,99);
  await jo.getByRole('button',{name:'Hide',exact:true}).click();await jo.getByRole('button',{name:'Show',exact:true}).click();
  await jo.screenshot({path:'../../outputs/xcharts-room-layers-redesign.png'});await jo.locator('.xr-nav button').filter({hasText:'Chat'}).click();await jo.screenshot({path:'../../outputs/xcharts-room-chat-redesign.png'});
  await sam.evaluate(()=>document.querySelector('#xr section').hidden=false);
  for(const member of [sam,jo])await member.getByRole('button',{name:'Brief',exact:true}).click();
  const popup=jo.waitForEvent('popup');await jo.getByRole('button',{name:'Chat',exact:true}).first().click();await jo.getByRole('button',{name:'Replay decision'}).first().click();const replay=await popup;
  await replay.waitForFunction(()=>document.querySelector('#active-session-name')?.value.includes('Room decision'),null,{timeout:15000});await replay.close();
  await jo.getByRole('button',{name:'Brief',exact:true}).click();
  await sam.getByRole('button',{name:'Start blind vote'}).click();
  await jo.getByRole('button',{name:'Long',exact:true}).click();await sam.getByText('1 voted',{exact:false}).last().waitFor();
  await sam.getByRole('button',{name:'Reveal votes'}).click();
  await jo.waitForFunction(()=>document.querySelector('.xr-decisions').textContent.includes('Long 1'));
  await jo.screenshot({path:'../../outputs/xcharts-room-brief.png'});
  await jo.locator('#xr section').screenshot({path:'../../outputs/xroom-hydrogen-detail.png'});await jo.screenshot({path:'../../outputs/xroom-hydrogen-chart.png'});
  const surfaces=[];
  for(const mode of ['light','dark']){
    await jo.evaluate(mode=>{document.documentElement.dataset.theme=mode},mode);
    await jo.waitForTimeout(150);
    if(mode==='light'){
      const earlier=jo.locator('.xr-timeline details');await earlier.locator('summary').click();assert(await earlier.locator('button').first().isVisible());await earlier.locator('summary').click();
      await jo.screenshot({path:'../../outputs/xroom-light-chart.png'});
    }
    surfaces.push(await jo.locator('.xr-bias').evaluate(el=>getComputedStyle(el).color));
    await jo.locator('#xr section').screenshot({path:'../../outputs/xroom-main-'+mode+'.png'});
  }
  assert.notEqual(surfaces[0],surfaces[1],'Room text follows the active Desk palette');
  links.get('Jo').terminate();await jo.waitForFunction(()=>document.querySelector('.xr-launch').textContent.includes('5/5')&&document.querySelector('.xr-log button'));
  console.log('Voice playback, chat, pin navigation, cross-market follow, cap and reconnect passed');
 }finally{await browser.close();wss.close();srv.close()}
})().catch(e=>{console.error(e);process.exit(1)});
