// Astraea's optional distributed ceiling for configured reservation estimates.
// This is NOT a provider balance; failed attempts are conservatively retained.
const CREATE = `CREATE TABLE IF NOT EXISTS astraea_credit_fence (
  id INTEGER PRIMARY KEY CHECK(id=1), day TEXT NOT NULL, month TEXT NOT NULL,
  day_micro INTEGER NOT NULL, month_micro INTEGER NOT NULL,
  lifetime_micro INTEGER NOT NULL, day_calls INTEGER NOT NULL
)`;
const seed = "INSERT OR IGNORE INTO astraea_credit_fence VALUES(1,'','',0,0,0,0)";
const reserveSql = `UPDATE astraea_credit_fence SET
  day=?1, month=?2,
  day_micro=(CASE WHEN day=?1 THEN day_micro ELSE 0 END)+?3,
  month_micro=(CASE WHEN month=?2 THEN month_micro ELSE 0 END)+?3,
  lifetime_micro=lifetime_micro+?3,
  day_calls=(CASE WHEN day=?1 THEN day_calls ELSE 0 END)+1
WHERE id=1 AND day<=?1 AND month<=?2
  AND (CASE WHEN day=?1 THEN day_micro ELSE 0 END)+?3<=?4
  AND (CASE WHEN month=?2 THEN month_micro ELSE 0 END)+?3<=?5
  AND lifetime_micro+?3<=?6
  AND (CASE WHEN day=?1 THEN day_calls ELSE 0 END)< ?7`;
const readSql = 'SELECT day, month, day_micro, month_micro, lifetime_micro, day_calls FROM astraea_credit_fence WHERE id=1';
const dbReady = new WeakMap();
const micros = usd => typeof usd === 'number' && usd >= 0 && usd <= Number.MAX_SAFE_INTEGER / 1e6 ? Math.round(usd * 1e6) : null;
const date = now => new Date(now()).toISOString().slice(0, 10);
const ensure = db => {
  let ready = dbReady.get(db);
  if (!ready) {
    ready = db.batch([db.prepare(CREATE), db.prepare(seed)]).catch(error => {
      dbReady.delete(db);
      throw error;
    });
    dbReady.set(db, ready);
  }
  return ready;
};
export function testerCreditFence(db, now = Date.now) {
  function limits(env) {
    const positive = k => {
      const raw = env['TESTER_AI_FENCE_' + k];
      return typeof raw === 'string' && /^\d{1,8}(?:\.\d{1,6})?$/.test(raw) ? Number(raw) : NaN;
    };
    const daily = micros(positive('DAILY_USD')), monthly = micros(positive('MONTHLY_USD'));
    const lifetime = micros(positive('LIFETIME_USD')), calls = positive('CALLS_DAY');
    return [daily, monthly, lifetime].every(x => x > 0) && Number.isSafeInteger(calls) && calls > 0
      ? [daily, monthly, lifetime, calls] : null;
  }
  async function reserve(env, estimatedUsd) {
    const caps = limits(env), amount = micros(estimatedUsd);
    if (!db || !caps || amount == null) return {state:'unavailable'};
    try {
      await ensure(db);
      const day = date(now);
      const result = await db.prepare(reserveSql).bind(day, day.slice(0,7), amount, ...caps).run();
      return {state:result?.meta?.changes === 1 ? 'reserved' : result?.meta?.changes === 0 ? 'limit' : 'unavailable'};
    } catch { return {state:'unavailable'}; }
  }
  async function status(env) {
    const caps = limits(env);
    if (!db || !caps) return {state:'unavailable'};
    try {
      await ensure(db);
      const day = date(now), month = day.slice(0,7);
      const v = await db.prepare(readSql).first();
      if (!v || v.day > day || v.month > month) return {state:'unavailable'};
      const [daily, monthly, lifetime, calls] = caps;
      const left = (limit, used) => Math.max(0, limit - used);
      const count = left(calls, v.day === day ? v.day_calls : 0);
      const dailyLeft=left(daily, v.day === day ? v.day_micro : 0), monthlyLeft=left(monthly, v.month === month ? v.month_micro : 0);
      const lifetimeLeft=left(lifetime,v.lifetime_micro), callRatio=count/calls;
      return {state:count ? 'ready' : 'limit', callsRemaining:count,
        dailyReservedUsdLeft:dailyLeft/1e6, monthlyReservedUsdLeft:monthlyLeft/1e6, lifetimeReservedUsdLeft:lifetimeLeft/1e6,
        callPercent:Math.floor(100*callRatio), combinedPercent:Math.floor(100*Math.min(callRatio,dailyLeft/daily,monthlyLeft/monthly,lifetimeLeft/lifetime))};
    } catch { return {state:'unavailable'}; }
  }
  return {reserve,status};
}
