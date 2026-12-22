// What Obsidian V3 did on the owner's demo accounts, for the owner's Live page: the trades it took, the signals it skipped and
// why, and when each account was last checked. Records only: nothing here sends, changes or holds back an order.
import {REVISION} from './obsidian-v3-demo-guard.mjs';
const KEEP_MS=90*86400000, SHOW=30;
const text=x=>typeof x==='string'&&/^[a-z0-9-]{1,60}(:[A-Za-z0-9_-]{1,50}){0,2}$/.test(x)?x:'unknown';

export async function prepareRecord(db){
  await db.prepare(`CREATE TABLE IF NOT EXISTS obsidian_v3_skipped (account_key TEXT NOT NULL, signal_id TEXT NOT NULL,
    at INTEGER NOT NULL, market TEXT NOT NULL, side TEXT NOT NULL, reason TEXT NOT NULL, PRIMARY KEY (account_key, signal_id))`).run();
  await db.prepare(`CREATE TABLE IF NOT EXISTS obsidian_v3_checked (account_key TEXT PRIMARY KEY, at INTEGER NOT NULL, reason TEXT)`).run();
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
  const taken=!has.has('obsidian_v3_demo_journal')||!has.has('obsidian_v3_demo_settled')?[]:
    (await all(`SELECT j.state,j.intent_json,s.why,s.net,s.at AS ended FROM obsidian_v3_demo_journal j
      LEFT JOIN obsidian_v3_demo_settled s ON s.account_id=j.account_id AND s.signal_id=j.signal_id
      WHERE j.revision=? ORDER BY j.rowid DESC LIMIT ${SHOW}`,REVISION)).map(r=>{
        const o=JSON.parse(r.intent_json);
        return {key:o.key,at:o.createdAt,market:o.market,side:o.side,
          state:r.why?(r.why==='not-filled'?'not-filled':'closed'):r.state==='confirmed'?'open':'checking',
          net:Number.isFinite(r.net)?r.net:null,ended:r.ended??null};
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
