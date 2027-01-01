// Chart-only technical context. Exchange observations live only in this tab.
(function(root){
  'use strict';
  const price=n=>Number(n.toPrecision(9)), short=n=>Math.round(n).toLocaleString('en-US');
  const red='#dc5565',green='#069887',blue='#4789d5';
  // Only the boundaries use UTC. Keep the original chart times as drawing anchors.
  function utcReferenceLevels({closed,referenceBars,tz=0}){
    if(!Array.isArray(closed)||closed.length<2||!Number.isSafeInteger(tz))return [];
    const rows=referenceBars??closed,last=closed.at(-1)?.time;
    if(!Array.isArray(rows)||!Number.isSafeInteger(last))return [];
    const tail=rows.length-(referenceBars==null?1:2);
    if(rows[tail]?.time!==last)return [];
    // Infer the usual interval from recent closes, ignoring session gaps.
    const counts=new Map();
    let spacing=0,best=0;
    for(let i=closed.length-1;i>0&&i>=closed.length-100;i--){
      const delta=closed[i]?.time-closed[i-1]?.time;
      if(!Number.isSafeInteger(delta)||delta<=0)continue;
      const count=(counts.get(delta)||0)+1;
      counts.set(delta,count);
      if(count>best){best=count;spacing=delta;}
    }
    // The forming candle supplies the clock only, never its high or low.
    const now=referenceBars==null?last+spacing:rows[tail+1]?.time;
    if(!spacing||!Number.isSafeInteger(now)||now<=last)return [];
    const levels=[];
    for(const [span,shift,name] of [[86400,0,'PD'],[604800,259200,'PW']]){
      if(spacing>=span||span%spacing)continue;
      const end=Math.floor((now-tz+shift)/span)*span-shift+tz;
      let i=tail;
      while(i>=0&&rows[i]?.time>=end)i--;
      if(i+1<span/spacing)continue;
      let high,low,complete=true;
      for(let t=end-spacing;t>=end-span;t-=spacing,i--){
        const bar=rows[i];
        if(bar?.time!==t||!Number.isFinite(bar.high)||!Number.isFinite(bar.low)||bar.low<=0||bar.high<bar.low){
          complete=false;break;
        }
        if(!high||bar.high>=high.high)high=bar;
        if(!low||bar.low<=low.low)low=bar;
      }
      if(!complete||(i>=0&&!(rows[i]?.time<end-span)))continue;
      levels.push({time:high.time,price:high.high,label:name+'H',color:red},
        {time:low.time,price:low.low,label:name+'L',color:green});
    }
    return levels;
  }
  function enrich({closed:b,lines,rails,bands,notes,kind,market,referenceBars,tz}){
    const extra={paths:[],boxes:[],market},last=b.at(-1);
    if(/^(btc|eth)$/i.test(market))notes.push('Ask “show live liquidity” for Bybit depth or “show liquidation history” for past reports');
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
        const end=b.length-1,neckline=price(neck(end)),broken=d*(last.close-neck(end))<0;
        const label=(h.up?'Head and shoulders':'Inverse head and shoulders')+(broken?' · close beyond neckline':' · forming');
        notes.push(label+', neckline '+neckline);
        extra.paths.push({points:points.map(v=>[v.time,v.price]),label,color:blue},
          {points:[[l.time,l.price],[last.time,neckline]],label:'Neckline '+neckline,color:blue});
        // Measure vertically at the head. Anchor a confirmed move at the first
        // close through the sloping neckline, never at a later drifting value.
        const height=d*(h.price-neck(h.i));
        let crossing=null,invalid=false;
        for(let i=z.i+1;i<=end;i++){
          if(d*(b[i].close-h.price)>=0){invalid=true;break;}
          if(d*(b[i].close-neck(i))<0)crossing??=i;
          else if(crossing!=null){invalid=true;break;}
        }
        const anchor=crossing??end,base=neck(anchor),move=price(base-d*height);
        if(!invalid&&height>0&&d*(z.price-neck(z.i))>0&&d*(z.price-base)>0&&
           base>0&&move>0&&Number.isFinite(move)&&move!==price(base)){
          const reached=crossing!=null&&b.slice(crossing).some(row=>d*(row.close-move)<=0);
          const status=crossing==null?'conditional':reached?'reached on close':'projection';
          const measure='Measured move '+move+' ('+status+')';
          extra.paths.push({points:[[z.time,move],[b[anchor].time,move],[b[anchor].time,price(base)]],
            label:measure,color:h.up?red:green,dashed:true});
          notes.push(measure+' using head height '+price(height)+(crossing==null?
            ' if a close breaks '+(h.up?'below ':'above ')+price(base):' from the neckline break at '+price(base))+
            '. A geometric reference only');
        }
      }
    }
    for(const level of utcReferenceLevels({closed:b,referenceBars,tz})){
      const same=lines.find(l=>l.price===level.price);
      if(same)same.label+=' · '+level.label;
      else lines.push(level);
      notes.push(level.label+' '+level.price+' (UTC)');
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
  const paths=new Set(['freePath','pinCandle','mid','channel','closedChannel','blend','deviation','adaptive','sourceMA']);
  const tools=new Set([...paths,'box','range','sr','swingLevels','supply','demand','zones','markGaps',
    'highTrend','lowTrend','anchorTrend','fib','fibExtension','fibBand','wickFib','zoneFibMark',
    'regression','swingChannel','sessionLevels','levelAnchor','repeated','opportunityBand','historicalRetest']);
  // A short acceleration and deceleration at each end, with linear travel
  // through the middle. Use the display clock so high-refresh panels stay smooth.
  function glide(t){
    if(t>.5)return 1-glide(1-t);
    if(t>=.18)return t;
    const f=t/.18;
    return t*f*(2-f);
  }
  // Reveal the native drawing through a moving clip. The existing renderer
  // still owns every label, price, wick and boundary, even while zooming.
  function trace(g,kind,c,x,y,size,render){
    const p=motion.get(g)?.progress??1;
    if(p>=1||!tools.has(kind)||!c.createRadialGradient)return render();
    if(p<=0)return;
    if(paths.has(kind)){
      const tip=render(glide(p));
      if(tip)spark(c,tip[0],tip[1],p,g);
      return;
    }
    const strokes=[],w=size.width,h=size.height;
    function line(a,b,d,e=b){
      if(![a,b,d,e].every(Number.isFinite))return;
      if(d<a){line(d,e,a,b);return;}
      if(d<=0||a>=w||d===a||Math.min(b,e)>h||Math.max(b,e)<0)return;
      strokes.push({a,b,d,e});
    }
    if(g.supply||g.demand||g.gaps){
      for(const z of g.gaps||[g.supply,g.demand]){
        if(!z)continue;
        const right=kind==='historicalRetest'?x(g.to):w;
        line(x(z.from),y(z.high),right);line(x(z.from),y(z.low),right);
      }
    }else if(kind==='zoneFibMark'){
      for(const m of g.matches||[])line(x(g.from),y(m.price),w);
    }else if(kind==='wickFib'){
      const left=x(g.combined?g.from:g.points[0].time),right=x(g.combined?g.to:g.points[1].time);
      for(const price of g.wickFib.levels)line(left,y(price),right);
    }else if(kind==='regression'||kind==='swingChannel'){
      for(const offset of g.width?[-g.width,g.width,0]:[0])
        line(x(g.from),y(g.start+offset),x(g.to),y(g.end+offset));
    }else if(kind==='repeated'){
      for(const band of [g.support,g.resistance])if(band){
        const high=y(band.high),low=y(band.low);
        if(Number.isFinite(high)&&Number.isFinite(low))line(x(band.from),(high+low)/2,w);
      }
    }else if(kind==='sessionLevels'&&g.mode!=='box'){
      if(g.mode!=='low')line(x(g.highAt),y(g.high),w);
      if(g.mode!=='high')line(x(g.lowAt),y(g.low),w);
    }else if(kind==='levelAnchor'&&g.points){
      line(x(g.from),y(g.points[0].price),x(g.to),y(g.points[1].price));
    }else if(kind==='opportunityBand'){
      for(const band of g.bands||[g])line(x(band.from),y(band.edge),x(band.to));
    }else if(kind==='historicalRetest'){
      return render();
    }else if(kind==='anchorTrend'){
      for(let i=1;i<g.points.length;i++){
        const a=g.points[i-1],b=g.points[i];
        line(x(a.time),y(a.price),x(b.time),y(b.price));
      }
    }else if(kind==='swingLevels'||kind==='fibBand'){
      for(const r of g.rows)line(x(r.from??g.from),y(r.price),w);
    }else if(kind==='fib'||kind==='fibExtension'){
      for(const price of g.levels)line(x(g.from),y(price),w);
    }else if(kind==='lowTrend'||kind==='highTrend'){
      line(x(g.from),y(g.start),x(g.to),y(g.end));
    }else{
      const edge=kind==='box'||kind==='levelAnchor'||kind==='sessionLevels'?x(g.to):w;
      if(g.edge!=='low')line(x(g.from),y(g.high),edge);
      if(g.edge!=='high')line(x(g.from),y(g.low),edge);
    }
    if(!strokes.length)return render();
    const start=Math.max(0,Math.min(...strokes.map(s=>s.a)));
    const end=Math.min(w,Math.max(...strokes.map(s=>s.d)));
    const u=start+(end-start)*glide(p);
    c.save();
    try{
      c.beginPath();c.rect(0,0,u,h);c.clip();c.beginPath();
      if(render()===false)return;
    }finally{c.restore();}
    c.beginPath();
    let count=0;
    for(const [index,{a,b,d,e}] of strokes.entries()){
      if(u<a||u>d)continue;
      const v=b+(u-a)/(d-a)*(e-b);
      if(v<0||v>h)continue;
      // Each edge owns its own trail even when two zones start on different candles.
      const fade=Math.min(18,(d-a)/4);
      spark(c,u,v,p,g,index,Math.min(1,(u-a)/fade,(d-u)/fade));
      if(++count>=(g.supply&&g.demand?4:2))break;
    }
  }
  // Follow the same geometry objects used by chartLayer, including nested
  // presets. One overlay gets one frame callback and one cancellation handle.
  function motionParts(g,kind,parts){
    if(!g||motion.has(g)||parts.has(g))return;
    if(kind==='presetBundle'||kind==='tradeSketch'||kind==='historicalRetest'&&g.parts){
      for(const part of g.parts||[])if(!part.removed)motionParts(part.geometry,part.request.kind,parts);
    }else if(kind==='zoneMap'){
      motionParts(g.zones,'zones',parts);
      motionParts(g.sr,'sr',parts);
      motionParts(g.fib,'zoneFibMark',parts);
    }else if(kind==='timedWicks'){
      motionParts(g,g.wickFib?'wickFib':g.points?'anchorTrend':'box',parts);
    }else if((g.extra||tools.has(kind))&&(kind!=='historicalRetest'||g.supply||g.demand)){
      parts.set(g,kind);
    }
  }
  function animate(g,update,kind,cx){
    if(!g||typeof update!=='function'||!root.requestAnimationFrame||
       root.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
    const pace=styles.get(cx)?.pace||'steady';
    if(pace==='off')return;
    const parts=new Map();
    motionParts(g,kind,parts);
    if(!parts.size)return;
    const tool=pace==='quick'?1050:pace==='slow'?1900:1400;
    const map=pace==='quick'?2200:pace==='slow'?3900:2900;
    const delay=tool*Math.min(.48,1.65/Math.max(1,parts.size-1));
    const tracks=[];
    let duration=0;
    for(const [geometry,type] of parts){
      const track={progress:0,offset:delay*tracks.length,span:tools.has(type)?tool:map};
      duration=Math.max(duration,track.offset+track.span);
      motion.set(geometry,track);
      tracks.push(track);
    }
    const state={start:root.performance.now(),progress:0};
    let frame,last=state.start,elapsed=0;
    function tick(timestamp){
      if(state.progress>=1)return;
      const now=Number.isFinite(timestamp)?timestamp:root.performance.now();
      // Limit a dropped frame to two normal display frames of travel.
      // A resumed background tab can settle immediately.
      const delta=Math.max(0,now-last);
      last=Math.max(last,now);
      elapsed+=Number.isFinite(timestamp)&&delta<1000?Math.min(delta,1000/30):delta;
      state.progress=elapsed>=duration-1e-6?1:elapsed/duration;
      for(const track of tracks)track.progress=state.progress===1?1:
        Math.min(1,Math.max(0,(elapsed-track.offset)/track.span));
      if(state.progress===1)for(const track of tracks)delete track.trails;
      if(state.progress<1)frame=root.requestAnimationFrame(tick);
      update();
    }
    frame=root.requestAnimationFrame(tick);
    return ()=>{state.progress=1;for(const track of tracks){track.progress=1;delete track.trails;}root.cancelAnimationFrame(frame);};
  }
  // Sample the actual tip in pane coordinates. A trail belongs to one
  // moving stroke only and never becomes part of the chart's saved geometry.
  function spark(c,x,y,phase,g,slot=0,opacity=1){
    const track=motion.get(g);
    if(!track||!Number.isFinite(x)||!Number.isFinite(y))return;
    const time=phase*track.span, trails=track.trails??=[];
    const trail=trails[slot]??=[];
    const last=trail.at(-1);
    if(last&&(time-last.time>125||Math.hypot(x-last.x,y-last.y)>85||
       time===last.time&&(last.x!==x||last.y!==y)))trail.length=0;
    if(!trail.length||time>last.time)trail.push({x,y,time});
    while(trail.length>28||time-trail[0].time>140)trail.shift();
    const alpha=opacity*Math.min(1,phase*14,(1-phase)*10);
    c.save();
    try{
      c.translate(x,y);
      c.setLineDash?.([]);
      c.lineCap=c.lineJoin='round';
      c.shadowBlur=0;
      let distance=0;
      for(let i=trail.length-1;i>0;i--){
        const a=trail[i],b=trail[i-1],step=Math.hypot(b.x-a.x,b.y-a.y);
        if(!step)continue;
        const strength=(1-distance/90)*(1-(time-b.time)/145);
        if(strength<=0)break;
        const f=Math.min(1,(90-distance)/step);
        c.beginPath();c.moveTo(a.x-x,a.y-y);
        c.lineTo(a.x-x+(b.x-a.x)*f,a.y-y+(b.y-a.y)*f);
        c.globalAlpha=alpha*strength*.36;c.strokeStyle='#00bfa6';c.lineWidth=1+strength*7;c.stroke();
        c.globalAlpha=alpha*strength;c.strokeStyle='#8affec';c.lineWidth=.6+strength*2;c.stroke();
        distance+=step;
      }
      const pulse=.5+.5*Math.sin(time*.009),radius=29+4*pulse;
      const glow=c.createRadialGradient(0,0,1,0,0,radius);
      glow.addColorStop(0,'#ecffff');glow.addColorStop(.16,'#5fffe6ce');
      glow.addColorStop(.42,'#10dec76b');glow.addColorStop(1,'#00aaba00');
      c.globalAlpha=alpha;c.fillStyle=glow;c.fillRect(-radius,-radius,radius*2,radius*2);
      // Short orbital highlights keep the tip distinct on light and dark themes.
      c.rotate(time*.003);
      for(let i=0;i<2;i++){
        c.strokeStyle=i?'#e5ffff':'#008c83';c.globalAlpha=alpha*.8;c.lineWidth=1.35;
        c.beginPath();c.arc(0,0,10+pulse,i*Math.PI,i*Math.PI+1.22);c.stroke();
      }
      c.globalAlpha=alpha;c.shadowColor='#009688';c.shadowBlur=5;
      c.strokeStyle='#008d85';c.lineWidth=1.1;c.fillStyle='#ffffff';
      const r=7.5+pulse*1.7;
      c.beginPath();c.moveTo(0,-r);
      for(let i=0;i<4;i++){c.quadraticCurveTo(1.4,-1.4,r,0);c.rotate(Math.PI/2);}
      c.closePath();c.stroke();c.fill();
    }finally{c.restore();c.beginPath();}
  }
  function reveal(c,g,x,y,size,cx,draw){
    const p=motion.get(g)?.progress??1;
    if(p>=1||!c.createRadialGradient)return false;
    const w=size.width,h=size.height;
    const points=g.extra.swings.map(v=>[x(v.time),y(v.price)])
      .filter(([a,b])=>Number.isFinite(a)&&Number.isFinite(b)&&a>=0&&a<=w&&b>=0&&b<=h);
    // Follow the visible distance of each stroke, including travel with
    // the pen raised. Nearby endpoints avoid racing back across the pane.
    const route=[];
    let length=0,tip;
    function segment(a,b,d,e,kind,color){
      const distance=Math.hypot(d-a,e-b);
      if(distance<.001)return;
      route.push({a,b,d,e,kind,color,start:length,distance});
      length+=distance;tip=[d,e];
    }
    for(let i=1;i<points.length;i++)segment(...points[i-1],...points[i],'swing');
    const swingEnd=length;
    function stroke(a,b,d,e,color){
      if(![a,b,d,e].every(Number.isFinite)||d<=a)return;
      const dx=d-a,dy=e-b;
      let lo=Math.max(0,-a/dx),hi=Math.min(1,(w-a)/dx);
      if(dy){
        lo=Math.max(lo,Math.min(-b/dy,(h-b)/dy));
        hi=Math.min(hi,Math.max(-b/dy,(h-b)/dy));
      }else if(b<0||b>h)return;
      if(hi<=lo)return;
      let start=[a+dx*lo,b+dy*lo],end=[a+dx*hi,b+dy*hi];
      if(tip){
        const dist=v=>Math.hypot(v[0]-tip[0],v[1]-tip[1]);
        if(dist(end)<dist(start))[start,end]=[end,start];
        segment(...tip,...start,'lift');
      }
      segment(...start,...end,'ink',color);
    }
    for(const l of g.lines)stroke(x(l.time),y(l.price),w,y(l.price),l.color);
    for(const r of g.rails)stroke(x(r.from),y(r.start),x(g.to),y(r.end),r.color);
    const at=glide(p)*length;
    c.save();
    try{
      if(!length){
        c.beginPath();c.rect(0,0,w*glide(p),h);c.clip();
        draw(c,g,x,y,size,cx);
        return true;
      }
      const q=length===swingEnd?glide(p):Math.max(0,(at-swingEnd)/(length-swingEnd));
      if(q>0){
        c.save();
        try{
          c.beginPath();c.rect(0,0,w*Math.min(1,q*1.6),h);c.clip();
          draw(c,{...g,lines:[],rails:[]},x,y,size,cx);
        }finally{c.restore();}
      }
      const fade=Math.max(0,1-q*6);
      c.lineJoin=c.lineCap='round';
      for(const s of route){
        const f=Math.min(1,Math.max(0,(at-s.start)/s.distance));
        const u=s.a+(s.d-s.a)*f,v=s.b+(s.e-s.b)*f;
        const swing=s.kind==='swing';
        if(s.kind!=='lift'&&(!swing||fade)){
          c.globalAlpha=swing?fade:1;
          c.strokeStyle=swing?'#88b4ad':s.color;c.lineWidth=swing?1:1.6;
          c.setLineDash(!swing&&s.b===s.e?[5,3]:[]);
          c.beginPath();c.moveTo(s.a,s.b);c.lineTo(u,v);c.stroke();
          if(swing){
            c.fillStyle='#cdffe9';c.beginPath();c.arc(s.a,s.b,2,0,Math.PI*2);c.fill();
          }
        }
        if(f<1){
          c.setLineDash([]);
          spark(c,u,v,p,g,0,s.kind==='lift'?1-.88*Math.sin(Math.PI*f):1);
          break;
        }
      }
    }finally{c.restore();}
    return true;
  }
  function paint(c,g,x,y,size,cx,rows=[]){
    if(!g.extra)return;
    c.save();
    try{
      c.font='11px system-ui';c.lineWidth=g.style?.width||1.25;
      const caption=(text,a,b)=>{
        if(g.style?.labels==='none')return;
        if(g.style?.labels==='column'){c.textAlign='right';a=size.width-7;}
        // Share the right margin with horizontal levels and other pattern labels.
        if(c.textAlign==='right'||a+(c.measureText?.(text)?.width||text.length*6)>size.width-175){
          const preferred=Math.max(14,Math.min(size.height-2,b));
          b=preferred;
          while(rows.some(top=>Math.abs(top-b)<14))b+=14;
          if(b>size.height-2){
            b=preferred;
            while(rows.some(top=>Math.abs(top-b)<14))b-=14;
            if(b<14)b=preferred;
          }
          rows.push(b);
        }
        c.fillText(text,a,b);
      };
      // Depth is a transient annotation only while the original chart is connected.
      const marks=historyMarks(cx,g.extra.market);
      if(session&&session.cx===cx&&session.symbol===String(g.extra.market).toUpperCase()+'USDT'&&current(session))marks.push(...session.feed.levels());
      if(marks.length){
        const occupied=[];
        for(const item of marks){
          const at=y(item.price);
          if(!Number.isFinite(at)||at<0||at>size.height)continue;
          let label=Math.max(at-3,14);
          while(occupied.some(k=>Math.abs(k-label)<14))label+=14;
          if(label>size.height)continue;
          occupied.push(label);
          c.strokeStyle=c.fillStyle=item.color;c.beginPath();c.moveTo(0,at);c.lineTo(38,at);c.stroke();
          caption(item.label+' @ '+price(item.price),6,label);
        }
      }
      for(const b of g.extra.boxes){
        const a=x(b.from),t=y(b.high),u=y(b.low);
        if(![a,t,u].every(Number.isFinite)||a>size.width)continue;
        c.globalAlpha=Number.isFinite(g.hover)&&(g.hover<t-5||g.hover>u+5) ? .23 : 1;
        c.fillStyle=b.color+'20';c.fillRect(a,t,size.width-a,Math.max(1,u-t));
        c.fillStyle=b.color;caption(b.label,Math.max(4,a+4),t-3);
      }
      c.globalAlpha=1;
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
        if(path.dashed)c.setLineDash?.([5,4]);
        c.strokeStyle=path.color;c.beginPath();c.moveTo(...p[0]);
        for(const point of p.slice(1))c.lineTo(...point);
        c.stroke();if(path.dashed)c.setLineDash?.([]);
        c.fillStyle=path.color;caption(path.label,Math.max(4,p[0][0]),p[0][1]-4);
      }
    }finally{c.restore();}
  }
  function createFeed(symbol,now=Date.now){
    let book,events=[],since=now(),lastTime=0;
    // Keep only side totals for longer observations, never a day of raw prints.
    const totals=[0,0],counts=[0,0];
    function observation(){
      const elapsed=Math.min(86400,Math.max(0,Math.floor((now()-since)/1000)));
      const span=Math.floor(elapsed/3600)+'h '+Math.floor(elapsed%3600/60)+'m '+elapsed%60+'s';
      return 'Bybit '+symbol+' • received during '+span+' of this connection only. No historical backfill.\n'+
        (counts[0]+counts[1]?'Estimated at bankruptcy prices • long '+short(totals[0])+' USDT ('+counts[0]+'), short '+short(totals[1])+' USDT ('+counts[1]+').':'No liquidation messages received.');
    }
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
          if(e.T>=since&&e.T<since+86400000){
            const side=e.S==='Buy'?0:1;
            totals[side]+=e.p*e.v;counts[side]++;
          }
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
    return {ingest,read,fresh,levels,observation};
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
  let session,completed;
  function report(item){
    return item.feed.read()+(item.day?'\nTracking up to 24 hours while this chart stays connected. Say “stop liquidation tracking” to end.\n'+item.feed.observation():'');
  }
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
    if(!reason||reason?.type==='pagehide')clearHistory();
    completed=null;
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
    if(item.day&&Date.now()-item.at>=86400000){
      const text='Observation ended. '+item.feed.observation();
      stop(text);completed={cx:item.cx,symbol:item.symbol,frame:item.frame,text};return false;
    }
    if((!item.day&&Date.now()-item.at>=300000)||Date.now()<item.at){
      stop('The five-minute Bybit session ended. Ask again to start a new observation.');
      return false;
    }
    return true;
  }
  function waitForBook(item){
    if(item.feed.fresh())return report(item);
    if(item.pending)return item.pending;
    item.pending=new Promise(resolve=>{item.resolve=resolve;});
    item.deadline=setTimeout(()=>{
      if(current(item))stop('No fresh Bybit '+item.symbol+' order book arrived within 3 seconds. Ask again to reconnect.');
    },3000);
    return item.pending;
  }
  const defaults={instant:true,pace:'steady',history:false,labels:'column',width:2,bull:'#0cb398',bear:'#e65d70',liquidity:'#e4a12b',level:'#4789d5',dim:false};
  const styles=new WeakMap(),maps=new WeakMap(),hover=new WeakMap();
  function bindMap(cx,g,valid,remove,update){
    const set=maps.get(cx)||new Set(),item={g,valid,remove};
    maps.set(cx,set);set.add(item);
    const move=e=>{
      if(!styles.get(cx)?.dim)return;
      const y=e?.point?.y;
      if(hover.get(cx)===y)return;
      hover.set(cx,y);
      update?.();
    };
    cx.chart?.subscribeCrosshairMove?.(move);
    return ()=>{set.delete(item);cx.chart?.unsubscribeCrosshairMove?.(move);};
  }
  function styled(g,cx){
    const s=styles.get(cx)||defaults;
    if(!g.extra)return g;
    const color=v=>v===red||v==='#e65d70'?s.bear:v===green||v==='#0cb398'?s.bull:s.level;
    const tint=r=>({...r,color:color(r.color)});
    return {...g,style:s,hover:s.dim?hover.get(cx):undefined,lines:g.lines.map(l=>({...l,color:/BSL|SSL/.test(l.label)?s.liquidity:s.level})),
      rails:g.rails.map(tint),bands:g.bands.map(b=>({...b,color:b.side==='supply'?s.bear:s.bull})),
      extra:{...g.extra,boxes:g.extra.boxes.map(tint),paths:g.extra.paths.map(tint),scenarios:g.extra.scenarios?.map(tint)}};
  }
  function nativeShapes(g,tz){
    const shapes=[],w=g.style?.width||2,at=Math.floor(Date.now()/1000);
    const put=(d,cc)=>shapes.push({...d,cc,w,at});
    const label=(text,t1,p1,cc)=>{if(text&&g.style?.labels!=='none')put({type:'x',text,t1,p1},cc);};
    for(const l of g.lines){
      put({type:'hr',t1:l.time-tz,p1:l.price,ls:'dash'},l.color);
      label(l.label,l.time-tz,l.price,l.color);
    }
    for(const r of g.rails)put({type:'t',t1:r.from-tz,p1:r.start,t2:g.to-tz,p2:r.end},r.color);
    for(const b of [...g.bands,...g.extra.boxes]){
      const cc=b.color||(b.side==='supply'?red:green);
      put({type:'r',t1:b.from-tz,p1:b.high,t2:g.to-tz,p2:b.low,fc:cc},cc);
      label(b.label||b.side,b.from-tz,b.high,cc);
    }
    for(const path of g.extra.paths){
      const vertices=path.points.map(([t,v])=>[t-tz,v]);
      put({type:'polyline',vertices,...(path.dashed?{ls:'dash'}:{})},path.color);
      label(path.label,...vertices[0],path.color);
    }
    return shapes;
  }
  function settings(env){
    const selected=()=>{const state=env.chartState?.();return state&&state.ready!==false&&env.drawingChart?.(state);};
    const cx=selected();
    if(!cx||!root.document)return 'Open X Charts and choose a chart first.';
    const market=cx.market(),frame=cx.interval?.();
    const same=()=>selected()===cx&&market===cx.market()&&frame===cx.interval?.();
    const modal=document.createElement('dialog');
    modal.setAttribute('aria-label','Saturn drawings');
    modal.style.cssText='background:#101816;color:#edf7f4;border:1px solid #33413c;border-radius:18px;padding:22px;width:min(365px,90vw);max-height:90vh;overflow:auto;font:14px system-ui;box-shadow:0 18px 70px #0007;color-scheme:dark';
    const add=(tag,text,parent=modal)=>{
      const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;
    };
    add('strong','Saturn drawings').style.fontSize='18px';
    add('p','Key levels and liquidity maps on this chart').style.color='#adbfba';
    const inputs={};
    for(const [key,name,values] of [['labels','Labels',[['shape','On shape'],['column','Column'],['none','None']]],
      ['pace','Drawing animation',[['quick','Quick'],['steady','Steady'],['slow','Slow'],['off','Off']]],
      ['instant','Draw immediately'],['history','Include liquidation history'],['dim','Dim other marks on hover'],['bull','Bullish'],['bear','Bearish'],['liquidity','Liquidity'],['level','Levels'],['width','Line width',[[1,'Thin'],[2,'Medium'],[3,'Thick']]]]){
      const row=add('label',name);row.style.cssText='display:flex;align-items:center;justify-content:space-between;min-height:39px';
      const input=inputs[key]=add(values?'select':'input','',row);
      if(values)for(const [v,t] of values)add('option',t,input).value=v;
      else input.type=typeof defaults[key]==='boolean'?'checkbox':'color';
      input.style.cssText='border:0;border-radius:6px;background:#24342e;accent-color:#39cda4;cursor:pointer;padding:2px';
    }
    function fill(s){for(const [k,el] of Object.entries(inputs))el[el.type==='checkbox'?'checked':'value']=s[k];}
    fill(styles.get(cx)||defaults);
    const read=()=>Object.fromEntries(Object.entries(inputs).map(([k,el])=>[k,el.type==='checkbox'?el.checked:k==='width'?+el.value:el.value]));
    add('p','Direct drawings are temporary and can be undone. Exchange history requests public BTC or ETH data from this site and, if needed, Deribit.').style.cssText='font-size:12px;color:#adbfba';
    const note=add('p','Conversion saves the latest map as editable chart drawings. Live depth and projections stay out of the saved copy. Use chart Undo to remove it.');
    note.style.cssText='font-size:12px;color:#adbfba';note.setAttribute('role','status');
    const button=(parent,name,run)=>{
      const b=add('button',name,parent);b.type='button';b.onclick=run;
      b.style.cssText='border:0;border-radius:9px;padding:9px 13px;color:inherit;background:#273732;cursor:pointer';
      return b;
    };
    const current=()=>Array.from(maps.get(cx)||[]).reverse().find(m=>m.valid());
    const target=current();
    const convert=button(modal,'Make ordinary drawings',()=>{
      if(!same()||!target||current()!==target||!target.valid()){note.textContent='Chart changed. Reopen drawing settings.';return;}
      convert.disabled=true;
      const previous=styles.get(cx);
      styles.set(cx,read());
      try{
        const shapes=nativeShapes(styled(target.g,cx),cx.TZ||0);
        const saved=root.MSDraw.apply(market,shapes,[]);
        if(!saved||saved.added.length!==shapes.length){
          note.textContent='Could not verify all saved drawings. I kept the overlay. Check chart Undo before retrying.';
          return;
        }
        target.remove();
        note.textContent='Saved '+saved.added.length+' editable objects. Use chart Undo to remove them.';
      }catch{note.textContent='Conversion interrupted. Check the chart before retrying.';}
      finally{if(previous)styles.set(cx,previous);else styles.delete(cx);repaint(cx);}
    });
    convert.style.width='100%';
    if(!target||!root.MSDraw?.apply){
      convert.disabled=true;convert.style.opacity='.45';
      note.textContent='Approve a key level or liquidity map on X Charts to convert it.';
    }
    const actions=add('div','');actions.style.cssText='display:flex;gap:8px;margin-top:18px';
    button(actions,'Reset',()=>fill(defaults)).style.marginRight='auto';
    button(actions,'Cancel',()=>modal.close());
    button(actions,'Apply',()=>{
      if(!same()){note.textContent='Chart changed. Reopen drawing settings.';return;}
      styles.set(cx,read());hover.delete(cx);repaint(cx);modal.close();
    }).style.cssText+=';background:#35c896;color:#06271e;font-weight:bold';
    modal.onclose=()=>modal.remove();document.body.append(modal);modal.showModal();
    return 'Drawing settings opened for this chart.';
  }
  let historyItem;
  function clearHistory(){
    const old=historyItem;historyItem=null;
    if(old){old.controller.abort();clearTimeout(old.expiry);repaint(old.cx);}
  }
  function historyMatches(item){
    if(!item||historyItem!==item)return false;
    const active=selected(item.env);
    return active?.cx===item.cx&&active.symbol===item.symbol&&item.frame===item.cx.interval?.();
  }
  function historyMarks(cx,market){
    const item=historyItem;
    if(!item?.data||item.cx!==cx||item.market!==market)return [];
    if(!historyMatches(item)||Date.now()-item.data.at>=300000)return [];
    return item.data.venues.flatMap(v=>v.peaks.map(p=>({
      price:p.price,color:p.side==='long'?red:green,
      label:v.venue+' '+p.side+' · '+short(p.value)+' '+v.unit+' · '+new Date(p.at).toISOString().slice(11,16)+' UTC'
    })));
  }
  const historyError='Liquidation history is unavailable. I have no verified historical totals for this chart.';
  function validVenue(v,at){
    const positive=n=>Number.isFinite(n)&&n>0;
    return v&&((v.venue==='Gate'&&v.unit==='USDT')||(v.venue==='Deribit'&&v.unit==='USD'))&&
      Number.isSafeInteger(v.from)&&Number.isSafeInteger(v.to)&&v.from<=v.to&&v.from>=at-86402000&&v.to<=at&&
      typeof v.partial==='boolean'&&Number.isSafeInteger(v.count)&&v.count>=0&&
      [v.long,v.short].every(n=>Number.isFinite(n)&&n>=0)&&Array.isArray(v.peaks)&&v.peaks.length<=2&&
      v.peaks.every(p=>p&&['long','short'].includes(p.side)&&positive(p.price)&&positive(p.value)&&
        p.value<=v[p.side]&&Number.isSafeInteger(p.at)&&p.at>=v.from&&p.at<=v.to);
  }
  function historyText(item){
    const stamp=t=>new Date(t).toISOString().slice(5,16).replace('T',' ');
    const lines=[item.market.toUpperCase()+' perpetual liquidations • estimated notional by venue.'];
    for(const v of item.data.venues){
      const label=v.venue==='Deribit'?'recent trades only':v.partial?'partial 24h window':'24h';
      lines.push(v.venue+' ('+label+') • '+stamp(v.from)+' to '+stamp(v.to)+' UTC.');
      lines.push(v.count?'Long '+short(v.long)+' '+v.unit+' · short '+short(v.short)+' '+v.unit+' across '+v.count+(v.count===1?' report.':' reports.'):'No liquidations reported in this sample.');
      if(v.venue==='Gate'&&v.partial&&Number.isInteger(v.coveredSeconds)){
        lines.push('Received '+(v.coveredSeconds/3600).toFixed(1)+' of 24 hours. Some fills may be missing.');
      }
      for(const p of v.peaks)lines.push('Largest '+p.side+' • '+short(p.value)+' '+v.unit+' at '+price(p.price)+'.');
    }
    if(!item.data.venues.some(v=>v.venue==='Gate'))lines.push('Gate 24h history unavailable.');
    if(!item.data.venues.some(v=>v.venue==='Deribit'))lines.push('Deribit sample unavailable.');
    if(session?.cx===item.cx&&current(session))lines.push(session.feed.observation());
    if(item.data.venues.some(v=>v.peaks.length))lines.push(listeners.get(item.cx)?.size?
      'Peak prices appear on the approved map when in view.':'Ask “mark liquidity” and approve the map to see peak prices.');
    return lines.join('\n');
  }
  function loadHistory(env){
    const chart=selected(env);
    if(!chart){clearHistory();return 'Select a live BTC or ETH chart for liquidation history.';}
    if(historyMatches(historyItem)){
      if(historyItem.pending)return historyItem.pending;
      if(historyItem.data&&Date.now()-historyItem.data.at<120000)return historyText(historyItem);
    }
    clearHistory();
    const {cx,symbol}=chart,market=symbol.slice(0,3).toLowerCase();
    const controller=new AbortController();
    const item=historyItem={cx,symbol,market,env,controller,frame:cx.interval?.()};
    item.pending=(async()=>{
      const timer=setTimeout(()=>controller.abort(),14500);
      // Import and some fetch implementations can outlive an abort signal.
      // Race each wait so late work cannot publish data after a stop.
      let interrupt;
      const cancelled=new Promise((_,reject)=>{
        interrupt=()=>reject(Error('History request interrupted'));
        controller.signal.addEventListener('abort',interrupt,{once:true});
      });
      const bounded=task=>Promise.race([task,cancelled]);
      try{
        const response=await bounded(root.fetch('/api/saturn-liquidations?market='+market,
          {signal:controller.signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'}));
        if(!response.ok)throw Error();
        const data=await bounded(response.json());
        if(!historyMatches(item))return changed;
        if(data?.market!==market||!Number.isSafeInteger(data.at)||data.at>Date.now()+30000||Date.now()-data.at>=300000||
          !Array.isArray(data.venues)||!data.venues.length||data.venues.length>2||
          new Set(data.venues.map(v=>v.venue)).size!==data.venues.length||!data.venues.every(v=>validVenue(v,data.at)))throw Error();
        if(!data.venues.some(v=>v.venue==='Deribit')&&root.document){
          // Only request a missing sample. No authentication, page URL, chart
          // contents or account data are passed to the public trade endpoint.
          const optional=setTimeout(()=>controller.abort(),4500);
          try{
            const {deribitHistory}=await bounded(import('./saturn-deribit.mjs?v=d043b2ad14'));
            if(!historyMatches(item))return changed;
            if(controller.signal.aborted)throw Error();
            const cutoff=Date.now();
            const sample=await bounded(deribitHistory(market,cutoff,(url,opts)=>root.fetch(url,{
              ...opts,credentials:'omit',referrerPolicy:'no-referrer',
              signal:AbortSignal.any([controller.signal,opts.signal])
            })));
            if(validVenue(sample,cutoff))data.venues.push(sample);
          }catch{/* The Gate report remains available independently. */}
          finally{clearTimeout(optional);}
          if(!historyMatches(item))return changed;
        }
        item.data=data;
        item.expiry=setTimeout(()=>{if(item===historyItem)clearHistory();},300000-(Date.now()-data.at));
        repaint(cx);
        return historyText(item);
      }catch{return historyItem===item?historyError:'History request cancelled.';}
      finally{controller.signal.removeEventListener('abort',interrupt);clearTimeout(timer);item.pending=null;if(!item.data&&historyItem===item)historyItem=null;}
    })();
    return item.pending;
  }
  function turn(text,env){
    const q=text.trim().toLowerCase().replace(/\s+/g,' ').replace(/[.?!]+$/,'');
    const speed=/^(?:please )?(?:draw (slower|faster|more slowly)|(?:set |change )?(?:the )?drawing (?:speed|animation) (?:to )?(quick|fast|steady|normal|slow|off)|turn (off|on) (?:the )?drawing animation)$/.exec(q);
    if(speed){
      const state=env?.chartState?.(),cx=state&&env.drawingChart?.(state);
      if(!cx||state.ready===false||cx.visible?.()===false)return 'Select a chart before changing drawing speed.';
      const value=speed[1]||speed[2]||speed[3];
      const pace=['faster','fast','quick'].includes(value)?'quick':['slow','slower','more slowly'].includes(value)?'slow':value==='off'?'off':'steady';
      styles.set(cx,{...(styles.get(cx)||defaults),pace});
      return 'Drawing animation is '+pace+' for new marks on this panel.';
    }
    if(/^(?:clear|hide|remove) (?:the )?liquidation history$/.test(q)){clearHistory();return 'Cleared historical liquidation marks.';}
    if(/^(?:show|check|read|refresh|compare|get)(?: me)? (?:the )?(?:liquidation history|historical liquidations|liquidations (?:over|for|in) (?:the )?(?:past |last )?24 ?(?:h|hours)|liquidations across exchanges|exchange liquidations|24h liquidation history)$/.test(q))return loadHistory(env);
    if(/^(?:(?:open|show|change|edit) )?(?:saturn |assistant )?drawing (?:settings|styles?)$/.test(q))return settings(env);
    if(/^(?:stop|disconnect) (?:live liquidity|the order book|liquidation tracking)$/.test(q)){
      stop();return stopped;
    }
    const day=/^(?:track|monitor|watch) (?:live )?liquidations for (?:the next )?24 ?(?:hours?|h)$/.test(q);
    if(/^(?:show|check|read)(?: me)? (?:the )?(?:24 ?(?:hour|h) liquidations|liquidation totals|liquidation summary)$/.test(q)){
      const view=selected(env);
      if(session?.day&&current(session))return session.feed.observation();
      if(completed&&view?.cx===completed.cx&&view.symbol===completed.symbol&&view.cx.interval?.()===completed.frame)return completed.text;
      if(q.includes('24'))return loadHistory(env);
      return 'No full observation saved on this chart. Say “track liquidations for 24 hours” to start collecting Bybit messages from now.';
    }
    if(!day&&!/^(?:show|check|read|start|refresh)(?: me)? (?:the )?(?:live liquidity|live liquidations|liquidations|order book|order book and liquidations)(?: on this chart)?$/.test(q))return null;
    const chart=selected(env);
    if(!chart){stop(changed);return 'Select a live BTC or ETH chart. Bybit perpetual data is separate from the chart feed.';}
    const {cx,symbol}=chart;
    if(session?.cx===cx&&session.symbol===symbol&&current(session)&&session.socket.readyState<=1){
      if(day)session.day=true;
      return waitForBook(session);
    }
    stop(changed);
    try{
      const socket=new root.WebSocket('wss://stream.bybit.com/v5/public/linear');
      const item=session={socket,env,cx,symbol,day,frame:cx.interval?.(),feed:createFeed(symbol),at:Date.now()};
      const fail=()=>{if(item===session)stop(unavailable);};
      const send=msg=>{try{socket.send(JSON.stringify(msg));}catch{fail();}};
      socket.onopen=()=>{if(current(item))send({op:'subscribe',args:['orderbook.50.'+symbol,'allLiquidation.'+symbol]});};
      socket.onmessage=e=>{
        if(item!==session||item.day&&Date.now()-item.at>=86400000&&!current(item))return;
        let msg;
        try{msg=JSON.parse(e.data);}catch{return;}
        if(msg?.success===false)return stop('Exchange subscription unavailable. Ask again to reconnect.');
        item.feed.ingest(msg);
        if(msg?.topic)bookChanged(item);
        if(item.pending&&item.feed.fresh()&&current(item))finish(item,report(item));
      };
      socket.onerror=socket.onclose=fail;
      item.timer=setInterval(()=>{
        if(current(item)&&socket.readyState===1)send({op:'ping'});
      },15000);
      return waitForBook(item);
    }catch{stop(unavailable);return unavailable;}
  }
  root.addEventListener?.('pagehide',stop);
  function cancelRead(pending){
    if(historyItem?.pending===pending)clearHistory();
    else if(session?.pending===pending)stop('Stopped the live feed request.');
  }
  const api={cancelRead,preferences:cx=>styles.get(cx),nativeShapes,bindMap,styled,animate,trace,reveal,enrich,utcReferenceLevels,paint,turn,stop,clearHistory,createFeed,observe};
  if(typeof module==='object'&&module.exports)module.exports=api;else root.AureumSaturnMap=api;
})(globalThis);
