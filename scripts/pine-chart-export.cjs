'use strict';
// Local-only comparison of one TradingView chart export with its original Pine source.
// No broker connection, clock inference, interpolation or generated reference data.
const crypto=require('node:crypto'),fs=require('node:fs');
const {compare}=require('./pine-conformance.cjs');
function cells(line){
 const row=[];let i=0;
 for(;;){
  if(line[i]==='"'){
   let field='';i++;
   for(;;){
    if(i===line.length)throw Error('Unclosed quote in CSV');
    if(line[i]!=='"'){field+=line[i++];continue;}
    if(line[++i]!=='"')break;
    field+='"';i++;
   }
   row.push(field.trim());
  }else{
   const start=i;
   while(i<line.length&&line[i]!==','){
    if(line[i]==='"')throw Error('Unexpected quote in CSV');
    i++;
   }
   row.push(line.slice(start,i).trim());
  }
  if(i===line.length)return row;
  if(line[i++]!==',')throw Error('Expected a comma in CSV');
 }
}
function timestamp(raw){
 if(/^\d{10,13}$/.test(raw)){
  const time=Number(raw)/(raw.length===13?1000:1);
  if(Number.isSafeInteger(time)&&(raw.length===10||raw.length===13))return time;
 }
 if(/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.000)?)?(?:Z|[+-]\d\d:\d\d)$/.test(raw)){
  const time=Date.parse(raw)/1000;
  if(Number.isSafeInteger(time))return time;
 }
 throw Error('Expected whole Unix seconds, milliseconds or an ISO timestamp with an explicit zone');
}
function number(raw,optional){
 if(optional&&/^(?:na|nan|n\/a)?$/i.test(raw))return null;
 if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(raw)||!Number.isFinite(+raw))throw Error('Invalid numeric field');
 return +raw;
}
function readChartColumns(csv,plots=[],{maxRows=50000}={}){
 if(typeof csv!=='string'||csv.length>32000000)throw Error('Use a chart export up to 32 million characters');
 const lines=csv.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/);
 if(lines.length<6||lines.length>maxRows+1)throw Error('Use 5 to '+maxRows.toLocaleString('en-US')+' chart rows');
 const headers=cells(lines.shift());
 function column(name,optional=false){
  const indices=headers.flatMap((h,i)=>h.toLowerCase()===name.toLowerCase()?[i]:[]);
  if(indices.length===0&&optional)return -1;
  if(indices.length!==1)throw Error('Missing or ambiguous column '+name);
  return indices[0];
 }
 const required=['time','open','high','low','close'].map(k=>column(k));
 const volume=column('volume',true),fields=plots.map(k=>column(k));
 if(new Set(fields).size!==fields.length||fields.some(i=>required.includes(i)||i===volume))throw Error('Select independent numeric plot columns');
 const bars=[],values=plots.map(()=>[]);
 for(const [index,line] of lines.entries()){
  try{
   const row=cells(line);
   if(row.length!==headers.length)throw Error('Wrong field count');
   const [stamp,o,h,l,c]=required.map(i=>row[i]);
   const b={time:timestamp(stamp),open:number(o),high:number(h),low:number(l),close:number(c)};
   if(index&&b.time<=bars[index-1].time)throw Error('Duplicate or unordered candle');
   if(b.high<Math.max(b.open,b.close)||b.low>Math.min(b.open,b.close))throw Error('Inconsistent OHLC');
   if(volume>=0){
    const v=number(row[volume],true);if(v!==null){if(v<0)throw Error('Negative volume');b.volume=v;}
   }
   bars.push(b);
   fields.forEach((col,j)=>values[j].push(number(row[col],true)));
  }catch(e){throw Error('CSV row '+(index+2)+': '+e.message);}
 }
 return {bars,values};
}
function chartFixture(csv,source,spec){
 const {id,origin,baseSec,plots,options={},tolerance,external}=spec;
 if(!id||!origin||!Number.isSafeInteger(baseSec)||baseSec<1)throw Error('Supply id, origin and the exact chart interval in seconds');
 if(!Array.isArray(plots)||!plots.length||plots.length>24||new Set(plots).size!==plots.length)throw Error('Supply unique plot columns in script order');
 const {bars,values}=readChartColumns(csv,plots);
 if(!values.some(v=>v.some(Number.isFinite)))throw Error('No numeric plot observations');
 return {id,source,bars,baseSec,tolerance,external,options:{scriptFirst:true,executionModel:'tradingview-ohlc',...options},
  reference:{plots:values},provenance:{kind:'chart-csv',origin}};
}
function normalizedFills(raw){
 if(typeof raw!=='string'||raw.length>32000000)throw Error('Use a normalized fills file up to 32 million characters');
 const fills=JSON.parse(raw);
 if(!Array.isArray(fills)||fills.length>50000)throw Error('Expected up to 50,000 ordered normalized fills');
 return fills.map((fill,index)=>{
  const error=()=>Error('Invalid normalized fill '+(index+1));
  if(!fill||typeof fill!=='object'||Array.isArray(fill))throw error();
  const {t0,t1,dir,entry,exit,qty,fees,pnl}=fill;
  const allowed=new Set(['t0','t1','dir','entry','exit','qty','fees','pnl']);
  if(Object.keys(fill).some(k=>!allowed.has(k)))throw error();
  if(!Number.isSafeInteger(t0)||!Number.isSafeInteger(t1)||t0<0||t1<t0||![1,-1].includes(dir))throw error();
  if(![entry,exit,qty].every(Number.isFinite)||qty<=0)throw error();
  if(fees!==undefined&&(!Number.isFinite(fees)||fees<0))throw error();
  if(pnl!==undefined&&!Number.isFinite(pnl))throw error();
  return fill;
 });
}
// Chart exports cover only loaded candles. Check a separately recorded range
// before running the strategy, so an accidentally truncated export cannot pass.
function checkWindow(window,bars){
 if(window===undefined)return false;
 if(!window||typeof window!=='object'||Array.isArray(window)||
  Object.keys(window).length!==3||
  !['firstTime','lastTime','rows'].every(k=>Object.hasOwn(window,k)&&Number.isSafeInteger(window[k]))||
  window.firstTime>=window.lastTime||window.rows<5||window.rows>50000)
  throw Error('chartWindow requires firstTime, lastTime (Unix seconds), and rows');
 const actual={firstTime:bars[0].time,lastTime:bars.at(-1).time,rows:bars.length};
 for(const k of Object.keys(actual))if(actual[k]!==window[k])
  throw Error('Chart window mismatch: '+k+' expected '+window[k]+', exported '+actual[k]);
 return true;
}
function checkChart(csv,source,spec,rawFills){
 const fixture=chartFixture(csv,source,spec);
 const chartWindowMatched=checkWindow(spec.chartWindow,fixture.bars);
 if(rawFills!==undefined){
  fixture.reference.trades=normalizedFills(rawFills);
  fixture.provenance.kind='chart-csv-and-normalized-fills';
 }
 const result=compare(fixture);
 return {...result,chartWindowMatched,columns:spec.plots,rows:fixture.bars.length,firstTime:fixture.bars[0].time,lastTime:fixture.bars.at(-1).time,
  csvSHA256:crypto.createHash('sha256').update(csv).digest('hex'),
  configSHA256:crypto.createHash('sha256').update(JSON.stringify(spec)).digest('hex'),
  ...(rawFills===undefined?{}:{fills:fixture.reference.trades.length,fillsSHA256:crypto.createHash('sha256').update(rawFills).digest('hex')}),
  referenceParityVerified:false};
}
if(require.main===module){
 try{
  const [chart,pine,config,fills,...extra]=process.argv.slice(2);
  if(!config||extra.length)throw Error('Usage: node scripts/pine-chart-export.cjs chart.csv script.pine config.json [normalized-fills.json]');
  const read=file=>fs.readFileSync(file,'utf8');
  const result=checkChart(read(chart),read(pine),JSON.parse(read(config)),fills===undefined?undefined:read(fills));
  console.log(JSON.stringify(result,null,2));if(!result.passed)process.exitCode=1;
 }catch(e){console.error(e.message);process.exitCode=2;}
}
module.exports={chartFixture,checkChart,cells,number,timestamp,readChartColumns};
