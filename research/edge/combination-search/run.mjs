// node research/edge/combination-search/run.mjs <candles.json {xau,nas100}> <xau|nas100> <out.json> [placebo repeats]
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
const ts=y=>Date.UTC(y,0,1)/1000, COST={xau:0.35/3000,nas100:2/20000}, HOLD={1:0.05,[-1]:0.01}, YEAR=365*86400;
export const TFS={M30:1800,H1:3600,H4:14400}, SIGNALS=['break20','break55','engulf','failed20','rsi2','cross','bigFollow','bigFade','pullback'];
const TREND=['any','with','against'], SESSION=['any','0-6','7-12','13-19'], VOL=['any','high','low'], STOPS=[1.5,3], EXITS=[2,4,0], LIFE=48;
export function resample(m5,sec){const out=[];let b=null;
  for(let i=0;i<m5.length;i++){const x=m5[i],t=Math.floor(x.time/sec)*sec;
    if(!b||b.t!==t){b={t,o:x.open,h:x.high,l:x.low,c:x.close,next:i+1};out.push(b);}else{b.h=Math.max(b.h,x.high);b.l=Math.min(b.l,x.low);b.c=x.close;b.next=i+1;}}
  return out;}
export function read(Q){
  const n=Q.length,c=Q.map(b=>b.c),atr=new Float64Array(n),e20=new Float64Array(n),e50=new Float64Array(n),sma=new Float64Array(n).fill(NaN),med=new Float64Array(n).fill(NaN);let sum=0,up=0,dn=0;const rsi=new Float64Array(n);
  const sorted=[],idx=(v)=>{let a=0,b=sorted.length;while(a<b){const m=(a+b)>>1;if(sorted[m]<v)a=m+1;else b=m;}return a;};
  for(let i=0;i<n;i++){const b=Q[i],p=i?c[i-1]:b.c,tr=Math.max(b.h,p)-Math.min(b.l,p),d=b.c-p;
    atr[i]=i?atr[i-1]+(tr-atr[i-1])/Math.min(i+1,14):tr;e20[i]=i?e20[i-1]+(b.c-e20[i-1])*2/21:b.c;e50[i]=i?e50[i-1]+(b.c-e50[i-1])*2/51:b.c;
    up+=(Math.max(d,0)-up)/2;dn+=(Math.max(-d,0)-dn)/2;rsi[i]=up+dn?100*up/(up+dn):50;
    sum+=b.c;if(i>=200)sum-=c[i-200];if(i>=199)sma[i]=sum/200;
    if(sorted.length===250){med[i]=sorted[125];sorted.splice(idx(atr[i-250]),1);}sorted.splice(idx(atr[i]),0,atr[i]);}
  return {c,atr,e20,e50,sma,med,rsi};}
export function side(Q,D,i,name){const b=Q[i],p=Q[i-1];
  const ext=n=>{let h=-Infinity,l=Infinity;for(let j=i-n;j<i;j++){h=Math.max(h,Q[j].h);l=Math.min(l,Q[j].l);}return [h,l];};
  if(name==='break20'||name==='break55'){const [h,l]=ext(name==='break20'?20:55);return b.c>h&&p.c<=h?1:b.c<l&&p.c>=l?-1:0;}
  if(name==='failed20'){const [h,l]=ext(20);return b.h>h&&b.c<h&&b.l>=l?-1:b.l<l&&b.c>l&&b.h<=h?1:0;}
  if(name==='engulf')return p.c<p.o&&b.c>b.o&&b.c>p.o&&b.o<=p.c?1:p.c>p.o&&b.c<b.o&&b.c<p.o&&b.o>=p.c?-1:0;
  if(name==='rsi2')return D.rsi[i]<10?1:D.rsi[i]>90?-1:0;
  if(name==='cross'){const a=Math.sign(D.e20[i]-D.e50[i]),z=Math.sign(D.e20[i-1]-D.e50[i-1]);return a!==z?a:0;}
  if(name==='pullback')return D.e20[i]>D.e50[i]&&p.c<D.e20[i-1]&&b.c>D.e20[i]?1:D.e20[i]<D.e50[i]&&p.c>D.e20[i-1]&&b.c<D.e20[i]?-1:0;
  if(b.h-b.l<=2*D.atr[i-1])return 0;const s=Math.sign(b.c-b.o);return name==='bigFollow'?s:-s;}
export function walk(m5,k,s,dist,rr,life){const e=m5[k].open,stop=e-s*dist,target=rr?e+s*rr*dist:null,end=m5[k].time+life;
  for(let j=k;j<m5.length;j++){const b=m5[j];if(b.time>=end)return [s*(b.open-e)/dist,b.time];
    if(j>k&&s*(b.open-stop)<=0)return [s*(b.open-e)/dist,b.time+300];
    if(s>0?b.low<=stop:b.high>=stop)return [-1,b.time+300];
    if(target&&(s>0?b.high>=target:b.low<=target))return [rr,b.time+300];}
  return null;}
export function stats(x){const n=x.length;if(n<3)return {n,mean:0,t:0};let m=0,v=0;for(const a of x)m+=a;m/=n;for(const a of x)v+=(a-m)**2;return {n,mean:+m.toFixed(4),t:+(m/Math.sqrt(v/(n-1)/n)).toFixed(2)};}
const mean=x=>x.length?x.reduce((a,b)=>a+b,0)/x.length:0;
export function look(tr,a,b){const v=tr.filter(r=>r.t>=ts(a)&&r.t<ts(b)),s=stats(v.map(r=>r.R));return {...s,buys:+mean(v.filter(r=>r.s>0).map(r=>r.R)).toFixed(4),sells:+mean(v.filter(r=>r.s<0).map(r=>r.R)).toFixed(4),
  halves:[mean(v.filter(r=>r.t<ts((a+b)/2)).map(r=>r.R)),mean(v.filter(r=>r.t>=ts((a+b)/2)).map(r=>r.R))]};}
export const picked=x=>x.n>=150&&x.t>=3&&x.buys>0&&x.sells>0&&x.halves.every(h=>h>0);
export const checked=x=>x.mean>0&&x.t>=1.65&&x.buys>0&&x.sells>0;
function main(){
  const [file,m,out,reps='20']=process.argv.slice(2), m5=JSON.parse(fs.readFileSync(file))[m];let seed=20261222;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>16)&1?1:-1;
  const runs=Array.from({length:1+ +reps},()=>({picked:0,families:0,checked:0,last:0})), finalists=[], all=[];
  for(const [tf,sec] of Object.entries(TFS)){const Q=resample(m5,sec),D=read(Q);
    for(const name of SIGNALS){const base=[];
      for(let i=260;i<Q.length;i++){const s=side(Q,D,i,name),k=Q[i].next;if(!s||k>=m5.length||m5[k].time-Q[i].t-sec>3600||!(D.atr[i]>0))continue;
        const h=new Date(m5[k].time*1000).getUTCHours();base.push({t:m5[k].time,k,s,atr:D.atr[i],up:Q[i].c>D.sma[i]?1:-1,ses:h<=6?1:h>=7&&h<=12?2:h>=13&&h<=19?3:0,vol:D.atr[i]>D.med[i]?1:2});}
      const best=runs.map(()=>null);
      for(const st of STOPS)for(const rr of EXITS){
        const both=base.map(x=>Object.fromEntries([1,-1].map(s=>{const w=walk(m5,x.k,s,st*x.atr,rr,LIFE*sec);if(!w)return [s,null];const e=m5[x.k].open;return [s,{t:x.t,s,end:w[1],R:w[0]-(COST[m]*e+HOLD[s]*e*(w[1]-x.t)/YEAR)/(st*x.atr)}];})));
        runs.forEach((run,r)=>{const sd=base.map(x=>r?rnd():x.s);
          for(const tr of TREND)for(let se=0;se<4;se++)for(let vo=0;vo<3;vo++){let free=0;const list=[];
            for(let i=0;i<base.length;i++){const x=base[i],s=sd[i];if(x.t<free||(se&&x.ses!==se)||(vo&&x.vol!==vo)||(tr!=='any'&&(x.up===s)!==(tr==='with')))continue;const o=both[i][s];if(!o)break;list.push(o);free=o.end;}
            const a=look(list,2014,2020);if(!r)all.push(a.t);
            if(picked(a)){run.picked++;if(!best[r]||a.t>best[r].a.t)best[r]={a,list,key:{market:m,tf,name,trend:tr,session:SESSION[se],vol:VOL[vo],stop:st,target:rr}};}}});}
      best.forEach((b,r)=>{if(!b)return;runs[r].families++;const c=look(b.list,2020,2023),ok=checked(c);if(ok)runs[r].checked++;const z=ok?look(b.list,2023,2027):null;if(z&&z.mean>0&&z.t>=2)runs[r].last++;
        if(!r)finalists.push({...b.key,pick:b.a,check:c,last:z,list:ok?b.list:undefined});});
    }console.log(m,tf,JSON.stringify(runs[0]));}
  fs.writeFileSync(out,JSON.stringify({market:m,tested:all.length,above3:all.filter(t=>t>=3).length,real:runs[0],luck:runs.slice(1),finalists}));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)main();
