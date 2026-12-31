// What Obsidian V3 did on the owner's demo accounts, for the owner's Live page: the trades it took, the signals it skipped and
// why, and when each account was last checked. Records only: nothing here sends, changes or holds back an order.
import {REVISION} from './obsidian-v3-demo-guard.mjs';
const KEEP_MS=90*86400000, SHOW=30;
const text=x=>typeof x==='string'&&/^[a-z0-9-]{1,60}(:[A-Za-z0-9_-]{1,50}){0,2}$/.test(x)?x:'unknown';

export async function prepareRecord(db){
  await db.prepare(`CREATE TABLE IF NOT EXISTS obsidian_v3_skipped (account_key TEXT NOT NULL, signal_id TEXT NOT NULL,
    at INTEGER NOT NULL, market TEXT NOT NULL, side TEXT NOT NULL, reason TEXT NOT NULL, PRIMARY KEY (account_key, signal_id))`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS obsidian_v3_checked (account_key TEXT PRIMARY KEY, at INTEGER NOT NULL, reason TEXT)`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS obsidian_v3_speed (account_key TEXT NOT NULL, signal_id TEXT NOT NULL, at INTEGER NOT NULL,
    price INTEGER, decided INTEGER, received INTEGER NOT NULL, sent INTEGER NOT NULL, filled INTEGER, PRIMARY KEY (account_key, signal_id))`).run();
}
// How long after the opening each step of an order came, in milliseconds: the first price, the decision, the order leaving, the fill.
export async function saveSpeed(db,signal,times,now){
  await prepareRecord(db);
  for(const x of times)await db.prepare(`INSERT INTO obsidian_v3_speed(account_key,signal_id,at,price,decided,received,sent,filled)
    VALUES(?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING`).bind(x.key,signal.id,signal.createdAt,x.price,x.decided,x.received,x.sent,x.filled).run();
  if(times.length)await db.prepare('DELETE FROM obsidian_v3_speed WHERE at<?').bind(now-KEEP_MS).run();
}
export async function saveChecks(db,checks,now){
  await prepareRecord(db);
  for(const c of checks)await db.prepare(`INSERT INTO obsidian_v3_checked(account_key,at,reason) VALUES(?,?,?)
    ON CONFLICT(account_key) DO UPDATE SET at=excluded.at,reason=excluded.reason`).bind(c.key,now,c.reason?text(c.reason):null).run();
}
export async function saveSkipped(db,signal,skipped,now){
  await prepareRecord(db);
  for(const x of skipped)await db.prepare(`INSERT INTO obsidian_v3_skipped(account_key,signal_id,at,market,side,reason)
    VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING`).bind(x.key,signal.id,signal.createdAt,signal.market,signal.side,text(x.reason)).run();
  await db.prepare('DELETE FROM obsidian_v3_skipped WHERE at<?').bind(now-KEEP_MS).run();
}

// Newest first. No rule name and no broker account number leaves here: an account is its page key.
export async function readRecord(db){
  await prepareRecord(db);
  const all=async(sql,...a)=>(await db.prepare(sql).bind(...a).all()).results||[];
  const has=new Set((await all(`SELECT name FROM sqlite_master WHERE type='table' AND name LIKE ?`,'obsidian_v3_%')).map(r=>r.name));
  const beat=has.has('obsidian_v3_beat')?(await all('SELECT at FROM obsidian_v3_beat WHERE revision=?',REVISION))[0]?.at??null:null;
  const speed=new Map((await all('SELECT account_key,signal_id,price,sent,filled FROM obsidian_v3_speed')).map(r=>[r.account_key+' '+r.signal_id,r]));
  const taken=!has.has('obsidian_v3_demo_journal')||!has.has('obsidian_v3_demo_settled')?[]:
    (await all(`SELECT j.state,j.intent_json,s.why,s.net,s.at AS ended FROM obsidian_v3_demo_journal j
      LEFT JOIN obsidian_v3_demo_settled s ON s.account_id=j.account_id AND s.signal_id=j.signal_id
      WHERE j.revision=? ORDER BY j.rowid DESC LIMIT ${SHOW}`,REVISION)).map(r=>{
        const o=JSON.parse(r.intent_json), v=speed.get(o.key+' '+o.id);
        return {key:o.key,at:o.createdAt,market:o.market,side:o.side,...(['x','y'].includes(o.plan)?{plan:o.plan}:{}),
          state:r.why?(r.why==='not-filled'?'not-filled':'closed'):r.state==='confirmed'?'open':'checking',
          net:Number.isFinite(r.net)?r.net:null,ended:r.ended??null,
          // from the first price to the order leaving, and to the fill
          ...(v?{sentMs:v.sent-(v.price??0),filledMs:v.filled===null?null:v.filled-(v.price??0),fromPrice:v.price!==null}:{})};
      });
  const skipped=(await all(`SELECT account_key,at,market,side,reason FROM obsidian_v3_skipped ORDER BY at DESC LIMIT ${SHOW}`))
    .map(r=>({key:r.account_key,at:r.at,market:r.market,side:r.side,state:'skipped',reason:r.reason}));
  return {lastCheck:beat,checks:(await all('SELECT account_key,at,reason FROM obsidian_v3_checked')).map(r=>({key:r.account_key,at:r.at,reason:r.reason})),
    rows:[...taken,...skipped].sort((a,b)=>b.at-a.at).slice(0,SHOW)};
}

// Is the job silent while an account is on and the markets trade? One message when it stops, one when it is back.
const LATE_MS=20*60000;
export function marketsOpen(t){   // well inside the week: not the daily pause (21:00 to 23:30 UTC), not the weekend
  const d=new Date(t), day=d.getUTCDay(), m=d.getUTCHours()*60+d.getUTCMinutes();
  if(day===6||(day===0&&m<1410)||(day===5&&m>=1230))return false;
  return m<1260||m>=1410;
}
export async function watchJob({db,armed,now,tell}){
  await db.prepare('CREATE TABLE IF NOT EXISTS obsidian_v3_watch (id TEXT PRIMARY KEY, down INTEGER NOT NULL, at INTEGER NOT NULL)').run();
  const down=(await db.prepare("SELECT down FROM obsidian_v3_watch WHERE id='job'").first())?.down===1;
  const mark=v=>db.prepare(`INSERT INTO obsidian_v3_watch(id,down,at) VALUES('job',?,?) ON CONFLICT(id) DO UPDATE SET down=excluded.down,at=excluded.at`).bind(v,now).run();
  if(!armed){if(down)await mark(0);return null;}
  const at=(await db.prepare('SELECT at FROM obsidian_v3_beat WHERE revision=?').bind(REVISION).first())?.at??0;
  const silent=now-at>LATE_MS;
  if(down&&!silent){await mark(0);await tell('back',at);return 'back';}
  if(!down&&silent&&marketsOpen(now)&&marketsOpen(now-LATE_MS-300000)){await mark(1);await tell('stopped',at);return 'stopped';}
  return null;
}

// What V3 did since the last look, for the owner's notices: trades opened and closed, signals skipped, an account that lost its
// cTrader connection (twice in a row, so one slow answer is no alarm) or got it back. The first look only remembers what is there.
// Each thing is told once. Nothing here names a rule or a broker account.
const DAY=86400000;
export async function newEvents({db,now,tell}){
  await prepareRecord(db);
  await db.prepare('CREATE TABLE IF NOT EXISTS obsidian_v3_told (id TEXT PRIMARY KEY, n INTEGER NOT NULL, at INTEGER NOT NULL)').run();
  const all=async(sql,...a)=>(await db.prepare(sql).bind(...a).all()).results||[];
  const told=new Map((await all('SELECT id,n FROM obsidian_v3_told')).map(r=>[r.id,r.n])), first=!told.has('start');
  const put=(id,n=1)=>db.prepare('INSERT INTO obsidian_v3_told(id,n,at) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET n=excluded.n,at=excluded.at').bind(id,n,now).run();
  const rows=(await all(`SELECT j.account_id,j.signal_id,j.state,j.intent_json,s.why,s.net FROM obsidian_v3_demo_journal j
    LEFT JOIN obsidian_v3_demo_settled s ON s.account_id=j.account_id AND s.signal_id=j.signal_id WHERE j.revision=? ORDER BY j.rowid DESC LIMIT 200`,REVISION));
  const marks=[], events=[], say=(id,e,n=1)=>{marks.push([id,n]);if(e&&!first)events.push(e);};
  for(const r of rows.reverse()){
    const o=JSON.parse(r.intent_json), id=`${r.account_id}:${r.signal_id}`;
    if(r.state==='confirmed'&&r.why!=='not-filled'&&!told.has('open:'+id))say('open:'+id,{what:'opened',market:o.market,side:o.side});
    if(r.why&&!told.has('end:'+id))say('end:'+id,r.why==='not-filled'?null:{what:'closed',market:o.market,side:o.side,net:Number.isFinite(r.net)?r.net:null});
  }
  for(const r of await all('SELECT account_key,signal_id,market,side,reason FROM obsidian_v3_skipped WHERE at>? ORDER BY at',now-2*DAY)){
    const id=`skip:${r.account_key}:${r.signal_id}`;
    // an account already known to be disconnected skips every signal: that was told once, as the lost connection
    if(!told.has(id))say(id,/^demo-connection-unavailable/.test(r.reason)?null:{what:'skipped',market:r.market,side:r.side,reason:r.reason});
  }
  for(const c of await all('SELECT account_key,at,reason FROM obsidian_v3_checked')){
    const id='line:'+c.account_key, was=told.get(id)||0, lost=/^demo-connection-unavailable/.test(c.reason||'');
    if(now-c.at>3600000)continue;                                             // not checked any more: the account is off, or the job is silent
    if(lost&&was<2)say(id,!first&&was===1?{what:'lost'}:null,first?2:was+1);
    if(!lost&&was)say(id,was===2?{what:'back'}:null,0);
  }
  if(first)marks.push(['start',1]);
  if(events.length)await tell(eventText(events));
  for(const [id,n] of marks)await put(id,n);
  await db.prepare("DELETE FROM obsidian_v3_told WHERE id LIKE 'skip:%' AND at<?").bind(now-7*DAY).run();
  return events.length||null;
}
const NAME={xau:'gold',nas100:'Nasdaq 100'}, many=(n,x)=>n===1?`1 ${x}`:`${n} ${x}s`;
export function eventText(events){
  const groups=new Map();
  for(const e of events){const k=[e.what,e.market,e.side,e.reason].join('|');const g=groups.get(k)||{...e,n:0,nets:[]};g.n++;if(e.what==='closed')g.nets.push(e.net);groups.set(k,g);}
  const lines=[...groups.values()].map(g=>{
    const m=`${NAME[g.market]||'a market'} ${g.side==='sell'?'sell':'buy'}`, on=`on ${many(g.n,'demo account')}`;
    if(g.what==='opened')return `Opened: ${m} ${on}.`;
    if(g.what==='closed')return `Closed: ${m} ${on}${g.nets.every(x=>x!==null)?`, ${g.nets.map(x=>(x>0?'+':x<0?'−':'')+Math.abs(x).toFixed(2)).join(' and ')} after costs`:', the result is not known yet'}.`;
    if(g.what==='skipped')return `Skipped: ${m} ${on}. The Live page says why.`;
    return g.what==='lost'?`cTrader connection lost ${on}. Automation opens nothing there until you reconnect.`:`cTrader connection is back ${on}.`;
  });
  const lead=['lost','opened','closed','back','skipped'].find(w=>events.some(e=>e.what===w));
  return {title:{lost:'Demo routing lost an account',opened:'Demo strategy opened a trade',closed:'Demo strategy closed a trade',back:'Obsidian V3 is connected again',skipped:'Obsidian V3 skipped a signal'}[lead],
    body:lines.join('\n'),link:'/live'};
}
