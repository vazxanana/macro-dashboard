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
  const indexOf=(bars,x,xloc)=>xloc==='xloc.bar_time'?forTime(bars,x):xloc==='xloc.bar_index'&&Number.isSafeInteger(x)?x:null;
  function prices(objects){
    let lo=Infinity,hi=-Infinity;
    for(const d of objects) for(const p of [d.y,d.y1,d.y2,d.top,d.bottom])if(num(p)){lo=Math.min(lo,p);hi=Math.max(hi,p);}
    return lo<=hi?{minValue:lo,maxValue:hi}:null;
  }
  function paint(ctx,w,h,rows,B,axis,series){
    const px=j=>j===null?null:axis.logicalToCoordinate(j);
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
      if(d.drawing==='line'){
        let x1=px(indexOf(B,d.x1,xloc)),x2=px(indexOf(B,d.x2,xloc)),y1=py(d.y1),y2=py(d.y2);
        const col=ink(d.color);
        if(!col||![x1,x2,y1,y2].every(num)||x1===x2&&y1===y2)continue;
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
        const x1=px(indexOf(B,d.left,xloc)),x2=px(indexOf(B,d.right,xloc)),y1=py(d.top),y2=py(d.bottom);
        if(![x1,x2,y1,y2].every(num)||Math.max(x1,x2)<0||Math.min(x1,x2)>w||Math.max(y1,y2)<0||Math.min(y1,y2)>h)continue;
        const left=Math.min(x1,x2),top=Math.min(y1,y2),ww=Math.abs(x2-x1),hh=Math.abs(y2-y1);
        const bg=ink(d.bgcolor),edge=ink(d.color);
        if(bg){ctx.fillStyle=bg;ctx.fillRect(left,top,ww,hh);}
        if(edge){stroke(edge,d.style,d.width);ctx.strokeRect(left,top,ww,hh);}
        if(ww>=12&&hh>=10&&typeof d.text==='string'&&d.text){
          ctx.font='12px system-ui,sans-serif';ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillStyle='#ffffff';
          ctx.fillText(d.text,left+ww/2,top+hh/2,ww-6);
        }
      }else if(d.drawing==='label'){
        const j=indexOf(B,d.x,xloc),x=px(j),observed=j==null?null:B[Math.round(j)];
        const y=py(d.yloc==='yloc.abovebar'?observed?.high:d.yloc==='yloc.belowbar'?observed?.low:d.y);
        if(!num(x)||!num(y)||x< -w||x>w*2||y< -h||y>h*2)continue;
        const col=ink(d.color),tc=ink(d.textcolor);
        const font=num(d.size)?Math.max(1,Math.min(100,d.size)):({ 'size.tiny':9,'size.small':11,'size.normal':13,'size.large':16,'size.huge':20 })[d.size]||12;
        const text=typeof d.text==='string'?d.text:'';
        const rows=text.split('\n').slice(0,8);
        ctx.font=font+'px system-ui,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
        const sy=font+2,bh=rows.length*sy+8,bw=Math.min(w,Math.max(16,...rows.map(row=>ctx.measureText(row).width+12)));
        const none=d.style==='label.style_none',up=d.style==='label.style_label_up'||d.yloc==='yloc.belowbar',
          down=d.style==='label.style_label_down'||d.yloc==='yloc.abovebar',
          side=d.style==='label.style_label_left'?1:d.style==='label.style_label_right'?-1:0;
        const cx=x+side*(bw/2+5),cy=y+(down?-1:up?1:0)*(bh/2+5);
        if(col&&!none){
          ctx.fillStyle=col;ctx.beginPath();ctx.roundRect(cx-bw/2,cy-bh/2,bw,bh,3);ctx.fill();
          if(up||down||side){
            ctx.beginPath();ctx.moveTo(x,y);
            if(side){ctx.lineTo(x+side*6,cy-4);ctx.lineTo(x+side*6,cy+4);}
            else{ctx.lineTo(cx-4,y+(down?-6:6));ctx.lineTo(cx+4,y+(down?-6:6));}
            ctx.closePath();ctx.fill();
          }
        }
        if(tc){ctx.fillStyle=tc;ctx.textAlign=d.textalign==='text.align_left'?'left':d.textalign==='text.align_right'?'right':'center';const tx=none?cx:ctx.textAlign==='left'?cx-bw/2+4:ctx.textAlign==='right'?cx+bw/2-4:cx;rows.forEach((s,k)=>ctx.fillText(s,tx,cy+(k-(rows.length-1)/2)*sy,Math.max(1,bw-8)));}
      }
    }
    ctx.restore();
  }
  class Layer {
    constructor(scaleDrawings=false){
      this.rows=[];this.bars=[];this.scaleDrawings=scaleDrawings;
      this.view={zOrder:()=> 'top',renderer:()=>this};
    }
    attached(p){this.series=p.series;this.axis=p.chart.timeScale();this.redraw=p.requestUpdate;}
    detached(){this.series=this.axis=this.redraw=null;}
    paneViews(){return [this.view];}
    set(rows,bars){this.rows=rows;this.bars=bars;this.range=this.scaleDrawings?prices(rows):null;this.redraw?.();}
    autoscaleInfo(){return this.range?{priceRange:this.range}:null;}
    draw(target){if(this.axis&&this.series&&this.rows.length)target.useMediaCoordinateSpace(({context,mediaSize})=>paint(context,mediaSize.width,mediaSize.height,this.rows,this.bars,this.axis,this.series));}
  }
  // Paint contiguous price segments in each script's own pane. Group adjacent
  // segments of the same color without creating per-bar drawing primitives.
  function paintBands(ctx,w,h,bands,axis,series){
    const visible=axis.getVisibleLogicalRange?.();
    if(!visible||!num(visible.from)||!num(visible.to))return;
    ctx.save();ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
    for(const band of bands){
      const {upper,lower,colors,fillgaps}=band,n=Math.min(upper.length,lower.length,colors.length);
      let j=Math.max(0,Math.floor(visible.from)-1),end=Math.min(n-1,Math.ceil(visible.to)+1);
      const valid=i=>num(upper[i])&&num(lower[i]);
      if(fillgaps)while(j>0&&!valid(j)&&ink(colors[j]))j--;
      let prev=null,group=null;
      const flush=()=>{if(group){ctx.fillStyle=group;ctx.fill();group=null;}};
      for(;j<=end;j++){
        const color=ink(colors[j]);
        if(!color){prev=null;flush();continue;}
        if(!valid(j)){if(!fillgaps){prev=null;flush();}continue;}
        const x=axis.logicalToCoordinate(j),y=series.priceToCoordinate(upper[j]),z=series.priceToCoordinate(lower[j]);
        if(![x,y,z].every(num)){prev=null;flush();continue;}
        if(prev){
          if(color!==group){flush();group=color;ctx.beginPath();}
          ctx.moveTo(prev.x,prev.y);ctx.lineTo(x,y);ctx.lineTo(x,z);ctx.lineTo(prev.x,prev.z);ctx.closePath();
        }
        prev={x,y,z};
      }
      flush();
    }
    ctx.restore();
  }
  class BandLayer {
    constructor(){this.rows=[];this.view={zOrder:()=> 'bottom',renderer:()=>this};}
    attached(p){this.series=p.series;this.axis=p.chart.timeScale();this.redraw=p.requestUpdate;}
    detached(){this.series=this.axis=this.redraw=null;}
    paneViews(){return [this.view];}
    set(rows){this.rows=rows;this.redraw?.();}
    draw(target){if(this.axis&&this.series&&this.rows.length)target.useMediaCoordinateSpace(({context,mediaSize})=>paintBands(context,mediaSize.width,mediaSize.height,this.rows,this.axis,this.series));}
  }
  const api={Layer,BandLayer,forTime,prices,paint,paintBands};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  if(root)root.CPPineDraw=api;
})(typeof window!=='undefined'?window:null);
