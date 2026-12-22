// /api/obsidian-v3-feed: the private line between the Obsidian V3 market job and the site's demo order desk
// (council/obsidian-v3-order-desk.mjs). One WebSocket an opening. The job proves itself with a key derived from the cTrader app
// secret both sides already hold (as api/ctrader-link.js ?trade-members); a browser is refused. Answers carry states only,
// never an account, a price or a size: the job's log is public.
import crypto from 'node:crypto';
import link from '../../api/ctrader-link.js';
import switches from '../../api/_obsidian-v3-switches.js';
import { makeCtraderDemoTransport, makeCtraderDemoKeeper, brokerContract } from '../../council/obsidian-v3-ctrader-transport.mjs';
import { savePaper } from '../../council/obsidian-v3-paper.mjs';
import { makeOrderDesk, prepareStore, beat, jobAlive, DEFAULT_RISK_BPS } from '../../council/obsidian-v3-order-desk.mjs';

export const feedKey = (env) => crypto.createHash('sha256').update(`${env.CTRADER_CLIENT_SECRET}|obsidian-v3-feed`).digest('hex');
const same = (a, b) => { const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || '')); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const LIFE_MS = 60000;

export function orderDesk({ db, env, WS = globalThis.WebSocket, clock = Date.now, backend }) {
  const readGrant = (a) => link.readOwnerV3DemoGrant({ env, backend, key: a.key, accountId: a.accountId, kind: a.kind, now: clock() });
  return makeOrderDesk({ db, clock,
    readState: async () => { await switches.ensure(db); return switches.state(db); },
    readControl: (a) => switches.readArm(db, a),
    openDemo: makeCtraderDemoTransport({ WS, env, clock, readGrant,
      readContract: async ({ accountId, symbolId, name, terms }) => brokerContract(await terms(), { accountId, symbolId, name, at: clock() }) }),
    openKeeper: makeCtraderDemoKeeper({ WS, env, clock, readGrant }) });
}

// One connection's conversation: open -> ready, signal -> result, keep -> kept. `send` writes one message.
export function conversation({ desk, db, send, clock = Date.now }) {
  let session = null, busy = false, closed = false;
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
        session = s;
        send({ t: 'ready', accounts: s.accounts, ready: s.ready, reasons: s.reasons });
      } else if (m.t === 'signal' && session) {
        const s = session, results = await s.signal(m);
        s.close(); session = null;
        send({ t: 'result', results: results.map((r) => ({ state: r.state, reason: r.reason || null })) });
      } else if (m.t === 'keep') {
        if (session) { session.close(); session = null; }
        send({ t: 'kept', ...(await desk.keep()) });
      } else if (m.t === 'paper') {
        await savePaper(db, m, clock());
        send({ t: 'saved' });
      } else send({ t: 'error' });
    } catch (e) { console.error('v3 feed step failed'); if (!closed) send({ t: 'error' }); }
    finally { busy = false; }
  } };
}

export async function v3Feed(request, env) {
  if (request.headers.get('origin') || !env.CTRADER_CLIENT_SECRET || !same(request.headers.get('x-box-key'), feedKey(env)))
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

// What the owner's V3 switch on the Live page asks before it turns an account on (api/ctrader-link.js obsidian-auto-set).
export function v3Readiness(env) {
  const db = env.STORE_DB;
  return { v3JobAlive: () => (db ? jobAlive(db, Date.now()) : false),
    verifyV3OrderReadiness: async ({ account, key, kind }) => {
      if (!db || kind !== 'demo' || !(await jobAlive(db, Date.now()))) return null;
      const grant = await link.readOwnerV3DemoGrant({ env: process.env, key, accountId: String(account.id), kind });
      if (!grant) return null;
      const p = await link.readOwnerDemoProbe(globalThis.WebSocket, process.env, grant);
      const ok = p && p.verified === true &&
        ['gold', 'nasdaq'].every((k) => p.markets[k] === true && p.contractMetadata[k] === 'compatible-metadata');
      return ok ? { ready: true, key, kind, riskBps: DEFAULT_RISK_BPS } : null;
    } };
}
