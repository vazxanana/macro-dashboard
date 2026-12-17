'use strict';
/* Convert a user-authorized TradingView chart export into a same-feed conformance fixture.
   No network requests; no generated expected values; exact, explicit plot column mapping. */
const fs=require('node:fs'),crypto=require('node:crypto');
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
function csv(raw){
 if(typeof raw!=='string'||raw.length>64*1024*1024)throw Error('Invalid or oversized CSV');
 raw=raw.replace(/^\uFEFF/,'');const rows=[];let row=[],field='',quoted=false,closed=false;
 function push(){row.push(field);field='';closed=false;}
 function line(){push();if(row.some(x=>x!==''))rows.push(row);row=[];}
 for(let i=0;i<raw.length;i++){const c=raw[i];if(quoted){if(c==='"'){if(raw[i+1]==='"'){field+='"';i++;}else{quoted=false;closed=true;}}else field+=c;continue;}
 if(c===',' ){push();continue;}if(c==='\r'||c==='\n'){if(c==='\r'&&raw[i+1]==='\n')i++;line();continue;}
 if(closed)throw Error('Unexpected characters after quoted field');
 if(c==='"'){if(field)throw Error('Unexpected quote');quoted=true;}else field+=c;}
 if(quoted)throw Error('Unclosed CSV quote');if(field||row.length||closed)line();
 if(rows.length<6)throw Error('Need a header and at least five candles');
 const headers=rows.shift().map(x=>x.trim());if(new Set(headers).size!==headers.length||headers.some(x=>!x))throw Error('Duplicate or empty CSV headers');
 if(rows.some(r=>r.length!==headers.length))throw Error('Inconsistent CSV column count');
 return {headers,rows};
}
function number(s,optional=false){if(optional&&/^(?:|na|nan|null)$/i.test(s.trim()))return null;if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s.trim()))throw Error('Invalid numeric CSV field: '+s.slice(0,40));const v=Number(s);if(!Number.isFinite(v))throw Error('Nonfinite numeric value');return v;}
function time(s){let v;if(/^\d{10}$/.test(s))v=Number(s);else if(/^\d{13}$/.test(s))v=Number(s)/1000;else if(/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(s))v=Date.parse(s)/1000;else throw Error('Use epoch timestamps or ISO timestamps with explicit timezone');if(!Number.isSafeInteger(v)||v<=0)throw Error('Invalid timestamp');return v;}
function importReference(raw,source,manifest){
 const {headers,rows}=csv(raw);
 if(!manifest||typeof manifest.id!=='string'||!manifest.id||typeof manifest.symbol!=='string'||!manifest.symbol||!Number.isSafeInteger(manifest.baseSec)||manifest.baseSec<1||!Array.isArray(manifest.plotColumns)||!manifest.plotColumns.length||manifest.plotColumns.length>24||!manifest.fullHistoryConfirmed||typeof manifest.origin!=='string'||!manifest.origin.trim())throw Error('Require id, symbol, timeframe, plot columns, origin and confirmation that exported data starts at script bar zero');
 const idx=name=>{const i=headers.indexOf(name);if(i<0)throw Error('Missing CSV column '+name);return i;};
 const names={time:'time',open:'open',high:'high',low:'low',close:'close',...manifest.columns};
 const at=Object.fromEntries(Object.entries(names).map(([k,v])=>[k,idx(v)]));
 const plot=manifest.plotColumns.map(idx);
 if(new Set(plot).size!==plot.length)throw Error('Duplicate plot mapping');
 const indexColumn=idx(manifest.indexColumn||'REF_bar_index');if(!plot.includes(indexColumn))throw Error('The bar-index verification plot must also be compared');
 if(typeof source!=='string'||!source.trim())throw Error('Missing exact Pine source');
 const bars=rows.map((r,i)=>{const b={time:time(r[at.time]),open:number(r[at.open]),high:number(r[at.high]),low:number(r[at.low]),close:number(r[at.close])};if(at.volume!=null)b.volume=number(r[at.volume],true);if(b.low>Math.min(b.open,b.close)||b.high<Math.max(b.open,b.close)||b.high<b.low)throw Error('Invalid OHLC row '+i);if(number(r[indexColumn])!==i)throw Error('Export omits history or contains misaligned bar_index at row '+i);return b;});
 if(bars.some((b,i)=>i&&b.time<=bars[i-1].time))throw Error('Candle timestamps must be strictly increasing');
 const reference={plots:plot.map(k=>rows.map(r=>number(r[k],true)))};
 if(manifest.trades!==undefined){if(!Array.isArray(manifest.trades))throw Error('Trade reference must be an array');for(const t of manifest.trades){for(const k of ['dir','qty','entry','exit','t0','t1'])if(!Number.isFinite(t[k]))throw Error('Trade reference requires direction, quantity, both fill prices and both timestamps');if(![-1,1].includes(t.dir)||t.qty<=0||t.t1<t.t0||!Number.isSafeInteger(t.t0)||!Number.isSafeInteger(t.t1))throw Error('Invalid normalized trade');}reference.trades=manifest.trades;}
 return {id:manifest.id,source,bars,baseSec:manifest.baseSec,options:{...manifest.options,scriptFirst:true,closeAtEnd:false},tolerance:manifest.tolerance??1e-8,provenance:{kind:'tradingview-export',origin:manifest.origin,symbol:manifest.symbol,rawSHA256:hash(raw),sourceSHA256:hash(source),fullHistoryConfirmed:true},reference};
}
if(require.main===module){try{const [csvFile,pineFile,manifestFile]=process.argv.slice(2);if(!csvFile||!pineFile||!manifestFile)throw Error('Usage: node scripts/tradingview-reference.cjs chart.csv source.pine manifest.json > fixture.json');console.log(JSON.stringify(importReference(fs.readFileSync(csvFile,'utf8'),fs.readFileSync(pineFile,'utf8'),JSON.parse(fs.readFileSync(manifestFile,'utf8'))),null,2));}catch(e){console.error(e.message);process.exitCode=1;}}
module.exports={csv,importReference};
