// Offline execution contract. Deliberately not registered with any API, schedule or broker.
// Only a future server-owned, independently validated signal source may feed this contract.
export const REVISION = '043c34464cc5';
export const DEMO_HOST = 'wss://demo.ctraderapi.com:5036';
const MARKETS = new Set(['xau', 'nas100']);
const key = (v) => typeof v === 'string' && /^[A-Za-z0-9._:-]{1,120}$/.test(v);
const accountId = (v) => typeof v === 'string' && /^[1-9][0-9]{0,19}$/.test(v);
const positive = (v) => Number.isSafeInteger(v) && v > 0;
const elapsed = (now, then, max) => positive(now) && positive(then) && now >= then && now - then <= max;
const LIMITS = Object.freeze({ signalMs: 30_000, quoteMs: 3_000, maxRiskBps: 50 });

// Volume is in native broker volume units. Cash uses integer USD millionths.
// tickValueMicrosPerStep must come from verified symbol economics, never a request body.
export function planDemoMarketOrder(signal, snapshot, settings, now) {
  const block = reason => ({ state: 'blocked', reason });
  if (settings?.armed !== true || settings.halted !== false) return block('disarmed');
  if (signal?.revision !== REVISION || signal.origin !== 'verified-incremental' || !key(signal.id))
    return block('invalid-source');
  if (signal.kind !== 'market') return block('pending-intent-not-supported');
  if (!elapsed(now, signal.createdAt, LIMITS.signalMs) || !positive(settings.armedAt) ||
      signal.createdAt <= settings.armedAt) return block('stale-signal');
  if (!accountId(settings.accountId) || snapshot?.accountId !== settings.accountId ||
      snapshot?.host !== DEMO_HOST || snapshot?.environment !== 'demo' || snapshot?.tradeAuthorized !== true ||
      snapshot?.grantDemoOnly !== true) return block('demo-account-not-verified');
  if (!elapsed(now, snapshot.reconciledAt, LIMITS.quoteMs) ||
      !Array.isArray(snapshot.positions) || !Array.isArray(snapshot.orders)) return block('reconciliation-stale');
  if (snapshot.positions.length || snapshot.orders.length) return block('account-not-flat');
  if (!MARKETS.has(signal.market) || signal.market !== snapshot.market ||
      !positive(snapshot.symbolId) || !['buy', 'sell'].includes(signal.side)) return block('invalid-instrument');
  const { entry, stop, target } = signal;
  if (![entry, stop, target].every(positive)) return block('invalid-protection');
  const long = signal.side === 'buy';
  const lossTicks = long ? entry - stop : stop - entry;
  const profitTicks = long ? target - entry : entry - target;
  if (!positive(lossTicks) || !positive(profitTicks) ||
      !positive(snapshot.minProtectionTicks) || lossTicks < snapshot.minProtectionTicks ||
      profitTicks < snapshot.minProtectionTicks) return block('invalid-protection');
  const { bid, ask, at } = snapshot.quote || {};
  if (![bid, ask].every(positive) || ask < bid || !elapsed(now, at, LIMITS.quoteMs) ||
      (ask - bid) * 4 > lossTicks || Math.abs((long ? ask : bid) - entry) * 4 > lossTicks)
    return block('quote-outside-entry-band');
  const { currency, balanceMicros, equityMicros, stepVolume, minVolume, maxVolume, tickValueMicrosPerStep } = snapshot;
  const { riskBps } = settings;
  if (currency !== 'USD' || ![balanceMicros, equityMicros, stepVolume, minVolume, maxVolume, tickValueMicrosPerStep, riskBps].every(positive) ||
      minVolume > maxVolume || riskBps > LIMITS.maxRiskBps) return block('invalid-sizing');
  const budgetMicros = BigInt(Math.min(balanceMicros, equityMicros)) * BigInt(riskBps) / 10_000n;
  const lossPerStep = BigInt(lossTicks) * BigInt(tickValueMicrosPerStep);
  const steps = budgetMicros / lossPerStep;
  const capSteps = BigInt(maxVolume) / BigInt(stepVolume);
  const volume = Number((steps < capSteps ? steps : capSteps) * BigInt(stepVolume));
  if (volume < minVolume) return block('below-minimum-volume');
  return { state: 'planned', order: { accountId: settings.accountId, id: signal.id, revision: REVISION,
    symbolId: snapshot.symbolId, side: signal.side, volume, lossTicks, profitTicks, latestQuoteAt: at, reconciledAt: snapshot.reconciledAt } };
}

export async function makeDemoJournal(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS obsidian_v3_demo_journal (
    account_id TEXT NOT NULL, revision TEXT NOT NULL, signal_id TEXT NOT NULL,
    state TEXT NOT NULL CHECK(state IN ('sending','confirmed')), position_id TEXT, confirmed_at INTEGER,
    PRIMARY KEY (account_id, revision, signal_id))`).run();
  await db.prepare(`CREATE UNIQUE INDEX IF NOT EXISTS obsidian_v3_demo_one_unresolved
    ON obsidian_v3_demo_journal (account_id) WHERE state = 'sending'`).run();
  return {
    async claim(o) {
      const r = await db.prepare(`INSERT INTO obsidian_v3_demo_journal
        (account_id, revision, signal_id, state) SELECT ?, ?, ?, 'sending'
        WHERE NOT EXISTS (SELECT 1 FROM obsidian_v3_demo_journal WHERE account_id = ? AND confirmed_at >= ?)
        ON CONFLICT DO NOTHING`)
        .bind(o.accountId, o.revision, o.id, o.accountId, o.reconciledAt).run();
      return r?.meta?.changes === 1;
    },
    async confirm(o, positionId, now) {
      if (!positive(now) || now < o.reconciledAt) return false;
      const r = await db.prepare(`UPDATE obsidian_v3_demo_journal SET state = 'confirmed', position_id = ?, confirmed_at = ?
        WHERE account_id = ? AND revision = ? AND signal_id = ? AND state = 'sending'`)
        .bind(positionId, now, o.accountId, o.revision, o.id).run();
      return r?.meta?.changes === 1;
    },
  };
}

// A claim is never cleared on an uncertain response, restart, or lost connection.
// A real adapter would need broker-side validation and timeout, and manual reconciliation of a stuck claim.
export async function runDemoTick({ signal, broker, journal, readSettings, clock }) {
  const settings = await readSettings();
  if (settings?.armed !== true || settings.halted !== false) return { state: 'blocked', reason: 'disarmed' };
  if (!accountId(settings.accountId) || !MARKETS.has(signal?.market) || signal.revision !== REVISION ||
      signal.origin !== 'verified-incremental' || signal.kind !== 'market') return { state: 'blocked', reason: 'invalid-source' };
  let snapshot;
  try { snapshot = await broker.snapshot(settings.accountId, signal.market); }
  catch { return { state: 'blocked', reason: 'broker-unavailable' }; }
  const plan = planDemoMarketOrder(signal, snapshot, settings, clock());
  if (plan.state !== 'planned') return plan;
  const { order } = plan;
  try { if (!await journal.claim(order)) return { state: 'blocked', reason: 'duplicate-or-unresolved' }; }
  catch { return { state: 'blocked', reason: 'journal-unavailable' }; }
  try {
    const current = await readSettings(), sendAt = clock();
    if (current?.armed !== true || current.halted !== false || current.armedAt !== settings.armedAt ||
        current.accountId !== settings.accountId || current.riskBps !== settings.riskBps ||
        !elapsed(sendAt, signal.createdAt, LIMITS.signalMs) ||
        !elapsed(sendAt, snapshot.reconciledAt, LIMITS.quoteMs) ||
        !elapsed(sendAt, order.latestQuoteAt, LIMITS.quoteMs))
      return { state: 'blocked', reason: 'changed-after-claim-review-required' };
    const ack = await broker.submitProtectedMarket(order);
    if (ack?.host !== DEMO_HOST || ack.accountId !== order.accountId || ack.symbolId !== order.symbolId ||
        !accountId(ack.positionId) || ack.reconciled !== true ||
        ack.protectedStop !== true || ack.protectedTarget !== true)
      return { state: 'unconfirmed' };
    return await journal.confirm(order, ack.positionId, clock()) ? { state: 'confirmed', positionId: ack.positionId } : { state: 'unconfirmed' };
  } catch { return { state: 'unconfirmed' }; }
}
