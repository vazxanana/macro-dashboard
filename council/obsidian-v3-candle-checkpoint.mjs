// Persistent raw-price checkpoint for V3 only. It contains candles, never orders,
// tokens, trade ledgers, strategy picks or broker account settings.
import {createHash} from 'node:crypto';
import {REVISION} from './obsidian-v3-demo-guard.mjs';

const STEP=300, markets=new Set(['xau','nas100']), PAGE=1024, MAX=300000;
const validTime=t=>Number.isSafeInteger(t)&&t>0&&t%STEP===0;
const positive=x=>Number.isFinite(x)&&x>0;
const same=(a,b)=>['time','open','high','low','close','volume','complete'].every(k=>a[k]===b[k]);
const digest=s=>createHash('sha256').update(s).digest('hex');
const month=t=>new Date(t*1000).toISOString().slice(0,7);
const pageFor=t=>Math.floor(t/(STEP*PAGE));
function sanitize(b) {
  if(b?.complete!==true||!validTime(b.time)||![b.open,b.high,b.low,b.close].every(positive)||
    b.low>Math.min(b.close,b.open)||b.high<Math.max(b.close,b.open)||
    !Number.isSafeInteger(b.volume)||b.volume<0)throw Error('invalid completed checkpoint candle');
  const {time,open,high,low,close,volume}=b;
  return {time,open,high,low,close,volume,complete:true};
}
function unpack(row) {
  if(typeof row?.body!=='string'||typeof row.sha!=='string'||digest(row.body)!==row.sha)
    throw Error('checkpoint integrity failure');
  const body=JSON.parse(row.body);
  if(!Array.isArray(body)||!body.length||body.length>PAGE)throw Error('checkpoint length invalid');
  const clear=body.map(sanitize);
  if(clear.some((b,i)=>pageFor(b.time)!==row.page||(i&&b.time<=clear[i-1].time)))throw Error('checkpoint index invalid');
  return clear;
}
export async function makeCandleCheckpoint(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS obsidian_v3_raw_candle_pages (
    revision TEXT NOT NULL, market TEXT NOT NULL, page INTEGER NOT NULL,
    body TEXT NOT NULL, sha TEXT NOT NULL, PRIMARY KEY(revision,market,page)
  )`).run();
  async function read(s,page) {
    return db.prepare(`SELECT page,body,sha FROM obsidian_v3_raw_candle_pages
      WHERE revision=? AND market=? AND page=?`).bind(REVISION,s,page).first();
  }
  return {
    async append({market,source,asOf,rows}={}){
      if(!markets.has(market)||source!=='oanda-unsmoothed-mid-m5'||!validTime(asOf)||
        !Array.isArray(rows)||!rows.length||rows.length>MAX)throw Error('checkpoint input not trusted');
      const clean=rows.map(sanitize);
      if(clean.some((b,i)=>b.time+STEP>asOf||(i&&b.time<=clean[i-1].time)))throw Error('future or unordered checkpoint candle');
      const pages=new Map();
      for(const b of clean){
        const k=pageFor(b.time);
        if(!pages.has(k))pages.set(k,[]);
        pages.get(k).push(b);
      }
      for(const [page,extra] of pages){
        const previous=await read(market,page), existing=previous?unpack(previous):[];
        const dedup=new Map(existing.map(b=>[b.time,b]));
        for(const b of extra){
          const old=dedup.get(b.time);
          if(old&&!same(old,b))throw Error('checkpoint candle revised');
          dedup.set(b.time,b);
        }
        const body=JSON.stringify([...dedup.values()].sort((a,b)=>a.time-b.time)), sha=digest(body);
        if(previous?.sha===sha)continue;
        const res=previous
          ?await db.prepare(`UPDATE obsidian_v3_raw_candle_pages SET body=?,sha=?
             WHERE revision=? AND market=? AND page=? AND sha=?`).bind(body,sha,REVISION,market,page,previous.sha).run()
          :await db.prepare(`INSERT INTO obsidian_v3_raw_candle_pages VALUES(?,?,?,?,?)
             ON CONFLICT DO NOTHING`).bind(REVISION,market,page,body,sha).run();
        if(res?.meta?.changes!==1)throw Error('checkpoint write raced; read and verify again');
      }
      return {market,accepted:clean.length,through:clean.at(-1).time+STEP};
    },
    async readPrefix({market,from,through}={}){
      if(!markets.has(market)||!validTime(from)||!validTime(through)||from>=through||
         through-from>3*366*86400)throw Error('invalid checkpoint range');
      const res=await db.prepare(`SELECT page,body,sha FROM obsidian_v3_raw_candle_pages
        WHERE revision=? AND market=? AND page>=? AND page<=? ORDER BY page`)
        .bind(REVISION,market,pageFor(from),pageFor(through-STEP)).all();
      const rows=(res.results||[]).flatMap(unpack).filter(b=>b.time>=from&&b.time<through);
      if(!rows.length||rows.length>MAX||rows.at(-1).time+STEP!==through||
        rows.some((b,i)=>i&&b.time<=rows[i-1].time))throw Error('complete checkpoint tail unavailable');
      return {market,from,through,firstMonth:month(rows[0].time),rows};
    },
  };
}
