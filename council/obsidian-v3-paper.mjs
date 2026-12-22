// The Obsidian V3 page keeps itself up to date (22 Dec 2026, owner: "yes, make the v3 page update by itself").
// The saved history (the private store, trades up to 18 Dec 2026) is never rewritten. The market job sends the trades of the
// model's own paper book over the last 40 days after each opening; the site keeps those after the history in its database and
// /cdata obsidian/v3.json answers the two as one file. Paper only: nothing here reads or places an order.
export const PAPER_DAYS=40;
const DAY=86400, MARKETS=new Set(['xau','nas100']);
const yearStart=t=>Date.UTC(new Date(t*1000).getUTCFullYear(),0,1)/1000;

// What the job sends: every trade of the book that began in the window. The book starts again each 1 January.
export function paperWindow(picked,through){
  const from=Math.max(through-PAPER_DAYS*DAY,yearStart(through));
  return {through,from,rows:picked.filter(x=>x.t>=from).map(({record:r})=>({...r,id:'v3-'+r.id,r0:Math.abs(r.entry-r.stop)}))};
}

const good=r=>r&&typeof r.id==='string'&&/^v3-[a-z0-9:-]{4,80}$/.test(r.id)&&MARKETS.has(r.market)&&[1,-1].includes(r.side)&&
  Number.isSafeInteger(r.t)&&[r.entry,r.stop,r.r0].every(x=>Number.isFinite(x)&&x>0)&&(r.R===null||Number.isFinite(r.R));

export async function preparePaper(db){
  await db.prepare('CREATE TABLE IF NOT EXISTS obsidian_v3_paper (id TEXT PRIMARY KEY, t INTEGER NOT NULL, doc TEXT NOT NULL)').run();
}

// The window sent replaces the same window here: a trade closes, an open one moves on. Older trades stay; one still open when
// its year ended is left out, as in the saved history.
export async function savePaper(db,{through,from,rows}={},now=Date.now()){
  if(!Number.isSafeInteger(through)||through%300||through*1000>now||now-through*1000>900000||
     from!==Math.max(through-PAPER_DAYS*DAY,yearStart(through))||!Array.isArray(rows)||rows.length>400||
     !rows.every(r=>good(r)&&r.t>=from&&r.t<=through)||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('paper trades refused');
  await preparePaper(db);
  const old=new Map(((await db.prepare('SELECT id,t,doc FROM obsidian_v3_paper').all()).results||[]).map(r=>[r.id,r]));
  if((old.get('through')?.t??0)>through)return {changed:0};
  const put=(id,t,doc)=>db.prepare('INSERT INTO obsidian_v3_paper (id,t,doc) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET t=excluded.t,doc=excluded.doc').bind(id,t,doc);
  const work=[], sent=new Set(rows.map(r=>r.id));
  for(const r of rows){const doc=JSON.stringify(r);if(old.get(r.id)?.doc!==doc)work.push(put(r.id,r.t,doc));}
  for(const [id,r] of old)if(id!=='through'&&!sent.has(id)&&(r.t>=from||JSON.parse(r.doc).R===null))
    work.push(db.prepare('DELETE FROM obsidian_v3_paper WHERE id=?').bind(id));
  const changed=work.length;
  work.push(put('through',through,'{}'));
  await db.batch(work);
  return {changed};
}

// The saved history with the newer trades behind it. Without any, the history as it is.
export async function withPaper(db,bytes){
  await preparePaper(db);
  const rows=(await db.prepare('SELECT id,t,doc FROM obsidian_v3_paper ORDER BY t').all()).results||[];
  const through=rows.find(r=>r.id==='through')?.t;
  if(!through)return bytes;
  const file=JSON.parse(new TextDecoder().decode(bytes)), have=new Set(file.records.map(r=>r.id));
  if(through<=file.through)return bytes;
  const more=rows.filter(r=>r.id!=='through'&&r.t>file.through&&!have.has(r.id)).map(r=>JSON.parse(r.doc));
  return new TextEncoder().encode(JSON.stringify({...file,at:new Date(through*1000).toISOString(),through,updates:true,records:[...file.records,...more]})).buffer;
}
