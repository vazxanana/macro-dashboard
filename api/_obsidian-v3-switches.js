// Obsidian V3 only. Applies neither to the existing real-money runner nor to manual tests.
const REVISION = '043c34464cc5';
const keyOk = k => typeof k === 'string' && /^[A-Za-z0-9_-]{43}$/.test(k);
const kindOk = k => k === 'demo' || k === 'live';
const accountOk = n => typeof n === 'string' && /^[1-9][0-9]{0,19}$/.test(n);
const positive = n => Number.isSafeInteger(n) && n > 0;
const defaultState = () => ({ stopped:true, enabled:[] });
const parse = text => {
  const d = JSON.parse(text);
  if (typeof d.stopped !== 'boolean' || !Array.isArray(d.enabled) || (d.stopped && d.enabled.length) ||
      d.enabled.length > 80 || new Set(d.enabled.map(x => x?.key)).size !== d.enabled.length ||
      d.enabled.some(x => !keyOk(x?.key) || !kindOk(x.kind) || !accountOk(x.accountId) || !positive(x.armedAt) ||
        !positive(x.riskBps) || x.riskBps > 50)) throw Error('Invalid V3 switch state');
  return d;
};
async function ensure(db) {
  if (!db) throw Error('V3 switch database unavailable');
  await db.prepare('CREATE TABLE IF NOT EXISTS obsidian_v3_switches (revision TEXT PRIMARY KEY, epoch INTEGER NOT NULL, state TEXT NOT NULL)').run();
  await db.prepare('INSERT OR IGNORE INTO obsidian_v3_switches (revision,epoch,state) VALUES (?,0,?)')
    .bind(REVISION,JSON.stringify(defaultState())).run();
}
async function state(db) {
  const row = await db.prepare('SELECT epoch,state FROM obsidian_v3_switches WHERE revision=?').bind(REVISION).first();
  if (!row || !Number.isSafeInteger(row.epoch) || row.epoch < 0) throw Error('No V3 switch state');
  return {...parse(row.state),epoch:row.epoch};
}
async function stopAll(db) {
  await ensure(db);
  const out = await db.prepare('UPDATE obsidian_v3_switches SET epoch=epoch+1,state=? WHERE revision=?')
    .bind(JSON.stringify(defaultState()),REVISION).run();
  if (out?.meta?.changes !== 1) throw Error('Stop All was not saved');
  return state(db);
}
async function setAccount(db, {key,kind,accountId,enabled,epoch,riskBps,now}) {
  if (!keyOk(key) || !kindOk(kind) || typeof enabled !== 'boolean' || !Number.isSafeInteger(epoch) || epoch < 0 ||
      (enabled && (!accountOk(accountId) || !positive(now) || !positive(riskBps) || riskBps > 50))) throw Error('Invalid V3 switch update');
  await ensure(db);
  const cur = await state(db);
  if (cur.epoch !== epoch) return null;
  const accounts = cur.enabled.filter(x => x.key !== key);
  // An enable request cannot change the generation of an already enabled account.
  if (enabled) accounts.push(cur.enabled.find(x=>x.key===key&&x.kind===kind&&x.accountId===accountId) || {key,kind,accountId,armedAt:now,riskBps});
  if (accounts.length > 80) throw Error('Too many V3 accounts enabled');
  const out = await db.prepare('UPDATE obsidian_v3_switches SET epoch=epoch+1,state=? WHERE revision=? AND epoch=?')
    .bind(JSON.stringify({stopped:enabled?false:cur.stopped,enabled:accounts}),REVISION,epoch).run();
  return out?.meta?.changes === 1 ? state(db) : null;
}
// A new risk for an account that is on (22 Dec 2026). It stays on from the same moment; the new control number makes an order that was
// being prepared with the old risk stand down. null = the switches moved meanwhile: ask again.
async function setRisk(db, {key,riskBps}) {
  if (!keyOk(key) || !positive(riskBps) || riskBps > 50) throw Error('Invalid V3 risk');
  await ensure(db);
  const cur = await state(db);
  if (!cur.enabled.some(x=>x.key===key&&x.riskBps!==riskBps)) return cur;
  const out = await db.prepare('UPDATE obsidian_v3_switches SET epoch=epoch+1,state=? WHERE revision=? AND epoch=?')
    .bind(JSON.stringify({stopped:cur.stopped,enabled:cur.enabled.map(x=>x.key===key?{...x,riskBps}:x)}),REVISION,cur.epoch).run();
  return out?.meta?.changes === 1 ? state(db) : null;
}
async function readArm(db, {key,kind,accountId}) {
  // A broken/missing database, revoked account, or mismatched environment can never arm.
  try {
    if (!keyOk(key)||!kindOk(kind)||!accountOk(accountId)) return {armed:false,halted:true};
    const d = await state(db);
    const found = d.enabled.find(a=>a.key===key&&a.kind===kind&&a.accountId===accountId);
    if (d.stopped||!found) return {armed:false,halted:true};
    return {armed:true,halted:false,accountId,armedAt:found.armedAt,riskBps:found.riskBps,controlEpoch:d.epoch};
  } catch { return {armed:false,halted:true}; }
}
module.exports = { REVISION, keyOk, kindOk, ensure, state, stopAll, setAccount, setRisk, readArm };
