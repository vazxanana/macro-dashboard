// /api/obsidian-v3-feed: the private line between the Obsidian V3 market job and the site's demo order desk
// (council/obsidian-v3-order-desk.mjs). One WebSocket an opening. The job proves itself with the token GitHub
// signs for that workflow on main (github-identity.mjs), never with a stored secret; a browser is refused. Answers carry states only,
// never an account, a price or a size: the job's log is public.
import { isMarketJob } from './github-identity.mjs';
import link from '../../api/ctrader-link.js';
import switches from '../../api/_xy-demo.js';
import { otherOn } from '../../api/_obsidian-original-switches.js';
import { makeCtraderDemoTransport, makeCtraderDemoKeeper, brokerContract } from '../../council/obsidian-v3-ctrader-transport.mjs';
import { savePaper } from '../../council/obsidian-v3-paper.mjs';
import { readRecord, watchJob, newEvents } from '../../council/obsidian-v3-record.mjs';
import guard from '../../api/_bot-guard.js';
import notify from '../../api/notify.js';
import { makeOrderDesk, prepareStore, beat, jobAlive, DEFAULT_RISK_BPS } from '../../council/obsidian-v3-order-desk.mjs';

const LIFE_MS = 60000;

export function orderDesk({ db, env, WS = globalThis.WebSocket, clock = Date.now, backend }) {
  const readGrant = (a) => link.readOwnerV3DemoGrant({ env, backend, key: a.key, accountId: a.accountId, kind: a.kind, now: clock() });
  return makeOrderDesk({ db, clock,
    readState: async () => { await switches.ensure(db); return switches.state(db); },
    readControl: (a,plan) => switches.readArm(db, a,plan),
    readHeld: (a) => guard.isHeld(db, a.key, clock()),
    openDemo: makeCtraderDemoTransport({ WS, env, clock, readGrant, readShared: (a) => otherOn(db, a.key),
      readContract: async ({ accountId, symbolId, name, terms }) => brokerContract(await terms(), { accountId, symbolId, name, at: clock() }) }),
    openKeeper: makeCtraderDemoKeeper({ WS, env, clock, readGrant }) });
}

// One connection's conversation: open -> ready, signal -> result, keep -> kept. `send` writes one message.
export function conversation({ desk, db, send, clock = Date.now }) {
  let session = null, noted = null, busy = false, closed = false;
  const end = () => { closed = true; if (session) session.close(); session = null; };
  return { end, async message(text) {
    let m; try { m = JSON.parse(text); } catch (e) { return send({ t: 'error' }); }
    if (busy || closed) return send({ t: 'error' });
    busy = true;
    try {
      if (m.t === 'open' && !session) {
        await prepareStore(db);
        await beat(db, 'running', clock());
        const s = await desk.open({ boundary: m.boundary });
        if (closed) return s.close();   // the job went away while the broker was answering
        session = noted = s;
        send({ t: 'ready', accounts: s.accounts, ready: s.ready, reasons: s.reasons });
      } else if (m.t === 'signal' && session) {
        const s = session, results = await s.signal(m);
        s.close(); session = null;
        send({ t: 'result', results: results.map((r) => ({ state: r.state, reason: r.reason || null, ...(r.ms ? { ms: r.ms } : {}) })) });
      } else if (m.t === 'keep') {
        if (session) { session.close(); session = null; }
        const kept = await desk.keep();
        if (noted) await noted.note(); noted = null;
        send({ t: 'kept', ...kept });
      } else if (m.t === 'paper') {
        await savePaper(db, m, clock());
        send({ t: 'saved' });
      } else send({ t: 'error' });
    } catch (e) { console.error('v3 feed step failed'); if (!closed) send({ t: 'error' }); }
    finally { busy = false; }
  } };
}

export async function v3Feed(request, env, allowed = isMarketJob) {
  if (request.headers.get('origin') || !(await allowed(request.headers.get('authorization'))))
    return Response.json({ error: 'not allowed' }, { status: 403, headers: { 'cache-control': 'no-store' } });
  if (!env.STORE_DB) return Response.json({ error: 'not set up' }, { status: 503 });
  if ((request.headers.get('upgrade') || '').toLowerCase() !== 'websocket') return Response.json({ ok: true }, { headers: { 'cache-control': 'no-store' } });
  const [client, server] = Object.values(new WebSocketPair()); server.accept();
  const talk = conversation({ db: env.STORE_DB, desk: orderDesk({ db: env.STORE_DB, env: process.env }),
    send: (m) => { try { server.send(JSON.stringify(m)); } catch (e) {} } });
  const timer = setTimeout(() => { talk.end(); try { server.close(1000, 'done'); } catch (e) {} }, LIFE_MS);
  const gone = () => { clearTimeout(timer); talk.end(); };
  server.addEventListener('message', (e) => { if (typeof e.data === 'string' && e.data.length < 600000) talk.message(e.data); });
  server.addEventListener('close', gone); server.addEventListener('error', gone);
  return new Response(null, { status: 101, webSocket: client });
}

// The ten-minute timer looks after open V3 trades even when the market job is down (time limit, a missing stop, lost answers).
export async function v3Keep(env) {
  if (!env.STORE_DB || !process.env.CTRADER_CLIENT_SECRET) return null;
  await prepareStore(env.STORE_DB);
  return orderDesk({ db: env.STORE_DB, env: process.env }).keep();
}

// The same timer tells the owner, and only the owner, when the market job goes silent while an account is on (and when it is back).
export async function v3Watch(env, { now = Date.now(), tell } = {}) {
  const db = env.STORE_DB; if (!db) return null;
  await prepareStore(db); await switches.ensure(db);
  const s = await switches.state(db);
  return watchJob({ db, now, armed: !s.stopped && s.enabled.some((a) => a.kind === 'demo'),
    tell: tell || ((what, at) => notify.tellOwner(process.env, what === 'back'
      ? { title: 'Demo feed is working again', body: 'The demo feed is checking the markets again on your demo accounts.', link: '/live#live-setup' }
      : { title: 'Demo feed has stopped checking', body: `The demo feed last checked the markets ${at ? new Date(at).toISOString().slice(0, 16).replace('T', ' at ') + ' UTC' : 'some time ago'}. It opens no new trades until it is back. Trades already open keep their stop and target, and the site still looks after them.`, link: '/live#live-setup' })) });
}

// ... and what V3 did since the last look: trades opened and closed, signals skipped, an account that lost its connection.
export async function v3News(env, { now = Date.now(), tell } = {}) {
  const db = env.STORE_DB; if (!db) return null;
  await prepareStore(db);
  return newEvents({ db, now, tell: tell || ((n) => notify.tellOwner(process.env, n)) });
}

// What the owner's V3 switch on the Live page asks before it turns an account on (api/ctrader-link.js obsidian-auto-set).
export function v3Readiness(env) {
  const db = env.STORE_DB;
  return { v3Record: () => (db ? readRecord(db) : null),
    v3JobAlive: () => (db ? jobAlive(db, Date.now()) : false),
    verifyV3OrderReadiness: async ({ account, key, kind, riskBps = DEFAULT_RISK_BPS }) => {
      if (!db || kind !== 'demo' || !(await jobAlive(db, Date.now()))) return null;
      const grant = await link.readOwnerV3DemoGrant({ env: process.env, key, accountId: String(account.id), kind });
      if (!grant) return null;
      const p = await link.readOwnerDemoProbe(globalThis.WebSocket, process.env, grant, riskBps);
      const ok = p && p.verified === true &&
        ['gold', 'nasdaq'].every((k) => p.markets[k] === true && p.contractMetadata[k] === 'compatible-metadata');
      return ok ? { ready: true, key, kind, riskBps, tooSmall: p.tooSmall ?? null } : null;
    } };
}
