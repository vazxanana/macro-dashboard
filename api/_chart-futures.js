const ny = new Intl.DateTimeFormat('en-US', {timeZone:'America/New_York', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23'});
function stamp(t) {
  const p = Object.fromEntries(ny.formatToParts(t*1000).map(x=>[x.type,x.value]));
  return p.year+p.month+p.day+p.hour+p.minute+'00';
}
// Same delayed front contracts as ict/tracker.mjs. Never substitute cash or spot.
// Bound each read, including paged history. Fold unsupported intervals from finer candles.
// The contracts X Charts offers (assets/cp-core.js FUT; a test keeps the two lists equal). A micro has the price of its big contract, and
// the feed carries the big ones, so a micro reads those candles: the answer's inst says which.
const INST = { nq: '@ND.1', es: '@SP.1', ym: '@DJ.1', rty: '@TFS.1', gc: '@GC.1', si: '@SI.1', hg: '@HG.1', cl: '@CL.1', ng: '@NG.1' };
const MICRO = { mnq: 'nq', mes: 'es', mym: 'ym', m2k: 'rty', mgc: 'gc', sil: 'si', mhg: 'hg', mcl: 'cl', mng: 'ng' };
const instOf = (k) => { const b = Object.hasOwn(MICRO, k) ? MICRO[k] : k; return Object.hasOwn(INST, b) ? INST[b] : null; };
module.exports = async function futures(q, res, sec) {
  const inst = instOf(String(q.sym));
  const now = Math.floor(Date.now()/1000);
  const end = Math.min(now, Number(q.to ?? now));
  const count = Math.min(5000, Number(q.n ?? 500));
  const day = sec === 86400;
  if (!sec || sec < 60 || sec > 86400 || !Number.isInteger(count) || count < 1 ||
      !Number.isSafeInteger(end) || end < 946684800 || (q.from != null &&
      (!Number.isSafeInteger(+q.from) || +q.from < 946684800 || +q.from >= end))) {
    return res.status(400).json({error:'Invalid futures interval or range'});
  }
  const [iv, step] = day ? ['1D',86400] : sec>=3600 ? ['1H',3600] :
    sec===1800 ? ['30M',1800] : sec>=300 ? ['5M',300] : ['1M',60];
  const start = Math.floor((q.from == null ? end-count*sec*1.6-3*86400 : +q.from)/sec)*sec;
  const from = Math.max(start, Math.floor((end-6000*step)/sec)*sec);
  const url = 'https://ts-api.cnbc.com/harmony/app/bars/'+encodeURIComponent(inst)+'/'+iv+'/'+stamp(Math.floor(from/3600)*3600)+'/'+stamp(end)+'/adjusted/EST5EDT.json';
  try {
    const r = await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(8500)});
    if (!r.ok) throw Error();
    const raw = (await r.json()).barData?.priceBars;
    if (!Array.isArray(raw)) throw Error();
    const byTime = new Map();
    for (const b of raw) {
      const t = Math.floor(+b.tradeTimeinMills/1000);
      const [o,h,l,c] = [b.open,b.high,b.low,b.close].map(Number);
      if (![t,o,h,l,c].every(v=>Number.isFinite(v)&&v>0) || t>end || t<from) continue;
      if (!day && stamp(t).slice(8,10)==='17') continue;
      byTime.set(t,{open:o,high:Math.max(h,o,c),low:Math.min(l,o,c),close:c,volume:Math.max(0,+b.volume||0)});
    }
    const bars=[];
    for (const [t,b] of [...byTime].sort((a,b)=>a[0]-b[0])) {
      const time = day ? t : Math.floor(t/sec)*sec;
      if (q.from != null && time<+q.from) continue;
      const prev=bars.at(-1);
      if (prev && prev.time===time) {
        prev.high=Math.max(prev.high,b.high); prev.low=Math.min(prev.low,b.low);
        prev.close=b.close; prev.volume+=b.volume;
      } else bars.push({time,...b});
    }
    res.setHeader('Cache-Control','public, max-age=0, s-maxage=30');
    res.setHeader('Access-Control-Allow-Origin','*');
    return res.status(200).json({src:'CNBC', delayed:true, inst, tf:q.tf, bars:bars.slice(q.from==null?-count:-5000)});
  } catch {
    res.setHeader('Cache-Control','s-maxage=5');
    return res.status(502).json({error:'Delayed futures candles unavailable'});
  }
};
Object.assign(module.exports, { INST, MICRO, instOf });
