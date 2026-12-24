/* Render the local Pine interpreter's drawing data, never executable source.
   Each primitive belongs to the same pane and lifecycle as its indicator. */
(function(root){
  'use strict';
  const num=Number.isFinite;
  const inks=/^(?:#[a-f0-9]{3,8}|rgba?\([\d.,%\s]+\)|[a-z]{3,20})$/i;
  const ink=(c)=>typeof c==='string'&&inks.test(c)?c:null;
  const barsTime=b=>b.time*1000;
  function forTime(bars,time){
    if(!num(time)||!bars.length||time<barsTime(bars[0])||time>barsTime(bars[bars.length-1]))return null;
    let lo=0,hi=bars.length-1;
    while(lo<hi){const m=(lo+hi)>>>1;if(barsTime(bars[m])<time)lo=m+1;else hi=m;}
    if(barsTime(bars[lo])===time)return lo;
    return lo-1+(time-barsTime(bars[lo-1]))/(barsTime(bars[lo])-barsTime(bars[lo-1]));
  }
  // a time outside the loaded candles stands as many candle lengths away as it is long (a line drawn into the future)
  function placeOf(bars,time){
    if(!num(time)||bars.length<2)return forTime(bars,time);
    const end=bars.length-1,step=Math.max(1,Math.min(...[1,2,3,4,5].map(k=>end-k>=0?barsTime(bars[end-k+1])-barsTime(bars[end-k]):Infinity)));
    return time>barsTime(bars[end])?end+Math.min(5000,(time-barsTime(bars[end]))/step):time<barsTime(bars[0])?-Math.min(50000,(barsTime(bars[0])-time)/step):forTime(bars,time);
  }
  const indexOf=(bars,x,xloc)=>xloc==='xloc.bar_time'?placeOf(bars,x):xloc==='xloc.bar_index'&&Number.isSafeInteger(x)?x:null;
  function prices(objects){
    let lo=Infinity,hi=-Infinity;
    for(const d of objects)if(d.drawing==='candles'&&!d.only)for(const q of d.v.slice(-1500))if(q){lo=Math.min(lo,q[2]);hi=Math.max(hi,q[1]);}
    for(const d of objects) for(const p of [d.y,d.y1,d.y2,d.top,d.bottom])if(num(p)){lo=Math.min(lo,p);hi=Math.max(hi,p);}
    return lo<=hi?{minValue:lo,maxValue:hi}:null;
  }
  // Everything a script shows besides its lines, as one list of things to paint: bgcolor, fill, plotcandle / plotbar, barcolor, linefill,
  // polylines, tables, then its lines, boxes and labels. r = the engine's result.
  // The plots a chart's own line, step or column cannot show: shapes, characters, arrows, breaks, circles, crosses, areas, shifted ones.
  const NATIVE=new Set(['line','stepline','histogram','columns']);
  const lookOf=p=>p.look||{k:p.hist?'columns':p.dots?'circles':'line'};
  const painted=p=>!!p.look&&(!NATIVE.has(p.look.k)||!!p.look.off);
  const lastOf=(v,look)=>look.last&&look.last<v.length?v.map((q,i)=>i<v.length-look.last?null:q):v;
  function plotRow(p,fallback){const k=lookOf(p);return {drawing:'plot',...k,off:k.off||0,v:lastOf(p.v,k),cols:p.cols,col:p.color||fallback||'#2962ff',w:p.w||1.5,text:p.text||'',ink:p.textcolor};}
  // all = also the plain lines, for a page with no chart series of its own (the strategy tester's picture)
  // over = asked to stand on the price chart (force_overlay, and barcolor always) when the script has a pane of its own
  function rowsOf(r,B,all){
    const out=[],line=ref=>typeof ref==='string'&&ref[0]==='h'?B.map(()=>r.hlines?.[+ref.slice(1)]?.price??null):r.plots?.[ref]?.v,by=new Map((r.drawings||[]).map(d=>[d.id,d]));
    (r.backgrounds||[]).forEach((cols,i)=>out.push({drawing:'background',cols,...(r.backgroundsOver?.[i]?{over:true}:{})}));
    for(const f of r.fills||[]){const a=line(f.a),b=line(f.b);if(a&&b)out.push({drawing:'fill',a,b,cols:f.cols,...(f.grad?{grad:f.grad}:{}),...(r.plots?.[f.a]?.look?.over?{over:true}:{}),off:r.plots?.[f.a]?.look?.off||r.plots?.[f.b]?.look?.off||0});}
    for(const cols of r.barColors||[])out.push({drawing:'candles',v:B.map(b=>[b.open,b.high,b.low,b.close]),cols,only:true,over:true});
    for(const c of r.candles||[])out.push({drawing:'candles',v:c.v,cols:c.cols,...(c.bars?{bars:true}:{}),...(c.wickcolor?{wick:c.wickcolor}:{}),...(c.bordercolor?{edge:c.bordercolor}:{}),...(c.over?{over:true}:{})});
    for(const f of r.linefills||[])if(by.has(f.a)&&by.has(f.b)&&f.color)out.push({drawing:'linefill',a:by.get(f.a),b:by.get(f.b),color:f.color,...(by.get(f.a).over?{over:true}:{})});
    for(const p of r.polylines||[])out.push(p);
    (r.plots||[]).forEach((p,i)=>{if(p.hidden||!all&&!painted(p))return;const row=plotRow(p,['#2962ff','#ff9800','#26a69a','#ab47bc','#ef5350','#00bcd4'][i%6]);row.plot=p;out.push(row);});
    out.push(...(r.drawings||[]));
    for(const t of r.tables||[])out.push(t);
    return all&&!r.overlay?out.filter(d=>!d.over):out;
  }
  const UNDER=new Set(['background','fill','linefill']);
  const SIZES={'size.auto':12,'size.tiny':9,'size.small':10,'size.normal':12,'size.large':15,'size.huge':20};
  // a script's text as Pine formats it: bold, italic, monospace
  const fontOf=(size,d)=>(/italic/.test(d.text_formatting)?'italic ':'')+(/bold/.test(d.text_formatting)?'700 ':'')+size+'px '+(/monospace/.test(d.text_font_family)?'ui-monospace,monospace':'system-ui,sans-serif');
  // one shape of the given size around a middle point, in the fill colour already set
  function glyph(ctx,kind,x,y,s){
    const r=s/2,go=(...P)=>{ctx.beginPath();ctx.moveTo(x+P[0]*r,y+P[1]*r);for(let i=2;i<P.length;i+=2)ctx.lineTo(x+P[i]*r,y+P[i+1]*r);ctx.closePath();ctx.fill();};
    if(kind==='circle'){ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();}
    else if(kind==='square')ctx.fillRect(x-r,y-r,s,s);
    else if(kind==='diamond')go(0,-1.15,1.15,0,0,1.15,-1.15,0);
    else if(kind==='triangleup')go(0,-.9,1,.8,-1,.8);
    else if(kind==='triangledown')go(0,.9,1,-.8,-1,-.8);
    else if(kind==='arrowup')go(0,-1,.9,0,.35,0,.35,1,-.35,1,-.35,0,-.9,0);
    else if(kind==='arrowdown')go(0,1,.9,0,.35,0,.35,-1,-.35,-1,-.35,0,-.9,0);
    else if(kind==='flag')go(-.7,-1,.9,-1,.45,-.45,.9,.1,-.4,.1,-.4,1,-.7,1);
    else if(kind==='cross')go(-.28,-1,.28,-1,.28,-.28,1,-.28,1,.28,.28,.28,.28,1,-.28,1,-.28,.28,-1,.28,-1,-.28,-.28,-.28);
    else go(-1,-.65,-.65,-1,0,-.35,.65,-1,1,-.65,.35,0,1,.65,.65,1,0,.35,-.65,1,-1,.65,-.35,0);
  }
  const SHAPE_PX={tiny:8,small:11,normal:15,large:22,huge:32};
  function plotted(ctx,w,h,d,px,py,stroke){
    if(d.hid)return;
    const x0=px(0),gap=px(1)-x0,v=d.v,n=v.length;if(!num(x0)||!(gap>0))return;
    const at=i=>x0+(i+d.off)*gap,from=Math.max(0,Math.floor(-x0/gap)-d.off-2),to=Math.min(n-1,Math.ceil((w-x0)/gap)-d.off+2),own=ink(d.own),paintOf=i=>own||(d.cols?ink(d.cols[i]):ink(d.col)),wide=d.wide||d.w,dash={dashed:'line.style_dashed',dotted:'line.style_dotted'}[d.dash]||'';
    if(d.k==='shape'||d.k==='char'||d.k==='arrow'){
      const size=num(d.size)&&d.size>0?Math.min(100,d.size):SHAPE_PX[d.size]||Math.max(7,Math.min(13,gap*.9)),lines=d.text?d.text.split('\n').slice(0,20):[],lh=12,edge=d.loc==='top'||d.loc==='bottom';
      let most=0;if(d.k==='arrow')for(let i=from;i<=to;i++)most=Math.max(most,Math.abs(d.mag[i]||0));
      for(let i=from;i<=to;i++){
        if(v[i]==null)continue;const c=paintOf(i),x=at(i),y0=edge?(d.loc==='top'?size/2+4:h-size/2-4):py(v[i]);if(!c||!num(y0)||y0<-300||y0>h+300)continue;
        ctx.fillStyle=c;ctx.setLineDash([]);
        if(d.k==='arrow'){const up=d.mag[i]>0,len=Math.max(d.min,Math.min(d.max,d.max*Math.abs(d.mag[i])/(most||1))),half=Math.max(2,Math.min(9,gap*.4)),s=up?1:-1,y=y0+s*3,head=Math.min(len,half*1.4);
          ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+half,y+s*head);ctx.lineTo(x+half*.4,y+s*head);ctx.lineTo(x+half*.4,y+s*len);ctx.lineTo(x-half*.4,y+s*len);ctx.lineTo(x-half*.4,y+s*head);ctx.lineTo(x-half,y+s*head);ctx.closePath();ctx.fill();continue;}
        const below=d.loc==='belowbar',above=d.loc==='abovebar',tag=d.k==='shape'&&/^label(up|down)$/.exec(d.shape),ty=ink(d.ink);
        if(tag){
          const down=tag[1]==='down',f=Math.max(10,Math.min(20,size)),L=lines.length?lines:[''];ctx.font='600 '+f+'px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
          const bw=Math.max(size,...L.map(t=>ctx.measureText(t).width+8)),bh=lines.length?L.length*(f+2)+4:size,tip=edge?y0+(d.loc==='top'?(down?bh+2:-size/2):(down?size/2:-bh-2)):y0+(above?-3:below?3:0),top=down?tip-5-bh:tip+5;
          ctx.beginPath();ctx.moveTo(x,tip);ctx.lineTo(x-4,down?tip-6:tip+6);ctx.lineTo(x+4,down?tip-6:tip+6);ctx.closePath();ctx.fill();ctx.beginPath();ctx.roundRect(x-bw/2,top,bw,bh,3);ctx.fill();
          ctx.fillStyle=ty||'#ffffff';lines.forEach((t,k)=>ctx.fillText(t,x,top+bh/2+(k-(lines.length-1)/2)*(f+2)));continue;
        }
        const y=y0+(above?-1:below?1:0)*(size/2+4);
        if(d.k==='char'){ctx.font=Math.round(size*1.25)+'px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(d.chr,x,y);}else glyph(ctx,d.shape,x,y,size);
        if(lines.length){ctx.fillStyle=ty||c;ctx.font='10px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';const s=above||d.loc==='bottom'?-1:1,first=y+s*(size/2+8)+(s<0?-(lines.length-1)*lh:0);lines.forEach((t,k)=>ctx.fillText(t,x,first+k*lh));}
      }
      return;
    }
    if(d.k==='histogram'||d.k==='columns'){const b=py(d.base||0);if(!num(b))return;const bw=d.k==='columns'?Math.max(1,gap*.7):Math.max(1,Math.min(wide,gap));for(let i=from;i<=to;i++){const c=paintOf(i),y=num(v[i])?py(v[i]):null;if(c&&num(y)){ctx.fillStyle=c;ctx.fillRect(at(i)-bw/2,Math.min(y,b),bw,Math.max(1,Math.abs(y-b)));}}return;}
    if(d.k==='circles'||d.k==='cross'){for(let i=from;i<=to;i++){const c=paintOf(i),y=num(v[i])?py(v[i]):null;if(c&&num(y)){ctx.fillStyle=c;glyph(ctx,d.k==='circles'?'circle':'cross',at(i),y,d.k==='circles'?Math.max(2,wide*2):4+wide*2);}}return;}
    // a line, a step or an area. A 'br' style stops at a gap; the others run across it
    const br=/br$/.test(d.k)||d.k==='stepline_diamond',step=/^step/.test(d.k),area=/^area/.test(d.k),b=area?py(d.base||0):null;let prev=-1;
    for(let i=from-1;i>=0;i--)if(num(v[i])){prev=i;break;}
    for(let i=from;i<=to;i++){
      if(!num(v[i])){if(br)prev=-1;continue;}
      const c=paintOf(i),x=at(i),y=py(v[i]);if(!num(y))continue;
      if(prev>=0&&c){const xa=at(prev),ya=py(v[prev]);if(num(ya)){
        if(area&&!d.lineOnly){const bb=num(b)?Math.max(-9,Math.min(h+9,b)):h;ctx.fillStyle=c;ctx.save();if(!/^(?:rgba|#[a-f0-9]{8}$)/i.test(c))ctx.globalAlpha=.5;ctx.beginPath();ctx.moveTo(xa,ya);ctx.lineTo(x+.3,y);ctx.lineTo(x+.3,bb);ctx.lineTo(xa,bb);ctx.closePath();ctx.fill();ctx.restore();}
        stroke(c,dash,wide);ctx.beginPath();
        if(step){const mid=xa+gap/2;ctx.moveTo(prev===i-1||!br?xa-gap/2:xa,ya);ctx.lineTo(i-1===prev?mid:x-gap/2,ya);ctx.lineTo(x-gap/2,y);ctx.lineTo(x+(i===n-1?gap/2:0),y);}else{ctx.moveTo(xa,ya);ctx.lineTo(x,y);}
        ctx.stroke();
      }}
      if(br&&c&&prev<0&&!num(v[i+1])){ctx.fillStyle=c;ctx.fillRect(x-(step?gap/2:1),y-wide/2,step?gap:2,Math.max(1,wide));}
      if(d.k==='stepline_diamond'&&c&&(prev<0||v[prev]!==v[i])){ctx.fillStyle=c;glyph(ctx,'diamond',x-gap/2,y,5+wide);}
      prev=i;
    }
  }
  // text cut into lines that fit a width, at words where it can
  function wrapped(ctx,text,width){
    const out=[];for(const para of text.split('\n')){let line='';for(const word of para.split(' ')){const next=line?line+' '+word:word;if(line&&ctx.measureText(next).width>width){out.push(line);line=word;}else line=next;if(out.length>60)return out;}out.push(line);}return out;
  }
  function extra(ctx,w,h,d,B,px,py,stroke,hits){
    if(d.drawing==='plot'){plotted(ctx,w,h,d,px,py,stroke);return true;}
    const half=Math.max(.5,Math.abs((px(1)??1)-(px(0)??0))/2);
    if(d.drawing==='background'){for(let i=0;i<d.cols.length;){const c=ink(d.cols[i]);let j=i+1;while(j<d.cols.length&&d.cols[j]===d.cols[i])j++;const x0=c&&px(i),x1=c&&px(j-1);if(c&&num(x0)&&num(x1)&&x1>=-half&&x0<=w+half){const left=Math.max(0,x0-half);ctx.fillStyle=c;ctx.fillRect(left,0,Math.min(w,x1+half)-left,h);}i=j;}return true;}
    if(d.drawing==='fill'){for(let i=1;i<d.a.length;i++){const g=d.grad?.[i];let c=ink(d.cols[i]);if(!c||![d.a[i-1],d.b[i-1],d.a[i],d.b[i]].every(num))continue;const x0=px(i-1+(d.off||0)),x1=px(i+(d.off||0));if(!num(x0)||!num(x1)||x1<0||x0>w)continue;if(d.grad){if(!g)continue;const ya=py(g[0]),yb=py(g[1]);if(!num(ya)||!num(yb))continue;if(Math.abs(ya-yb)<.5)c=ink(g[2])||c;else{c=ctx.createLinearGradient(0,ya,0,yb);c.addColorStop(0,ink(g[2])||'rgba(0,0,0,0)');c.addColorStop(1,ink(g[3])||'rgba(0,0,0,0)');}}ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(x0,py(d.a[i-1]));ctx.lineTo(x1+.4,py(d.a[i]));ctx.lineTo(x1+.4,py(d.b[i]));ctx.lineTo(x0,py(d.b[i-1]));ctx.closePath();ctx.fill();}return true;}
    if(d.drawing==='linefill'){const at=(l,k)=>px(indexOf(B,l['x'+k],l.xloc)),P=[at(d.a,1),py(d.a.y1),at(d.a,2),py(d.a.y2),at(d.b,2),py(d.b.y2),at(d.b,1),py(d.b.y1)],c=ink(d.color);if(c&&P.every(num)){ctx.fillStyle=c;ctx.beginPath();ctx.moveTo(P[0],P[1]);for(let i=2;i<8;i+=2)ctx.lineTo(P[i],P[i+1]);ctx.closePath();ctx.fill();}return true;}
    if(d.drawing==='candles'){for(let i=0;i<d.v.length;i++){const q=d.v[i],c=ink(d.cols[i])||(d.only?null:'#2962ff');if(!q||!c)continue;const x=px(i);if(!num(x)||x<-half||x>w+half)continue;const [o,hi,lo,cl]=q.map(py);if(![o,hi,lo,cl].every(num))continue;const bw=Math.max(1,half*1.4);const top=Math.min(o,cl),tall=Math.max(1,Math.abs(o-cl));ctx.fillStyle=ink(d.wick?.[i])||c;ctx.fillRect(x-.5,hi,1,Math.max(1,lo-hi));ctx.fillStyle=c;if(d.bars){ctx.fillRect(x-bw/2,o-.5,bw/2,1);ctx.fillRect(x,cl-.5,bw/2,1);continue;}ctx.fillRect(x-bw/2,top,bw,tall);const edge=ink(d.edge?.[i]);if(edge&&bw>=3&&tall>=3){ctx.strokeStyle=edge;ctx.lineWidth=1;ctx.setLineDash([]);ctx.strokeRect(x-bw/2+.5,top+.5,bw-1,tall-1);}}return true;}
    if(d.drawing==='polyline'){const P=d.points.map(p=>[px(indexOf(B,p.x,d.xloc)),py(p.y)]).filter(p=>p.every(num));if(P.length<2)return true;ctx.beginPath();ctx.moveTo(...P[0]);if(d.curved)for(let i=1;i<P.length;i++){const a=P[Math.max(0,i-2)],b=P[i-1],c=P[i],e=P[Math.min(P.length-1,i+1)];ctx.bezierCurveTo(b[0]+(c[0]-a[0])/6,b[1]+(c[1]-a[1])/6,c[0]-(e[0]-b[0])/6,c[1]-(e[1]-b[1])/6,c[0],c[1]);}else for(const p of P.slice(1))ctx.lineTo(...p);if(d.closed)ctx.closePath();if(ink(d.fill)){ctx.fillStyle=ink(d.fill);ctx.fill();}if(ink(d.color)&&d.width!==0){stroke(ink(d.color),d.style,d.width);ctx.stroke();}return true;}
    if(d.drawing==='table'){
      const cells=Object.entries(d.cells||{}).map(([k,c])=>{const [x,y]=k.split(',').map(Number);return {...c,x,y,lines:String(c.text||'').split('\n').slice(0,20)};}).filter(c=>c.x<50&&c.y<200);if(!cells.length)return true;
      const W=[],H=[],size=c=>num(c.text_size)&&c.text_size>0?Math.min(40,c.text_size):SIZES[c.text_size]||12;
      const merged=(d.merges||[]).filter(m=>m.every(Number.isInteger)&&m[2]>=m[0]&&m[3]>=m[1]&&m[2]<50&&m[3]<200),head=c=>merged.find(m=>m[0]===c.x&&m[1]===c.y),covered=c=>merged.some(m=>c.x>=m[0]&&c.x<=m[2]&&c.y>=m[1]&&c.y<=m[3]&&!(c.x===m[0]&&c.y===m[1]));
      for(const c of cells){if(covered(c)||head(c))continue;ctx.font=fontOf(size(c),c);W[c.x]=Math.max(W[c.x]||0,Math.min(w*.6,Math.max(num(c.width)?c.width/100*w:0,...c.lines.map(t=>ctx.measureText(t).width+12))));H[c.y]=Math.max(H[c.y]||0,num(c.height)?c.height/100*h:0,c.lines.length*(size(c)+3)+6);}
      // a merged cell takes the room of the cells it covers, and widens them when its text needs more
      const sum=(a,n=a.length,k=0)=>{let t=0;for(let i=k;i<n;i++)t+=a[i]||0;return t;};
      for(const c of cells){const m=!covered(c)&&head(c);if(!m)continue;ctx.font=fontOf(size(c),c);const need=Math.min(w*.9,Math.max(num(c.width)?c.width/100*w:0,...c.lines.map(t=>ctx.measureText(t).width+12))),tall=c.lines.length*(size(c)+3)+6;const more=Math.max(0,need-sum(W,m[2]+1,m[0]))/(m[2]-m[0]+1);if(more)for(let q=m[0];q<=m[2];q++)W[q]=(W[q]||0)+more;H[m[3]]=(H[m[3]]||0)+Math.max(0,tall-sum(H,m[3]+1,m[1]));}
      const tw=sum(W),th=sum(H),pos=String(d.position||'').replace('position.',''),k=Math.min(1,(w-12)/tw,(h-12)/th);
      const X=/left/.test(pos)?6:/center$/.test(pos)?(w-tw*k)/2:w-tw*k-6,Y=/^top/.test(pos)?6:/^middle/.test(pos)?(h-th*k)/2:h-th*k-6;
      ctx.save();ctx.translate(X,Y);ctx.scale(k,k);ctx.setLineDash([]);if(ink(d.bgcolor)){ctx.fillStyle=ink(d.bgcolor);ctx.fillRect(0,0,tw,th);}
      for(const c of cells){if(covered(c))continue;const m=head(c),x=sum(W,c.x),y=sum(H,c.y),cw=m?sum(W,m[2]+1,m[0]):W[c.x],ch=m?sum(H,m[3]+1,m[1]):H[c.y],f=size(c);if(ink(c.bgcolor)){ctx.fillStyle=ink(c.bgcolor);ctx.fillRect(x,y,cw,ch);}
        if(d.borderwidth>0&&ink(d.bordercolor)){stroke(ink(d.bordercolor),'',d.borderwidth);ctx.strokeRect(x,y,cw,ch);}
        ctx.font=fontOf(f,c);ctx.textBaseline='middle';ctx.textAlign=c.text_halign==='text.align_left'?'left':c.text_halign==='text.align_right'?'right':'center';ctx.fillStyle=ink(c.text_color)||'#9598a1';
        const tx=ctx.textAlign==='left'?x+6:ctx.textAlign==='right'?x+cw-6:x+cw/2;const block=c.lines.length*(f+3),ty=c.text_valign==='text.align_top'?y+3+block/2:c.text_valign==='text.align_bottom'?y+ch-3-block/2:y+ch/2;c.lines.forEach((t,i)=>ctx.fillText(t,tx,ty+(i-(c.lines.length-1)/2)*(f+3)));if(hits&&c.tooltip)hits.push([X+x*k,Y+y*k,cw*k,ch*k,String(c.tooltip)]);}
      if(d.framewidth>0&&ink(d.framecolor)){stroke(ink(d.framecolor),'',d.framewidth);ctx.strokeRect(0,0,tw,th);}
      ctx.restore();return true;
    }
    return false;
  }
  // shift = how many candles of the chart stand before B's first one (a script worked out on a stretch of a long chart)
  function paint(ctx,w,h,rows,B,axis,series,part,shift=0,hits=null){
    const px=j=>j===null?null:axis.logicalToCoordinate(j+shift);
    const py=v=>num(v)?series.priceToCoordinate(v):null;
    const stroke=(c,style,width)=>{
      ctx.strokeStyle=c;
      ctx.lineWidth=Math.max(1,Math.min(10,num(width)?width:1));
      ctx.setLineDash(style==='line.style_dotted'?[2,3]:style==='line.style_dashed'?[6,4]:[]);
    };
    const path=(x1,y1,x2,y2)=>{ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();};
    const arrow=(x,y,backX,backY,size=7)=>{
      if(x===backX&&y===backY)return;
      const a=Math.atan2(y-backY,x-backX);
      ctx.beginPath();ctx.moveTo(x-size*Math.cos(a-.5),y-size*Math.sin(a-.5));ctx.lineTo(x,y);ctx.lineTo(x-size*Math.cos(a+.5),y-size*Math.sin(a+.5));ctx.stroke();
    };
    ctx.save();
    ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
    for(const d of rows){
      const xloc=d.xloc;
      if(part&&(part==='under')!==UNDER.has(d.drawing))continue;
      if(extra(ctx,w,h,d,B,px,py,stroke,hits))continue;
      if(d.drawing==='line'){
        let x1=px(indexOf(B,d.x1,xloc)),x2=px(indexOf(B,d.x2,xloc)),y1=py(d.y1),y2=py(d.y2);
        const col=ink(d.color);
        if(!col||d.width===0||![x1,x2,y1,y2].every(num)||x1===x2&&y1===y2)continue;
        stroke(col,d.style,d.width);
        const sx=x1,sy=y1,ex=x2,ey=y2;
        if(x1!==x2){
          const gradient=(y2-y1)/(x2-x1);
          if(d.extend==='extend.left'||d.extend==='extend.both'){if(x1<x2){y1+=(0-x1)*gradient;x1=0;}else{y2+=(0-x2)*gradient;x2=0;}}
          if(d.extend==='extend.right'||d.extend==='extend.both'){if(x1>x2){y1+=(w-x1)*gradient;x1=w;}else{y2+=(w-x2)*gradient;x2=w;}}
        }
        path(x1,y1,x2,y2);
        if(d.style==='line.style_arrow_left'||d.style==='line.style_arrow_both')arrow(sx,sy,ex,ey);
        if(d.style==='line.style_arrow_right'||d.style==='line.style_arrow_both')arrow(ex,ey,sx,sy);
      }else if(d.drawing==='box'){
        let x1=px(indexOf(B,d.left,xloc)),x2=px(indexOf(B,d.right,xloc));if(num(x1)&&num(x2)){if(d.extend==='extend.right'||d.extend==='extend.both')x2=Math.max(x1,x2,w+4);if(d.extend==='extend.left'||d.extend==='extend.both')x1=Math.min(x1,x2,-4);}
        const y1=py(d.top),y2=py(d.bottom);
        if(![x1,x2,y1,y2].every(num)||Math.max(x1,x2)<0||Math.min(x1,x2)>w||Math.max(y1,y2)<0||Math.min(y1,y2)>h)continue;
        const left=Math.min(x1,x2),top=Math.min(y1,y2),ww=Math.abs(x2-x1),hh=Math.abs(y2-y1);
        const bg=ink(d.bgcolor),edge=ink(d.color);
        if(bg){ctx.fillStyle=bg;ctx.fillRect(left,top,ww,hh);}
        if(edge&&d.width!==0){stroke(edge,d.style,d.width);ctx.strokeRect(left,top,ww,hh);}
        if(ww>=12&&hh>=10&&typeof d.text==='string'&&d.text){
          ctx.font='12px system-ui,sans-serif';ctx.textBaseline='middle';ctx.textAlign=d.text_halign==='text.align_left'?'left':d.text_halign==='text.align_right'?'right':'center';ctx.fillStyle=ink(d.textcolor)||'#ffffff';
          const fs=num(d.text_size)&&d.text_size>0?Math.min(40,d.text_size):SIZES[d.text_size]||12;ctx.font=fontOf(fs,d);const TL=d.text_wrap==='text.wrap_auto'?wrapped(ctx,d.text,Math.max(10,ww-8)):d.text.split('\n').slice(0,60),lh=fs+3,seenL=Math.max(0,left),seenR=Math.min(w,left+ww);
          const mid=d.text_valign==='text.align_top'?top+3+TL.length*lh/2:d.text_valign==='text.align_bottom'?top+hh-3-TL.length*lh/2:top+hh/2;
          TL.forEach((t,i)=>ctx.fillText(t,ctx.textAlign==='left'?seenL+4:ctx.textAlign==='right'?seenR-4:(seenL+seenR)/2,mid+(i-(TL.length-1)/2)*lh,Math.max(1,ww-6)));
        }
      }else if(d.drawing==='label'){
        const j=indexOf(B,d.x,xloc),x=px(j),observed=j==null?null:B[Math.round(j)];
        const y=py(d.yloc==='yloc.abovebar'?observed?.high:d.yloc==='yloc.belowbar'?observed?.low:d.y);
        if(!num(x)||!num(y)||x< -w||x>w*2||y< -h||y>h*2)continue;
        const col=ink(d.color),tc=ink(d.textcolor);
        const font=num(d.size)?Math.max(1,Math.min(100,d.size)):({ 'size.tiny':9,'size.small':11,'size.normal':13,'size.large':16,'size.huge':20 })[d.size]||12;
        const text=typeof d.text==='string'?d.text:'';
        const rows=text.split('\n').slice(0,8);
        ctx.font=fontOf(font,d);ctx.textAlign='center';ctx.textBaseline='middle';ctx.setLineDash([]);
        const sy=font+2,bh=rows.length*sy+8,bw=Math.min(w,Math.max(16,...rows.map(row=>ctx.measureText(row).width+12)));
        const tip=(a,b,c,e)=>{if(hits&&d.tooltip)hits.push([a,b,c,e,d.tooltip]);},shape=/^label\.style_(circle|square|diamond|flag|arrowup|arrowdown|xcross|cross|triangleup|triangledown)$/.exec(d.style)?.[1];
        if(shape){
          // circles, squares and diamonds hold their text; beside the other shapes it stands above, or below what points up
          const holds=/circle|square|diamond/.test(shape)&&text,size=holds?Math.max(font,Math.hypot(bw-8,shape==='square'?0:bh-8)+(shape==='diamond'?bh:4)):font*1.3,my=y+(d.yloc==='yloc.abovebar'?-1:d.yloc==='yloc.belowbar'?1:0)*(size/2+4);
          if(col){ctx.fillStyle=col;glyph(ctx,shape,x,my,size);}
          if(tc&&text){ctx.fillStyle=tc;const s=/up$/.test(shape)?1:-1,mid=holds?my:my+s*(size/2+rows.length*sy/2+2);rows.forEach((t,k)=>ctx.fillText(t,x,mid+(k-(rows.length-1)/2)*sy));}
          tip(x-size/2,my-size/2,size,size);continue;
        }
        const corner=/^label\.style_label_(lower|upper)_(left|right)$/.exec(d.style);
        const none=d.style==='label.style_none'||d.style==='label.style_text_outline',up=d.style==='label.style_label_up'||d.yloc==='yloc.belowbar',
          down=d.style==='label.style_label_down'||d.yloc==='yloc.abovebar',
          side=d.style==='label.style_label_left'?1:d.style==='label.style_label_right'?-1:0;
        const cx=corner?x+(corner[2]==='left'?1:-1)*bw/2:x+side*(bw/2+5),cy=corner?y+(corner[1]==='lower'?-1:1)*(bh/2+5):y+(down?-1:up?1:0)*(bh/2+5);tip(cx-bw/2,cy-bh/2,bw,bh);
        if(col&&!none){
          ctx.fillStyle=col;ctx.beginPath();ctx.roundRect(cx-bw/2,cy-bh/2,bw,bh,3);ctx.fill();
          if(up||down||side||corner){
            ctx.beginPath();ctx.moveTo(x,y);
            if(corner){const s=corner[2]==='left'?1:-1,t=y+(corner[1]==='lower'?-7:7);ctx.lineTo(x,t);ctx.lineTo(x+s*7,t);}
            else if(side){ctx.lineTo(x+side*6,cy-4);ctx.lineTo(x+side*6,cy+4);}
            else{ctx.lineTo(cx-4,y+(down?-6:6));ctx.lineTo(cx+4,y+(down?-6:6));}
            ctx.closePath();ctx.fill();
          }
        }
        if(tc){ctx.fillStyle=tc;ctx.textAlign=d.textalign==='text.align_left'?'left':d.textalign==='text.align_right'?'right':'center';const tx=none?cx:ctx.textAlign==='left'?cx-bw/2+4:ctx.textAlign==='right'?cx+bw/2-4:cx;if(col&&d.style==='label.style_text_outline'){ctx.strokeStyle=col;ctx.lineWidth=3;rows.forEach((s,k)=>ctx.strokeText(s,tx,cy+(k-(rows.length-1)/2)*sy));}rows.forEach((s,k)=>ctx.fillText(s,tx,cy+(k-(rows.length-1)/2)*sy,Math.max(1,bw-8)));}
      }
    }
    ctx.restore();
  }
  class Layer {
    constructor(scaleDrawings=false){
      this.rows=[];this.bars=[];this.scaleDrawings=scaleDrawings;
      const layer=this;this.view={zOrder:()=> 'top',renderer:()=>this};this.under={zOrder:()=>'bottom',renderer:()=>({draw:target=>layer.draw(target,'under')})};
    }
    attached(p){this.series=p.series;this.axis=p.chart.timeScale();this.redraw=p.requestUpdate;}
    detached(){this.series=this.axis=this.redraw=null;}
    paneViews(){return this.rows.some(d=>UNDER.has(d.drawing))?[this.under,this.view]:[this.view];}
    set(rows,bars,shift=0){this.rows=rows;this.bars=bars;this.shift=shift;this.range=this.scaleDrawings?prices(rows):null;this.redraw?.();}
    autoscaleInfo(){return this.range?{priceRange:this.range}:null;}
    draw(target,part='over'){if(this.axis&&this.series&&this.rows.length)target.useMediaCoordinateSpace(({context,mediaSize})=>{if(part!=='under')this.hits=[];paint(context,mediaSize.width,mediaSize.height,this.rows,this.bars,this.axis,this.series,part,this.shift||0,this.hits);});}
    // the tooltip of the label or table cell under a point of this pane
    tipAt(x,y){const L=this.hits||[];for(let i=L.length-1;i>=0;i--){const q=L[i];if(x>=q[0]&&x<=q[0]+q[2]&&y>=q[1]&&y<=q[1]+q[3])return q[4];}return '';}
  }
  const api={Layer,forTime,prices,paint,rowsOf,painted};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(root)root.CPPineDraw=api;
})(typeof window!=='undefined'?window:null);
