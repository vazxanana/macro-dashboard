// Private draft component; no live account support, order transport or deployment binding.
// Both runners must use the same persistent database before a handoff can be tested.
const tagged=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{20,128}$/.test(x);
const pos=x=>Number.isSafeInteger(x)&&x>0;
const epochOk=x=>Number.isSafeInteger(x)&&x>=0&&x<Number.MAX_SAFE_INTEGER;
const isDemo=a=>a?.owned===true&&a.kind==='demo'&&tagged(a.key)&&
  typeof a.accountId==='string'&&/^[1-9][0-9]{0,15}$/.test(a.accountId)&&pos(Number(a.accountId));
const modes=['original','v3'];
const applied=r=>r?.meta?.changes===1;

export async function makeDemoCutoverFence({db,clock=Date.now,readFlat,readV3Ready}={}){
  if(typeof db?.prepare!=='function'||![clock,readFlat,readV3Ready].every(f=>typeof f==='function'))
    throw Error('missing private demo fence dependencies');
  await db.prepare(`CREATE TABLE IF NOT EXISTS obsidian_demo_cutover (
    account TEXT PRIMARY KEY, owner_key TEXT NOT NULL, state TEXT NOT NULL CHECK(state IN ('original','drain','v3')),
    epoch INTEGER NOT NULL, changed_at INTEGER NOT NULL, claim TEXT, claimed_at INTEGER
  )`).run();
  const freshFlat=async(a,after,attempt)=>{
    const x=await readFlat(a,attempt), at=clock();
    return pos(at)&&x?.kind==='demo'&&x.accountId===a.accountId&&x.key===a.key&&
      x.flat===true&&x.pending===0&&x.uncertain===0&&x.attempt===attempt&&
      pos(x.at)&&x.at>=after&&x.at<=at&&at-x.at<=3000;
  };
  return {
    async initialize(a){
      const at=clock();
      if(!isDemo(a)||!pos(at))return false;
      return applied(await db.prepare(`INSERT INTO obsidian_demo_cutover(account,owner_key,state,epoch,changed_at)
        VALUES(?,?,'original',0,?) ON CONFLICT DO NOTHING`).bind(a.accountId,a.key,at).run());
    },
    async claim(a,mode,epoch,attempt){
      const at=clock();
      if(!isDemo(a)||!modes.includes(mode)||!epochOk(epoch)||!tagged(attempt)||!pos(at))return false;
      return applied(await db.prepare(`UPDATE obsidian_demo_cutover SET claim=?,claimed_at=?
        WHERE account=? AND owner_key=? AND state=? AND epoch=? AND claim IS NULL AND changed_at<=?`)
        .bind(attempt,at,a.accountId,a.key,mode,epoch,at).run());
    },
    async mayDispatch(a,mode,epoch,attempt){
      if(!isDemo(a)||!modes.includes(mode)||!epochOk(epoch)||!tagged(attempt))return false;
      const row=await db.prepare(`SELECT claimed_at FROM obsidian_demo_cutover
        WHERE account=? AND owner_key=? AND state=? AND epoch=? AND claim=?`)
        .bind(a.accountId,a.key,mode,epoch,attempt).first();
      return pos(row?.claimed_at)&&row.claimed_at<=clock();
    },
    async beginDrain(a,mode,epoch){
      const at=clock();
      if(!isDemo(a)||!modes.includes(mode)||!epochOk(epoch)||!pos(at))return false;
      return applied(await db.prepare(`UPDATE obsidian_demo_cutover SET state='drain',epoch=epoch+1,changed_at=?
        WHERE account=? AND owner_key=? AND state=? AND epoch=? AND changed_at<=?`)
        .bind(at,a.accountId,a.key,mode,epoch,at).run());
    },
    async resolveClaim(a,attempt){
      if(!isDemo(a)||!tagged(attempt))return false;
      const row=await db.prepare(`SELECT claimed_at FROM obsidian_demo_cutover
        WHERE account=? AND owner_key=? AND claim=?`).bind(a.accountId,a.key,attempt).first();
      if(!pos(row?.claimed_at)||!await freshFlat(a,row.claimed_at,attempt))return false;
      return applied(await db.prepare(`UPDATE obsidian_demo_cutover SET claim=NULL,claimed_at=NULL
        WHERE account=? AND owner_key=? AND claim=? AND claimed_at=?`)
        .bind(a.accountId,a.key,attempt,row.claimed_at).run());
    },
    async finishDrain(a,mode,epoch){
      if(!isDemo(a)||!modes.includes(mode)||!epochOk(epoch))return false;
      const row=await db.prepare(`SELECT changed_at FROM obsidian_demo_cutover
        WHERE account=? AND owner_key=? AND state='drain' AND epoch=? AND claim IS NULL`)
        .bind(a.accountId,a.key,epoch).first();
      if(!pos(row?.changed_at))return false;
      if(mode==='v3'&&await readV3Ready(a)!==true)return false;
      if(!await freshFlat(a,row.changed_at,null))return false;
      const at=clock();
      if(!pos(at)||at<row.changed_at)return false;
      return applied(await db.prepare(`UPDATE obsidian_demo_cutover SET state=?,epoch=epoch+1,changed_at=?
        WHERE account=? AND owner_key=? AND state='drain' AND epoch=? AND changed_at=? AND claim IS NULL`)
        .bind(mode,at,a.accountId,a.key,epoch,row.changed_at).run());
    }
  };
}
