const markets = new Set(['silver','gold','nasdaq','bitcoin','us30']);
const headers = {'cache-control':'private, no-store'};
const json = (value,status=200)=>Response.json(value,{status,headers});
const initialized=new WeakMap();
export async function init(db){
 if(initialized.has(db))return initialized.get(db);
 const ready=db.batch([
  db.prepare('CREATE TABLE IF NOT EXISTS saturn_lessons (market TEXT PRIMARY KEY,version INTEGER NOT NULL,lesson TEXT NOT NULL,outcome TEXT,approved INTEGER NOT NULL)'),
  db.prepare('CREATE TABLE IF NOT EXISTS saturn_handoffs (market TEXT PRIMARY KEY, note TEXT NOT NULL)'),
  db.prepare("CREATE TABLE IF NOT EXISTS saturn_jobs (id TEXT PRIMARY KEY,market TEXT NOT NULL,due INTEGER NOT NULL,every_ms INTEGER NOT NULL)"),
  db.prepare("CREATE TABLE IF NOT EXISTS saturn_notices (id TEXT PRIMARY KEY,body TEXT NOT NULL,at INTEGER NOT NULL)"),
  db.prepare("CREATE TABLE IF NOT EXISTS saturn_paper_memory (account TEXT,market TEXT,revision INTEGER,data TEXT,PRIMARY KEY(account,market))")
 ]).catch(error=>{initialized.delete(db);throw error;});
 initialized.set(db,ready);return ready;
}
export async function tick(db,now=Date.now()){
 await init(db);
 // All due occurrences are claimed and advanced in a single database transaction.
 await db.batch([
  db.prepare(`INSERT OR IGNORE INTO saturn_notices
   SELECT j.id||':'||j.due, CASE WHEN j.every_ms=0 THEN 'Reminder: review your '||j.market||' setup.'
    ELSE 'Scheduled '||j.market||' review. '||COALESCE(json_extract(m.data,'$.setup.description'),'No saved setup.')
    ||' Unfinished playbook reviews: '||(SELECT count(*) FROM json_each(m.data,'$.versions') WHERE json_extract(value,'$.outcome') IS NULL OR json_extract(value,'$.lesson') IS NULL)||'.'||COALESCE(' Pinned lesson: '||l.lesson,'') END, ?
   FROM saturn_jobs j LEFT JOIN saturn_paper_memory m ON m.account='owner' AND m.market=j.market LEFT JOIN saturn_lessons l ON l.market=j.market WHERE j.due<=?`).bind(now,now),
  db.prepare('DELETE FROM saturn_jobs WHERE due<=? AND every_ms=0').bind(now),
  db.prepare('UPDATE saturn_jobs SET due=due+(1+CAST((?-due)/every_ms AS INTEGER))*every_ms WHERE due<=? AND every_ms>0').bind(now,now)
 ]);
}
export async function requestJobs(req,db,now=Date.now()){
 await init(db);
 if(req.method==='GET'){
  const notices=await db.prepare('SELECT id,body FROM saturn_notices ORDER BY at,id LIMIT 12').all();
  return json({notices:notices.results});
 }
 if(req.method!=='POST')return json({},405);
 let b;try{b=await req.json();}catch{return json({},400);}
 if(markets.has(b?.market)&&['pin-lesson','read-lesson','unpin-lesson'].includes(b.op)){
  if(b.op==='unpin-lesson'){
   await db.prepare('DELETE FROM saturn_lessons WHERE market=?').bind(b.market).run();
   return json({reply:'Cleared the pinned '+b.market+' lesson.'});
  }
  if(b.op==='pin-lesson'){
   if(!Number.isSafeInteger(b.version)||b.version<1)return json({},400);
   const rows=await db.prepare("SELECT data FROM saturn_paper_memory WHERE account='owner' AND market=?").bind(b.market).all();
   const item=rows.results[0]&&JSON.parse(rows.results[0].data).versions.find(v=>v.number===b.version);
   if(!item?.lesson||!item.outcome)return json({reply:'Finish that version’s debrief before pinning a lesson.'});
   await db.prepare('INSERT INTO saturn_lessons VALUES(?,?,?,?,?) ON CONFLICT(market) DO UPDATE SET version=excluded.version,lesson=excluded.lesson,outcome=excluded.outcome,approved=excluded.approved')
    .bind(b.market,item.number,item.lesson,item.outcome,now).run();
  }
  const rows=await db.prepare('SELECT version,lesson,outcome FROM saturn_lessons WHERE market=?').bind(b.market).all();
  const l=rows.results[0];
  return json({reply:l?'Your pinned '+b.market+' lesson from version '+l.version+' ('+l.outcome+'): '+l.lesson:'No pinned lesson for '+b.market+'.'});
 }
 if(b?.op==='schedule'){
  const rows=await db.prepare('SELECT id, market, due, every_ms FROM saturn_jobs ORDER BY due,id').all();
  return json({reply:rows.results.length?rows.results.map(row=>row.market+' '+(row.every_ms?'review every '+row.every_ms/60000+' minutes':'reminder')+', due '+new Date(row.due).toISOString().slice(0,16).replace('T',' ')+' UTC.').join(' '):'You have no scheduled paper reviews.'});
 }
 if(markets.has(b?.market)&&['leave','read','clear'].includes(b.op)){
  if(b.op==='leave'){
   if(typeof b.note!=='string'||!b.note.trim()||b.note.length>500)return json({},400);
   await db.prepare('INSERT INTO saturn_handoffs VALUES(?,?) ON CONFLICT(market) DO UPDATE SET note=excluded.note').bind(b.market,b.note.trim()).run();
   return json({reply:'Saved your latest '+b.market+' handoff.'});
  }
  if(b.op==='clear'){
   await db.prepare('DELETE FROM saturn_handoffs WHERE market=?').bind(b.market).run();
   return json({reply:'Cleared the '+b.market+' handoff.'});
  }
  const rows=await db.prepare('SELECT note FROM saturn_handoffs WHERE market=?').bind(b.market).all();
  return json({reply:rows.results.length?'Your '+b.market+' handoff: '+rows.results[0].note:'No handoff saved for '+b.market+'.'});
 }
 if(markets.has(b?.market)&&['critique','guide'].includes(b.op)){
  const rows=await db.prepare("SELECT data FROM saturn_paper_memory WHERE account='owner' AND market=?").bind(b.market).all();
  if(!rows.results.length)return json({reply:'Save a '+b.market+' paper setup first.'});
  const snapshot=JSON.parse(rows.results[0].data),versions=snapshot.versions||[];
  const version=versions.findLast(v=>v.description===snapshot.setup.description);
  const evidence=version?'Saved version '+version.number+'.':'Current paper draft.';
  const outcome=version?.outcome?'You recorded '+version.outcome+'.':'No recorded outcome for this draft.';
  const checks=[];
  if(!/\b(stop|invalidat\w*)\b/i.test(snapshot.setup.description))checks.push('What price or close invalidates it?');
  if(!/\b(expir\w*|until|deadline)\b/i.test(snapshot.setup.description))checks.push('When does the idea expire?');
  const next=checks[0]||'Which completed candle would let you verify the trigger?';
  const reply=b.op==='guide'?'Start by reading the trigger: '+snapshot.setup.description+' Then answer: '+next+' Finally, replay the entry and record whether the trigger occurred.':
   evidence+' '+snapshot.setup.description+' '+outcome+' '+(checks.length?'Questions to resolve: '+checks.join(' '):'Expiry and invalidation are mentioned. Verify both against the chart.');
  return json({reply});
 }
 if(b?.op==='ack'&&typeof b.id==='string'){
  await db.prepare('DELETE FROM saturn_notices WHERE id=?').bind(b.id).run();return json({ok:true});
 }
 if(!markets.has(b?.market)||!['reminder','routine'].includes(b.kind))return json({},400);
 const id=b.kind+':'+b.market;
 if(b.op==='cancel'){
  await db.prepare('DELETE FROM saturn_jobs WHERE id=?').bind(id).run();return json({ok:true});
 }
 if(b.op!=='set'||!Number.isInteger(b.minutes)||b.minutes<1||b.minutes>1440)return json({},400);
 const delay=b.minutes*60000;
 await db.prepare('INSERT INTO saturn_jobs VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET due=excluded.due,every_ms=excluded.every_ms')
  .bind(id,b.market,now+delay,b.kind==='routine'?delay:0).run();
 return json({ok:true});
}
