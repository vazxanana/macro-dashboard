// Chart-only technical context. Exchange observations live only in this tab.
(function(root){
  'use strict';
  const price=n=>Number(n.toPrecision(9)), short=n=>Math.round(n).toLocaleString('en-US');
  const red='#dc5565',green='#069887',blue='#4789d5';
  function enrich({closed:b,lines,rails,bands,notes,kind,market}){
    const extra={paths:[],boxes:[],market},last=b.at(-1);
    if(/^(btc|eth)$/i.test(market))notes.push('Ask “show live liquidity” for Bybit depth and observed liquidations');
    const turns=[],levels={};let bos;
    for(let i=4;i<b.length;i++){
      const k=i-2;
      const top=[-2,-1,1,2].every(j=>b[k+j].high<b[k].high);
      const bottom=[-2,-1,1,2].every(j=>b[k+j].low>b[k].low);
      if(top!==bottom){
        const p={i:k,up:top,time:b[k].time,price:top?b[k].high:b[k].low};
        levels[top]=p;
        const prior=turns.at(-1);
        if(prior?.up!==top)turns.push(p);
        else if(top?p.price>=prior.price:p.price<=prior.price)turns[turns.length-1]=p;
      }
      for(const up of [true,false]){
        const p=levels[up];
        if(!p||!(up?b[i].close>p.price:b[i].close<p.price))continue;
        bos={p,i,up};delete levels[up];
      }
    }
    extra.swings=turns.slice(-14);
    if(kind!=='keyMap')return extra;
    const addBox=(i,low,high,label,color)=>{
      extra.boxes.push({from:b[i].time,low,high,label,color});
      notes.push(label+' '+price(low)+'–'+price(high));
    };
    // Three-candle displacement. Trim the filled portion of a gap using later wicks.
    for(const up of [true,false]){
      for(let i=b.length-1;i>=2;i--){
        let low=up?b[i-2].high:b[i].high,high=up?b[i].low:b[i-2].low;
        if(low>=high)continue;
        for(let j=i+1;j<b.length&&low<high;j++){
          if(up)high=Math.min(high,b[j].low);else low=Math.max(low,b[j].high);
        }
        if(low<high){addBox(i-2,low,high,up?'Bullish FVG':'Bearish FVG',up?green:red);break;}
      }
    }
    if(bos){
      const {p,i,up}=bos,color=up?green:red,label=up?'Bullish BOS':'Bearish BOS';
      extra.paths.push({points:[[p.time,p.price],[b[i].time,p.price]],label,color});
      notes.push(label+' at '+p.price+' on close '+b[i].close);
      for(let k=i-1;k>=p.i;k--){
        const c=b[k];
        if(!(up?c.close<c.open:c.close>c.open))continue;
        if(!b.slice(i).some(x=>up?x.close<c.low:x.close>c.high))
          addBox(k,c.low,c.high,(up?'Demand':'Supply')+' OB candidate',color);
        break;
      }
    }
    if(rails.length===2&&rails[0].end>rails[1].end&&last.close>rails[1].end&&last.close<rails[0].end)
      notes.push('Potential symmetrical triangle between '+rails[1].end+' and '+rails[0].end);
    if(turns.length>=5){
      const points=turns.slice(-5),[a,l,h,r,z]=points,d=h.up?1:-1;
      const prominence=d*(h.price-(l.price+r.price)/2);
      if(prominence>0&&d*h.price-Math.max(d*a.price,d*z.price)>prominence*.1&&
        Math.abs(a.price-z.price)<prominence*.32&&Math.abs(l.price-r.price)<prominence*.4&&
        d*(a.price-l.price)>0&&d*(z.price-r.price)>0){
        const neck=i=>l.price+(r.price-l.price)*(i-l.i)/(r.i-l.i);
        const neckline=price(neck(b.length-1)),broken=d*(last.close-neckline)<0;
        const label=(h.up?'Head and shoulders':'Inverse head and shoulders')+(broken?' · close beyond neckline':' · forming');
        notes.push(label+', neckline '+neckline);
        extra.paths.push({points:points.map(v=>[v.time,v.price]),label,color:blue},
          {points:[[l.time,l.price],[last.time,neckline]],label:'Neckline '+neckline,color:blue});
      }
    }
    // UTC reference periods require a complete, contiguous session in this sample.
    const spacing=b[1].time-b[0].time;
    for(const [span,shift,name] of [[86400,0,'PD'],[604800,259200,'PW']]){
      const end=Math.floor((last.time+spacing+shift)/span)*span-shift;
      const rows=b.filter(v=>v.time>=end-span&&v.time<end);
      if(!rows.length||spacing<=0||spacing>=span||rows.length*spacing!==span||rows.some((v,i)=>v.time!==end-span+i*spacing))continue;
      for(const high of [true,false]){
        const prop=high?'high':'low',p=rows.reduce((a,c)=>(high?a.high>=c.high:a.low<=c.low)?a:c);
        const label=name+(high?'H':'L'),same=lines.find(l=>l.price===p[prop]);
        if(same)same.label+=' · '+label;
        else lines.push({time:p.time,price:p[prop],label,color:high?red:green});
        notes.push(label+' '+p[prop]+' (UTC)');
      }
    }
    extra.scenarios=[];
    for(const up of [true,false]){
      const d=up?1:-1,dir=up?'above':'below';
      const candidates=[...lines.map(l=>l.price),...bands.flatMap(z=>[z.low,z.high]),...rails.map(r=>r.end)];
      const sorted=[...new Set(candidates)].filter(v=>(v-last.close)*d>0).sort((a,b)=>(a-b)*d);
      if(!sorted.length)continue;
      const [trigger,next]=sorted;
      extra.scenarios.push({trigger,next,close:last.close,color:up?green:red});
      notes.push('Close '+dir+' '+trigger+(next!=null?' • next marked level '+next:' • no further marked level in view'));
    }
    if(extra.scenarios.length)notes.push('Dashed paths are conditional levels, not forecasts');
    return extra;
  }
  // One pass per approved overlay. Only time is stored, so zoom and resize
  // always use the chart's current coordinates.
  const motion=new WeakMap();
  function animate(g,update){
    if(!g.extra||motion.has(g)||typeof update!=='function'||!root.requestAnimationFrame||
       root.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
    const state={start:root.performance.now(),progress:0};
    motion.set(g,state);
    let frame;
    function tick(){
      state.progress=Math.min(1,(root.performance.now()-state.start)/2200);
      if(state.progress<1)frame=root.requestAnimationFrame(tick);
      update();
    }
    frame=root.requestAnimationFrame(tick);
    return ()=>{state.progress=1;root.cancelAnimationFrame(frame);};
  }
  function spark(c,x,y,phase){
    c.save();
    c.translate(x,y);
    c.fillStyle='#75dfbf';
    for(let j=1;j<=8;j++){
      c.globalAlpha=.7-j*.07;
      c.fillRect(-j*6,Math.sin(phase*32+j*7)*j*1.2,2,2);
    }
    c.globalAlpha=1;
    const glow=c.createRadialGradient(0,0,1,0,0,66);
    glow.addColorStop(0,'#48ffb946');glow.addColorStop(1,'#48ffb900');
    c.fillStyle=glow;c.fillRect(-66,-66,132,132);
    c.strokeStyle='#50dca033';c.lineWidth=.65;c.beginPath();
    for(let i=-48;i<=48;i+=12){
      const d=Math.sqrt(56*56-i*i);
      c.moveTo(i,-d);c.lineTo(i,d);c.moveTo(-d,i);c.lineTo(d,i);
    }
    c.stroke();
    c.shadowColor='#52ffc0';c.shadowBlur=9;c.fillStyle='#fff';
    c.rotate(.34+phase*3);
    const r=8+Math.sin(phase*52)*1.6;
    c.beginPath();c.moveTo(0,-r);
    for(let i=0;i<4;i++){c.quadraticCurveTo(1.4,-1.4,r,0);c.rotate(Math.PI/2);}
    c.closePath();c.fill();c.fill();
    c.restore();
  }
  function reveal(c,g,x,y,size,cx,draw){
    const p=motion.get(g)?.progress??1;
    if(p>=1||!c.createRadialGradient)return false;
    const w=size.width,h=size.height;
    const points=g.extra.swings.map(v=>[x(v.time),y(v.price)])
      .filter(([a,b])=>Number.isFinite(a)&&Number.isFinite(b)&&a>=0&&a<=w&&b>=0&&b<=h);
    const split=points.length > 1 ? .38 : 0;
    c.save();
    try{
      if(p<split){
        const at=p/split*(points.length-1),i=Math.floor(at),f=at-i;
        const [a,b]=points[i],[d,e]=points[i+1],u=a+(d-a)*f,v=b+(e-b)*f;
        c.globalAlpha=Math.min(1,(split-p)*25);
        c.strokeStyle='#88b4ad';c.lineWidth=1;c.fillStyle='#cdffe9';
        c.beginPath();c.moveTo(...points[0]);
        for(let j=1;j<=i;j++)c.lineTo(...points[j]);
        c.lineTo(u,v);c.stroke();
        for(let j=0;j<=i;j++){
          c.beginPath();c.arc(...points[j],2,0,Math.PI*2);c.fill();
          if(j===i){c.beginPath();c.arc(...points[j],3+f*7,0,Math.PI*2);c.stroke();}
        }
        spark(c,u,v,p);
      }else{
        const q=(p-split)/(1-split);
        const stages=[
          ...g.lines.map(l=>[x(l.time),y(l.price),w,y(l.price),l.color]),
          ...g.rails.map(r=>[x(r.from),y(r.start),x(g.to),y(r.end),r.color])
        ].filter(([a,b,d,e])=>[a,b,d,e].every(Number.isFinite)&&a<w&&d>0&&b>=0&&b<=h);
        if(!stages.length){
          c.beginPath();c.rect(0,0,w*q,h);c.clip();
          draw(c,g,x,y,size,cx);
          return true;
        }
        const at=q*stages.length,i=Math.floor(at),f=at-i;
        const [a,b,d,e,color]=stages[i],left=Math.max(0,a),right=Math.min(w,d);
        const u=left+(right-left)*f,v=b+(e-b)*(u-a)/(d-a||1);
        // Reveal the zones and annotations underneath the individual strokes.
        c.save();c.beginPath();c.rect(0,0,w*Math.min(1,q*1.6),h);c.clip();
        draw(c,{...g,lines:[],rails:[]},x,y,size,cx);c.restore();
        c.lineWidth=1.6;
        for(let j=0;j<=i;j++){
          const [sx,sy,tx,ty,tint]=stages[j];
          c.strokeStyle=tint;c.setLineDash(sy===ty?[5,3]:[]);
          c.beginPath();c.moveTo(sx,sy);c.lineTo(j===i?u:tx,j===i?v:ty);c.stroke();
        }
        c.setLineDash([]);c.shadowBlur=10;c.shadowColor=color;c.strokeStyle=color;
        c.beginPath();c.moveTo(Math.max(left,u-36),v-(e-b)*Math.min(36,u-left)/(d-a||1));c.lineTo(u,v);c.stroke();
        spark(c,u,v,p);
      }
    }finally{c.restore();}
    return true;
  }
  function paint(c,g,x,y,size,cx){
    if(!g.extra)return;
    c.save();
    try{
      c.font='11px system-ui';c.lineWidth=1.25;
      // Depth is a transient annotation only while the original chart is connected.
      if(session&&session.cx===cx&&session.symbol===String(g.extra.market).toUpperCase()+'USDT'&&current(session)){
        const occupied=[];
        for(const item of session.feed.levels()){
          const at=y(item.price);
          if(!Number.isFinite(at)||at<0||at>size.height)continue;
          let label=Math.max(at-3,14);
          while(occupied.some(k=>Math.abs(k-label)<14))label+=14;
          if(label>size.height)continue;
          occupied.push(label);
          c.strokeStyle=c.fillStyle=item.color;c.beginPath();c.moveTo(0,at);c.lineTo(38,at);c.stroke();
          c.fillText(item.label+' @ '+item.price,6,label);
        }
      }
      for(const b of g.extra.boxes){
        const a=x(b.from),t=y(b.high),u=y(b.low);
        if(![a,t,u].every(Number.isFinite)||a>size.width)continue;
        c.fillStyle=b.color+'20';c.fillRect(a,t,size.width-a,Math.max(1,u-t));
        c.fillStyle=b.color;c.fillText(b.label,Math.max(4,a+4),t-3);
      }
      const edge=x(g.to);
      if(Number.isFinite(edge)&&edge>=0&&size.width-edge>30){
        for(const branch of g.extra.scenarios||[]){
          const origin=y(branch.close),mid=y(branch.trigger),finish=y(branch.next??branch.trigger);
          if(![origin,mid,finish].every(Number.isFinite))continue;
          const tip=Math.min(edge+86,size.width-8),dir=Math.sign(finish-origin);
          c.save();
          c.strokeStyle=branch.color;c.lineWidth=1.8;c.setLineDash?.([4,4]);c.beginPath();
          c.moveTo(edge,origin);c.lineTo(edge+(tip-edge)*.52,mid);c.lineTo(tip,finish);c.stroke();
          c.setLineDash?.([]);c.beginPath();c.moveTo(tip-6,finish);c.lineTo(tip,finish);c.lineTo(tip,finish-dir*6);c.stroke();
          c.restore();
        }
      }
      for(const path of g.extra.paths){
        const p=path.points.map(([t,v])=>[x(t),y(v)]);
        if(!p.flat().every(Number.isFinite))continue;
        c.strokeStyle=path.color;c.beginPath();c.moveTo(...p[0]);
        for(const point of p.slice(1))c.lineTo(...point);
        c.stroke();c.fillStyle=path.color;c.fillText(path.label,Math.max(4,p[0][0]),p[0][1]-4);
      }
    }finally{c.restore();}
  }
  function createFeed(symbol,now=Date.now){
    let book,events=[],since=now(),lastTime=0;
    const decimal=x=>(typeof x==='number'||typeof x==='string'&&/^\d+(?:\.\d+)?$/.test(x))&&Number.isFinite(+x);
    function fresh(){
      const age=now()-lastTime;
      return !!(book&&age>=-5000&&age<10000&&book.bid.size&&book.ask.size&&Math.max(...book.bid.keys())<Math.min(...book.ask.keys()));
    }
    function ingest(m){
      const t=now();
      if(!m||!Number.isSafeInteger(m.ts)||m.ts<t-30000||m.ts>t+5000)return;
      if(m.topic==='allLiquidation.'+symbol&&Array.isArray(m.data)){
        for(const e of m.data){
          if(e?.s!==symbol||!['Buy','Sell'].includes(e.S)||!Number.isSafeInteger(e.T)||e.T<since-1000||e.T>t+5000||
             !decimal(e.p)||!decimal(e.v)||!(+e.p>0&&+e.v>0&&Number.isFinite(e.p*e.v)))continue;
          events.push({at:e.T,long:e.S==='Buy',price:+e.p,value:e.p*e.v});
        }
        events=events.filter(e=>e.at>=t-300000).slice(-5000);
      }else if(m.topic==='orderbook.50.'+symbol&&m.data?.s===symbol){
        const {u,a,b}=m.data;
        if(m.ts<lastTime)return;
        if(!Number.isSafeInteger(u)||u<1||!Array.isArray(a)||!Array.isArray(b)){book=null;return;}
        if(m.type==='snapshot')book={ask:new Map(),bid:new Map(),u:0};
        else if(m.type!=='delta'||!book||u<=book.u)return;
        for(const [rows,side] of [[a,book.ask],[b,book.bid]])for(const row of rows){
          if(!Array.isArray(row)||!decimal(row[0])||!decimal(row[1])||!(+row[0]>0&&+row[1]>=0&&Number.isFinite(row[0]*row[1]))){book=null;return;}
          if(+row[1]===0)side.delete(+row[0]);else side.set(+row[0],+row[1]);
        }
        book.u=u;lastTime=m.ts;
        for(const [side,d] of [[book.ask,1],[book.bid,-1]])
          for(const p of [...side.keys()].sort((l,r)=>d*(l-r)).slice(50))side.delete(p);
      }
    }
    function read(){
      const t=now(),recent=events.filter(e=>e.at>=t-300000);
      const lines=['Bybit '+symbol+' perpetual • public data only.'];
      if(fresh()){
        for(const side of ['bid','ask']){
          const [p,q]=[...book[side]].sort((a,b)=>b[0]*b[1]-a[0]*a[1])[0];
          lines.push('Largest displayed '+side+' within 50 levels • '+short(p*q)+' USDT at '+p+'.');
        }
      }else lines.push('No fresh order book available.');
      lines.push('Liquidations observed over '+Math.min(300,Math.max(0,Math.floor((t-since)/1000)))+'s • '+(recent.length?'estimated notional at bankruptcy prices.':'none received yet.'));
      for(const long of [true,false]){
        const found=recent.filter(e=>e.long===long);
        if(!found.length)continue;
        lines.push((long?'Long':'Short')+' • '+short(found.reduce((v,e)=>v+e.value,0))+' USDT across '+found.length+' events. Largest at '+found.reduce((a,b)=>a.value>=b.value?a:b).price+'.');
      }
      return lines.join('\n');
    }
    function levels(){
      if(!fresh())return [];
      const points=[];
      for(const side of ['bid','ask']){
        const [p,q]=[...book[side]].sort((a,b)=>b[0]*b[1]-a[0]*a[1])[0];
        points.push({price:p,label:'Bybit '+side+' · '+short(p*q)+' USDT',color:side==='bid'?green:red});
      }
      for(const long of [true,false]){
        const peak=events.filter(e=>e.long===long&&e.at>=now()-300000).sort((a,b)=>b.value-a.value)[0];
        if(peak)points.push({price:peak.price,label:'Bybit '+(long?'long':'short')+' liquidation · '+short(peak.value)+' USDT',color:blue});
      }
      return points;
    }
    return {ingest,read,fresh,levels};
  }
  const listeners=new WeakMap();
  function observe(cx,update){
    if(typeof update!=='function')return;
    const set=listeners.get(cx)||new Set();
    set.add(update);listeners.set(cx,set);
    return ()=>set.delete(update);
  }
  function repaint(cx){
    for(const update of listeners.get(cx)||[])try{update();}catch{}
  }
  function bookChanged(item){
    if(!listeners.get(item.cx)?.size||item.redraw)return;
    item.redraw=setTimeout(()=>{
      item.redraw=null;
      if(session!==item)return;
      repaint(item.cx);
      clearTimeout(item.expiry);
      item.expiry=setTimeout(()=>{if(session===item)repaint(item.cx);},10100);
    },250);
  }
  let session;
  const stopped='Live liquidity tracking is off.';
  const changed='The chart changed. Ask for live liquidity on the selected chart.';
  const unavailable='The public Bybit feed is unavailable. No exchange figures were estimated.';
  function finish(item,text){
    if(!item.pending)return;
    clearTimeout(item.deadline);
    const done=item.resolve;
    item.pending=item.resolve=null;
    done(text);
  }
  function stop(reason){
    if(!session)return;
    const old=session;session=null;
    clearInterval(old.timer);clearTimeout(old.redraw);clearTimeout(old.expiry);repaint(old.cx);
    finish(old,typeof reason==='string'?reason:stopped);
    try{old.socket.close();}catch{}
  }
  function selected(env){
    try{
      const state=env.chartState?.(),cx=state&&env.drawingChart?.(state);
      const market=cx?.market?.(),symbol=market==='btc'?'BTCUSDT':market==='eth'?'ETHUSDT':null;
      if(symbol&&state.ready!==false&&!cx.replay?.()&&cx.visible?.()!==false)return {cx,symbol};
    }catch{}
    return null;
  }
  function current(item){
    if(item!==session)return false;
    const chart=selected(item.env);
    if(chart?.cx!==item.cx||chart.symbol!==item.symbol||chart.cx.interval?.()!==item.frame){stop(changed);return false;}
    if(Date.now()-item.at>=300000||Date.now()<item.at){
      stop('The five-minute Bybit session ended. Ask again to start a new observation.');
      return false;
    }
    return true;
  }
  function waitForBook(item){
    if(item.feed.fresh())return item.feed.read();
    if(item.pending)return item.pending;
    item.pending=new Promise(resolve=>{item.resolve=resolve;});
    item.deadline=setTimeout(()=>{
      if(current(item))stop('No fresh Bybit '+item.symbol+' order book arrived within 3 seconds. Ask again to reconnect.');
    },3000);
    return item.pending;
  }
  function turn(text,env){
    const q=text.trim().toLowerCase().replace(/\s+/g,' ').replace(/[.?!]+$/,'');
    if(/^(?:stop|disconnect) (?:live liquidity|the order book|liquidation tracking)$/.test(q)){
      stop();return stopped;
    }
    if(!/^(?:show|check|read|start|refresh)(?: me)? (?:the )?(?:live liquidity|live liquidations|liquidations|order book|order book and liquidations)(?: on this chart)?$/.test(q))return null;
    const chart=selected(env);
    if(!chart){stop(changed);return 'Select a live BTC or ETH chart. Bybit perpetual data is separate from the chart feed.';}
    const {cx,symbol}=chart;
    if(session?.cx===cx&&session.symbol===symbol&&current(session)&&session.socket.readyState<=1)return waitForBook(session);
    stop(changed);
    try{
      const socket=new root.WebSocket('wss://stream.bybit.com/v5/public/linear');
      const item=session={socket,env,cx,symbol,frame:cx.interval?.(),feed:createFeed(symbol),at:Date.now()};
      const fail=()=>{if(item===session)stop(unavailable);};
      const send=msg=>{try{socket.send(JSON.stringify(msg));}catch{fail();}};
      socket.onopen=()=>{if(current(item))send({op:'subscribe',args:['orderbook.50.'+symbol,'allLiquidation.'+symbol]});};
      socket.onmessage=e=>{
        if(item!==session)return;
        let msg;
        try{msg=JSON.parse(e.data);}catch{return;}
        if(msg?.success===false)return stop('Exchange subscription unavailable. Ask again to reconnect.');
        item.feed.ingest(msg);
        if(msg?.topic)bookChanged(item);
        if(item.pending&&item.feed.fresh()&&current(item))finish(item,item.feed.read());
      };
      socket.onerror=socket.onclose=fail;
      item.timer=setInterval(()=>{
        if(current(item)&&socket.readyState===1)send({op:'ping'});
      },15000);
      return waitForBook(item);
    }catch{stop(unavailable);return unavailable;}
  }
  root.addEventListener?.('pagehide',stop);
  const api={animate,reveal,enrich,paint,turn,stop,createFeed,observe};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.AureumSaturnMap=api;
})(globalThis);
