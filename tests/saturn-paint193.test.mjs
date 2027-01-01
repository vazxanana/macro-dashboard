import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const src=readFileSync(new URL('../assets/ms-vprof.js',import.meta.url),'utf8');
function chart(){
 const labels=[],bars=[10,20,30,40].map((close,i)=>({time:i+1,low:close-1,high:close+1,close,volume:i===1?500:1}));
 const noop=()=>{},range={from:0,to:2},set={type:'vprof',rows:48,va:68};
 const ctx={setTransform:noop,clearRect:noop,save:noop,restore:noop,beginPath:noop,rect:noop,clip:noop,fillRect:noop,strokeRect:noop,
  setLineDash:noop,moveTo:noop,lineTo:noop,stroke:noop,measureText:()=>({width:30}),fillText:txt=>labels.push(txt)};
 const canvas={style:{},clientWidth:600,clientHeight:400,setAttribute:noop,getContext:()=>ctx};
 const host={isConnected:true,clientWidth:600,clientHeight:400,appendChild(c){c.parentNode=this;c.isConnected=true;}};
 const scale={getVisibleLogicalRange:()=>range,width:()=>600,subscribeVisibleLogicalRangeChange:noop};
 const cx={id:'cp0',chart:{timeScale:()=>scale},series:{priceToCoordinate:p=>390-p*8},bars:()=>bars,visible:()=>true,el:host};
 const root={devicePixelRatio:1,msInd:{list:()=>[set]},msCharts:{list:[cx]},addEventListener:noop,setInterval:noop,
  document:{documentElement:{dataset:{}},createElement:()=>canvas,addEventListener:noop},getComputedStyle:()=>({getPropertyValue:()=>''})};
 runInNewContext(src,root);
 return {root,ctx,cx,bars,range,labels,set,canvas,verify:()=>root.msVprofVerify(cx,48,68)};
}

test('profile verification repaints the visible range even when the latest bar and dimensions did not change',()=>{
 const p=chart();
 assert.equal(p.verify(),true);
 const first=p.labels.at(-1);
 assert.match(first,/^POC /);
 p.bars[0].volume=5000;
 assert.equal(p.verify(),true);
 assert.notEqual(p.labels.at(-1),first);
 assert.equal(p.labels.length,6);
 assert.equal(p.root.msVprofState()[0].poc.toFixed(2),p.labels.at(-1).slice(4));
});

test('wrong settings, wrong panel and invalid native ranges cannot confirm',()=>{
 const {root,cx,set,verify}=chart();
 for(const [rows,va] of [[47,68],[48,70],[48.5,68],[9,68],[201,68],[48,9],[48,100],['48',68]]){
  assert.equal(root.msVprofVerify(cx,rows,va),false);
 }
 assert.equal(root.msVprofVerify({...cx},48,68),false);
 set.rows=51;
 assert.equal(verify(),false);
});

test('stale painted canvases are never accepted as proof of a fresh profile',()=>{
 for(const change of [
  p=>p.root.msCharts.list=[],p=>p.root.msInd.list=()=>[],p=>p.cx.visible=()=>false,p=>p.cx.el.isConnected=false,
  p=>p.canvas.checkVisibility=()=>false,p=>p.canvas.clientHeight=0,p=>p.ctx.isContextLost=()=>true,
  p=>p.canvas.getContext=()=>null,p=>p.range.from=2,p=>p.range.to=Infinity,p=>p.bars[0].low=NaN,
  p=>p.bars[0].volume=Infinity,p=>p.bars.slice(0,3).forEach(b=>b.volume=0),p=>p.cx.series.priceToCoordinate=()=>-500,
  p=>p.cx.series.priceToCoordinate=()=>NaN,p=>p.ctx.fillText=()=>{p.set.va=60;},
  p=>p.ctx.strokeRect=()=>{throw Error('render stopped');}
 ]){
  const p=chart();
  assert.equal(p.verify(),true);
  change(p);
  assert.equal(p.verify(),false,change.toString());
 }
});
