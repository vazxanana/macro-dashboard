import {tick as runSaturnJobs,requestJobs} from './saturn-jobs.mjs';
import saturnSession from '../../api/_session.js';
import { ChartRoom } from './chart-room.mjs';
// Meridian X on Cloudflare Workers.
// - out/ (the committed build) is served as static assets, with vercel.json's rewrites and headers.
// - /api/<name> runs the unchanged handler api/<name>.js through ./adapter.mjs.
// - Scheduled jobs call the same handlers as Vercel's crons did, with the cron secret.
import zScript from './obsidian-z/replay.txt';
import zData from './obsidian-z/data.txt';
import yPage from './obsidian-y/page.txt';
import yScript from './obsidian-y/replay.txt';
import yBook from './obsidian-y/book.bin';
import pages from './page-scripts.json';
import { pagePolicy, FRAMED, framed } from './page-policy.mjs';
import { isPythonWorker, PYTHON_WORKER_CSP } from './python-worker-policy.mjs';
import { SATURN_PDF_SANDBOX, SATURN_PDF_CSP } from './saturn-pdf-policy.mjs';
import vercel from '../../vercel.json';
import { EmailMessage } from 'cloudflare:email';
import { DurableObject } from 'cloudflare:workers';
import { run } from './adapter.mjs';
import { rewrite, headersFor } from './routes.mjs';
import { liquidationHistory } from './saturn-liquidations.mjs';
import { weeklyCalendar } from './weekly-calendar.mjs';
import { readBody } from './request-body.mjs';
import { blobBackup } from './backup.mjs';
import { storeMirror } from './store-mirror.mjs';
import './store-blob.mjs';   // first: the @vercel/blob the handlers load (the D1 switch), its fetch for store URLs in place

import { earlierFiles } from './store-blob.mjs';
import bars from '../../api/bars.js';
import battle from '../../api/battle.js';
import battleTickets from '../../api/_battle.js';
import { Room, Inbox } from './battle-room.mjs';
import liveDoor from '../../api/live-room.js';
import { LiveRoom } from './live-room.mjs';
import studioDoor from '../../api/studio.js';
import email from '../../api/email.js';
import { StudioRoom } from './studio-room.mjs';
import bridge from '../../api/bridge.js';
import ctraderLink from '../../api/ctrader-link.js';
import data from '../../api/data.js';
import daily from '../../api/daily.js';
import edgeAnalyst from '../../api/edge-analyst.js';
import login from '../../api/login.js';
import lse from '../../api/lse.js';
import logout from '../../api/logout.js';
import mcp from '../../api/mcp.js';
import me from '../../api/me.js';
import moshaLessons from '../../api/mosha-lessons.js';
import mosha from '../../api/mosha.js';
import eqxBridge from '../../api/eqx-bridge.js';
import saxo from '../../api/saxo.js';
import tasty from '../../api/tasty.js';
import oanda from '../../api/oanda.js';
import capital from '../../api/capital.js';
import deribit from '../../api/deribit.js';
import mt from '../../api/mt.js';
import journal from '../../api/journal.js';
import demoSettings from '../../api/demo-settings.js';
import liveSettings from '../../api/live-settings.js';
import evolve from '../../api/evolve.js';
import deskAnalytics from '../../api/_desk-analytics.js';
import suiteOps from '../../api/suite-ops.js';
import suiteCircle from '../../api/suite-circle.js';
import suiteResponse from '../../api/suite-response.js';
import saturnMemory from '../../api/saturn-memory.js';
import memberSettings from '../../api/member-settings.js';
import notify from '../../api/notify.js';
import contact from '../../api/contact.js';
import passkey from '../../api/passkey.js';
import push from '../../api/push.js';
import accounts from '../../api/_accounts.js';
import account from '../../api/account.js';
import password from '../../api/password.js';
import profile from '../../api/profile.js';
import tester from '../../api/tester.js';
import twinPressure from '../../api/twin-pressure.js';
import signup from '../../api/signup.js';
import weeklyPassword from '../../api/_weekly-password.js';
import sounds from '../../api/sounds.js';
import status from '../../api/status.js';
import stream from '../../api/stream.js';
import structureAssistant from '../../api/structure-assistant.js';
import deskChat from '../../api/desk-chat.js';
import deskFacts from '../../api/desk-facts.js';
import tradeReview from '../../api/trade-review.js';
import aiStatus from '../../api/ai-status.js';
import freeAi from '../../api/_free-ai.js';
import tradeJournal from '../../api/trade-journal.js';
import aiTools from '../../api/ai-tools.js';
import chartState from '../../api/chart-state.js';
import copyMaster from '../../api/_copy-master.js';
import botGuard from '../../api/_bot-guard.js';
import botWeek from '../../api/_bot-week.js';
import * as sharePreview from './share-preview.mjs';
import users from '../../api/users.js';
import { connect } from 'cloudflare:sockets';
import { withPaper } from '../../council/obsidian-v3-paper.mjs';
import { v3Feed, v3Keep, v3Readiness, v3Watch, v3News } from './obsidian-v3-feed.mjs';
import { testerCreditFence } from './tester-credit-fence.mjs';
import './bundled.mjs';   // the files the bridge downloads read from disk on Node, bundled

export const HANDLERS = {
  account,
  'suite-ops': suiteOps, 'suite-circle': suiteCircle, 'suite-response': suiteResponse,
  bars, battle, 'live-room': liveDoor, studio: studioDoor, bridge, contact, 'ctrader-link': ctraderLink, daily, data, email,
  'demo-settings': demoSettings, 'live-settings': liveSettings, evolve, 'saturn-memory': saturnMemory, 'member-settings': memberSettings, 'edge-analyst': edgeAnalyst, 'eqx-bridge': eqxBridge, journal, login, logout, lse, mcp, me, 'mosha-lessons': moshaLessons, mosha, notify, passkey, password, push,
  profile, tester, 'twin-pressure': twinPressure, signup, sounds, status, stream, 'structure-assistant': structureAssistant, 'desk-chat': deskChat, 'desk-facts': deskFacts, 'ai-status': aiStatus, 'ai-tools': aiTools, 'trade-review': tradeReview, 'trade-journal': tradeJournal, 'chart-state': chartState, users, saxo, tasty, oanda, capital, deribit, mt,
};

// Cron expression (wrangler.jsonc triggers) -> the path Vercel's cron called.
// 17 Nov 2026: the every-minute price-alert cron went with the price alerts; the 10-minute one is left.
export const CRONS = { '*/10 * * * *': '/api/edge-analyst?job=scan' };
// Jobs run after a cron's own job, with the same secret (no new trigger: the plan's cron count stays). The trade reviewer
// (17 Nov 2026) asks the language model at most once every 12 hours, and only for a new council-data reading.
// The watchdog kick (18 Nov 2026, items 15 and 31): when the council or the ICT desk is stale, start watchdog.yml, so the
// "council stopped" alert no longer waits for GitHub's own timer. First in the chain: it is quick and it matters most.
// The daily-report notice (19 Nov 2026): posts the day's notice once the 06:30 London reports are in (api/daily.js: the AI summary, the bell notice and the email).
export const CHAINED = { '*/10 * * * *': ['/api/status?job=watchdog', '/api/daily?job=daily', '/api/notify?job=announce', '/api/ai-tools?job=quality', '/api/trade-review?job=review'] };

// Sign-up emails (17 Nov 2026): the handler cannot import the Worker's socket module (Node tests load api/), so it is handed in
// here; the Email Service binding (env.EMAIL, a `send_email` binding) lives on the Worker's env, not process.env, and is handed
// in on each request. Without either, or without their settings, sign-ups answer 503.
signup.useSmtp(connect);
signup.useEmailMessage(EmailMessage);

const SECURITY = headersFor(vercel.headers, new URL('https://x/'));

// Guessing limit across every copy of the Worker (22 Dec 2026): api/_guard.js counts in one copy's memory, this one is
// Cloudflare's own counter (wrangler.jsonc `ratelimits`), a client address at a time. Without the binding, or when it fails, the
// handlers' own limit still holds.
const GUARDED = new Set(['account', 'login', 'password', 'passkey', 'signup']);
async function tooFast(name, request, env) {
  if (request.method !== 'POST' || !GUARDED.has(name) || !env.SIGNIN_LIMIT) return false;
  try { return !(await env.SIGNIN_LIMIT.limit({ key: request.headers.get('cf-connecting-ip') || 'unknown' })).success; } catch (e) { return false; }
}

async function api(name, request, url, env, ctx) {
  // The link preview is the static card (17 Nov 2026: api/og.mjs removed); old links to /api/og still get a picture.
  if (name === 'og') return Response.redirect(new URL('/icons/og-card.png', url).href, 302);
  const h = Object.hasOwn(HANDLERS, name) ? HANDLERS[name] : null;   // its own list only: /api/constructor is a 404, not Object()
  if (h && await tooFast(name, request, env)) return Response.json({ error: 'Too many attempts. Try again in a minute.' }, { status: 429, headers: { 'retry-after': '60', 'cache-control': 'no-store' } });
  freeAi.use({ ai: env.AI, db: env.STORE_DB });   // the free AI lane: the host's inference and the database that counts it (api/_free-ai.js)
  if (!h) return new Response(JSON.stringify({ error: 'Not found' }), { status: 404, headers: { 'content-type': 'application/json' } });
  if (name === 'ctrader-link') return run((req,res)=>ctraderLink.handle(req,res,{demoDb:env.STORE_DB,deps:v3Readiness(env)}),request,url,ctx);
  if (['saturn-memory', 'live-settings', 'demo-settings', 'member-settings', 'evolve', 'suite-response', 'suite-circle', 'suite-ops', 'login', 'passkey', 'signup'].includes(name)) return run((req, res) => h.handle(req, res, { db: env.STORE_DB }), request, url, ctx);   // saved in the site's database
  if (name === 'ai-tools') return run((req, res) => aiTools.handle(req, res, { page: async (p) => (await env.ASSETS.fetch(new Request(new URL(p, url.origin)))).json() }), request, url, ctx);   // the search list is one of the site's own files
  if (name === 'saxo') return run((req, res) => saxo.handle(req, res, { db: env.STORE_DB }), request, url, ctx);   // the owner's Saxo simulator account
  if (name === 'tasty') return run((req, res) => tasty.handle(req, res, { db: env.STORE_DB }), request, url, ctx);   // the owner's tastytrade sandbox account
  if (name === 'oanda') return run((req, res) => oanda.handle(req, res, { db: env.STORE_DB }), request, url, ctx);   // the owner's OANDA practice account
  if (name === 'capital') return run((req, res) => capital.handle(req, res, { db: env.STORE_DB }), request, url, ctx);   // the owner's Capital.com demo account
  if (name === 'deribit') return run((req, res) => deribit.handle(req, res, { db: env.STORE_DB }), request, url, ctx);   // the owner's Deribit test account
  if (name === 'mt') return run((req, res) => mt.handle(req, res, { db: env.STORE_DB }), request, url, ctx);   // the owner's MetaTrader demo account
  if (name === 'push') return run((req, res) => push.handle(req, res, { db: env.STORE_DB }), request, url, ctx);
  if (name === 'account') return run((req, res) => account.handle(req, res, { db: env.STORE_DB, kv: env.BACKUP, earlier: earlierFiles(env) }), request, url, ctx);   // a member deletes their account
  if (name === 'data') return run((req, res) => data.handle(req, res, { paperStore: env.BACKUP, paperMore: env.STORE_DB ? (bytes) => withPaper(env.STORE_DB, bytes) : null }), request, url, ctx);
  if(name==='tester')return run((req,res)=>tester.handle(req,res,{creditFence:testerCreditFence(env.STORE_DB),providerKeyDb:env.STORE_DB,providerKeySecret:env.ASTRAEA_KEY_VAULT_SECRET}),request,url,ctx);
  if(name==='status'&&url.searchParams.get('job')==='athos-provider-probe')
    return run((req,res)=>status(req,res,{creditFence:testerCreditFence(env.STORE_DB)}),request,url,ctx);
  return run(h, request, url, ctx);
}

async function asset(request, url, env) {
  const get = (p) => env.ASSETS.fetch(new Request(new URL(p + url.search, url.origin), { method: request.method === 'HEAD' ? 'HEAD' : 'GET', headers: request.headers }));
  let p = url.pathname;
  if (p.endsWith('/')) p += 'index.html';
  let r = await get(p);
  if (r.status === 404 && !/\.[a-z0-9]+$/i.test(p)) { const r2 = await get(p + '/index.html'); if (r2.status !== 404) r = r2; }
  // 6 Dec 2026: a page address with no file (no extension, or .html) asked for by a browser gets the site's not-found page,
  // still status 404, instead of an empty body; files (scripts, data, images) keep their plain 404
  if (r.status === 404 && (!/\.[a-z0-9]+$/i.test(p) || /\.html$/i.test(p)) && /text\/html/.test(request.headers.get('accept') || '')) {
    const nf = await get('/404.html');
    if (nf.ok) r = new Response(request.method === 'HEAD' ? null : nf.body, { status: 404, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
  }
  return r;
}

// ChronosTrade battles (18 Nov 2026): one Durable Object per room code holds the room (./battle-room.mjs) and its WebSockets.
// /api/battle-ws?t=<ticket>: the ticket (api/_battle.js, two minutes, its own key) is checked HERE; the room only ever sees the
// verified { u, n, room }. Same-origin browsers only. Nothing in a room places or changes a trade outside the players' own
// paper accounts in their browsers.
export class BattleRoom extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.socks = new Map(); this.n = 0;
    this.room = new Room({ send: (id, m) => { const ws = this.socks.get(id); if (ws) try { ws.send(JSON.stringify(m)); } catch (e) {} },
      close: (id, code, why) => { const ws = this.socks.get(id); this.socks.delete(id); if (ws) try { ws.close(code, why); } catch (e) {} } }); }
  async fetch(request) {
    let who; try { who = JSON.parse(request.headers.get('x-battle-who') || 'null'); } catch (e) { who = null; }
    if(who?.kind==='xroom'&&who.u){
      this.xinit ||= this.ctx.storage.get('chart').then(raw=>new ChartRoom(raw,value=>this.ctx.storage.put('chart',value)));
      const room=await this.xinit,[client,server]=Object.values(new WebSocketPair());server.accept();
      const reject=room.join(who.u,who.name,msg=>{try{server.send(JSON.stringify(msg))}catch{}});
      if(reject)server.close(4003,reject);
      else {
        server.addEventListener('message',e=>{if(typeof e.data==='string'&&e.data.length<20000)try{room.receive(who.u,JSON.parse(e.data))}catch{}});
        let closed=false;const gone=()=>{if(!closed){closed=true;room.leave(who.u)}};
        server.addEventListener('close',gone);server.addEventListener('error',gone);
      }
      return new Response(null,{status:101,webSocket:client});
    }
    if (who && who.kind === 'box' && new URL(request.url).pathname === '/inbox') {   // the site's one invite inbox (idFromName('__inbox__'))
      this.inbox ||= new Inbox(); let body = null; try { body = await request.json(); } catch (e) {}
      const out = this.inbox.handle(who, body); return Response.json(out, { status: out.error ? 400 : 200, headers: { 'cache-control': 'private, no-store' } });
    }
    if (who && who.u && who.kind === 'live' && new URL(request.url).pathname === '/live') return this.live(who);   // the one live room (idFromName('__live__'))
    if (who && who.u && who.room && who.kind === 'studio' && new URL(request.url).pathname === '/studio') return this.studio(who);   // a Studio room (idFromName('studio:' + code))
    if (!who || !who.u || !who.room || who.kind) return new Response('bad request', { status: 400 });
    const [client, server] = Object.values(new WebSocketPair()); server.accept();
    const id = ++this.n; this.socks.set(id, server);
    server.addEventListener('message', (e) => this.room.message(id, typeof e.data === 'string' ? e.data : ''));
    const gone = () => { if (this.socks.delete(id)) this.room.leave(id); };
    server.addEventListener('close', gone); server.addEventListener('error', gone);
    this.room.join(id, who);
    return new Response(null, { status: 101, webSocket: client });
  }
  // the X Charts live room (./live-room.mjs): the owner sends, members watch and listen
  live(who) {
    this.liveRoom ||= new LiveRoom({ send: (id, m) => { const ws = this.socks.get(id); if (ws) try { ws.send(m instanceof ArrayBuffer ? m : JSON.stringify(m)); } catch (e) {} },
      close: (id, code, why) => { const ws = this.socks.get(id); this.socks.delete(id); if (ws) try { ws.close(code, why); } catch (e) {} } });
    const [client, server] = Object.values(new WebSocketPair()); server.accept(); try { server.binaryType = 'arraybuffer'; } catch (e) {}
    const id = ++this.n; this.socks.set(id, server); server.addEventListener('message', (e) => this.liveRoom.message(id, e.data));
    const gone = () => { if (this.socks.delete(id)) this.liveRoom.leave(id); }; server.addEventListener('close', gone); server.addEventListener('error', gone);
    this.liveRoom.join(id, who); return new Response(null, { status: 101, webSocket: client });
  }
  // a Studio room (./studio-room.mjs): introduces the host's browser to each guest's; the picture and the sound do not pass here
  // After a deploy the room starts again: the accounts the host removed are read back, and the ids go on from the clock, because the host's page still holds the old ones.
  async studio(who) {
    const disk = this.ctx.storage, out = this.studioRoom ? null : await disk.get('out');
    if (!this.studioRoom) this.n = Date.now();
    this.studioRoom ||= new StudioRoom({ out: out || [], keep: (list) => { if (list.length) { disk.put('out', list); disk.setAlarm(Date.now() + 864e5); } else { disk.deleteAlarm(); disk.deleteAll(); } }, send: (id, m) => { const ws = this.socks.get(id); if (ws) try { ws.send(JSON.stringify(m)); } catch (e) {} },
      close: (id, code, why) => { const ws = this.socks.get(id); this.socks.delete(id); if (ws) try { ws.close(code, why); } catch (e) {} } });
    const [client, server] = Object.values(new WebSocketPair()); server.accept();
    const id = ++this.n; this.socks.set(id, server); server.addEventListener('message', (e) => this.studioRoom.message(id, typeof e.data === 'string' ? e.data : ''));
    const gone = () => { if (this.socks.delete(id)) this.studioRoom.leave(id); }; server.addEventListener('close', gone); server.addEventListener('error', gone);
    this.studioRoom.join(id, who); return new Response(null, { status: 101, webSocket: client });
  }
  async alarm() { await this.ctx.storage.deleteAll(); }   // a Studio session its host never ended: a day later nothing of it is left
}
async function battleWs(request, env, url) {
  if (!env.BATTLE) return new Response('Battles are not open on this site yet.', { status: 503 });
  if ((request.headers.get('upgrade') || '').toLowerCase() !== 'websocket') return new Response('WebSocket only', { status: 426 });
  const o = request.headers.get('origin'); if (o) { let h = ''; try { h = new URL(o).host; } catch (e) {} if (h !== url.host) return new Response('not allowed', { status: 403 }); }
  const who = battleTickets.readTicket(process.env, url.searchParams.get('t'));
  if (!who || who.kind) return new Response('ticket expired: ask for a new one', { status: 401 });
  const stub = env.BATTLE.get(env.BATTLE.idFromName(who.room));
  return stub.fetch(new Request('https://battle.internal/ws', { headers: { upgrade: 'websocket', 'x-battle-who': JSON.stringify(who) } }));
}

// /api/live-ws?t=<ticket>: a live ticket only (api/live-room.js), checked here; a battle ticket does not open it
async function liveWs(request, env, url) {
  if (!env.BATTLE) return new Response('The live room is not open on this site yet.', { status: 503 });
  if ((request.headers.get('upgrade') || '').toLowerCase() !== 'websocket') return new Response('WebSocket only', { status: 426 });
  const o = request.headers.get('origin'); if (o) { let h = ''; try { h = new URL(o).host; } catch (e) {} if (h !== url.host) return new Response('not allowed', { status: 403 }); }
  const who = battleTickets.readTicket(process.env, url.searchParams.get('t'));
  if (!who || who.kind !== 'live') return new Response('ticket expired: ask for a new one', { status: 401 });
  return env.BATTLE.get(env.BATTLE.idFromName('__live__')).fetch(new Request('https://battle.internal/live', { headers: { upgrade: 'websocket', 'x-battle-who': JSON.stringify(who) } }));
}
// /api/studio-ws?t=<ticket>: a studio ticket only (api/studio.js), checked here; the room is the code inside the ticket
async function studioWs(request, env, url) {
  if (!env.BATTLE) return new Response('Live sessions are not open on this site yet.', { status: 503 });
  if ((request.headers.get('upgrade') || '').toLowerCase() !== 'websocket') return new Response('WebSocket only', { status: 426 });
  const o = request.headers.get('origin'); if (o) { let h = ''; try { h = new URL(o).host; } catch (e) {} if (h !== url.host) return new Response('not allowed', { status: 403 }); }
  const who = battleTickets.readTicket(process.env, url.searchParams.get('t'));
  if (!who || who.kind !== 'studio') return new Response('ticket expired: ask for a new one', { status: 401 });
  return env.BATTLE.get(env.BATTLE.idFromName('studio:' + who.room)).fetch(new Request('https://battle.internal/studio', { headers: { upgrade: 'websocket', 'x-battle-who': JSON.stringify(who).replace(/[^\x20-\x7e]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')) } }));   // a header carries plain letters only; a name may be in any script
}
// /api/battle-inbox (POST { t: <box ticket>, op: 'list' | 'invite' | 'answer', … }): same origin, a box ticket checked here
async function battleInbox(request, env, url) {
  if (!env.BATTLE) return Response.json({ error: 'Battles are not open on this site yet.' }, { status: 503 });
  if (request.method !== 'POST') return Response.json({ error: 'POST only' }, { status: 405 });
  const o = request.headers.get('origin'); if (o) { let h = ''; try { h = new URL(o).host; } catch (e) {} if (h !== url.host) return Response.json({ error: 'not allowed' }, { status: 403 }); }
  let raw;
  try { raw = (await readBody(request, 4096)).toString('utf8'); }
  catch (e) { if (e.status === 413) return Response.json({ error: 'too large' }, { status: 413 }); throw e; }
  let b; try { b = JSON.parse(raw); } catch (e) { return Response.json({ error: 'bad JSON' }, { status: 400 }); }
  const who = battleTickets.readTicket(process.env, b && b.t);
  if (!who || who.kind !== 'box') return Response.json({ error: 'ticket expired: ask for a new one' }, { status: 401 });
  delete b.t; const stub = env.BATTLE.get(env.BATTLE.idFromName('__inbox__'));
  return stub.fetch(new Request('https://battle.internal/inbox', { method: 'POST', headers: { 'x-battle-who': JSON.stringify(who), 'content-type': 'application/json' }, body: JSON.stringify(b) }));
}

async function dispatch(request, env, ctx) {
  signup.useMail(env && env.EMAIL); email.useMail(env && env.EMAIL);
  battle.useRooms(!!(env && env.BATTLE)); liveDoor.useRooms(!!(env && env.BATTLE)); studioDoor.useRooms(!!(env && env.BATTLE));
  const orig = new URL(request.url);
  if(orig.pathname==='/api/saturn-jobs'){
    const headers={'cache-control':'private, no-store'};
    if(request.method==='POST'&&request.headers.get('origin')!==orig.origin)return Response.json({},{status:403,headers});
    const acct=await saturnSession.fromRequest({headers:{cookie:request.headers.get('cookie')||''}},process.env,saturnSession.defaultDeps(process.env));
    if(acct?.u!=='owner')return Response.json({},{status:acct?403:401,headers});
    return requestJobs(request,env.STORE_DB);
  }
  if (orig.pathname === '/api/saturn-liquidations') return liquidationHistory(request);
  if (orig.pathname === '/api/weekly-calendar') return weeklyCalendar(request);
  if(orig.pathname==='/api/xroom'){
    const code=orig.searchParams.get('room');
    if(request.headers.get('Origin')!==orig.origin||!/^([a-f0-9]{32})$/.test(code||''))return new Response(null,{status:403});
    if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response(null,{status:426});
    const me=await api('me',new Request(new URL('/api/me',orig),{headers:request.headers}),orig,env,ctx);
    const a=me.ok?(await me.json()).account:null;
    if(!a?.u||a.role==='guest')return new Response(null,{status:401});
    const who=JSON.stringify({kind:'xroom',u:a.u,name:a.name||a.u}).replace(/[^\x20-\x7e]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
    return env.BATTLE.get(env.BATTLE.idFromName('xroom:'+code)).fetch(new Request('https://battle.internal/xroom',{headers:{upgrade:'websocket','x-battle-who':who}}));
  }
  if (orig.pathname === '/api/battle-ws') return battleWs(request, env, orig);
  if (orig.pathname === '/api/live-ws') return liveWs(request, env, orig);
  if (orig.pathname === '/api/studio-ws') return studioWs(request, env, orig);
  if (orig.pathname === '/api/obsidian-v3-feed') return v3Feed(request, env);
  if (orig.pathname === '/api/battle-inbox') return battleInbox(request, env, orig);
  if (request.method !== 'GET' && request.method !== 'HEAD' && request.method !== 'OPTIONS' && !orig.pathname.startsWith('/api/'))
    return new Response('Method not allowed', { status: 405 });
  // Keep Y and its archived fills outside the public assets. Recheck the owner on every request.
  if (['/z/replay.js','/y','/y/replay.js','/y/book.json'].includes(orig.pathname)) {
    const headers = new Headers(SECURITY);
    headers.set('Cache-Control', 'private, no-store');
    headers.set('Content-Security-Policy', pagePolicy(SECURITY['Content-Security-Policy'], {}, '/y', 200));
    const check = await api('me', new Request(new URL('/api/me', orig), {headers:request.headers}), orig, env, ctx);
    if (!check.ok) return new Response(null, {status:503, headers});
    if ((await check.json()).account?.role !== 'owner') {
      if (orig.pathname === '/y') headers.set('Location', '/#home');
      return new Response(null, {status:orig.pathname === '/y' ? 302 : 403, headers});
    }
    if (orig.pathname === '/z/replay.js') {
      headers.set('Content-Type', 'text/javascript; charset=utf-8');
      return new Response(request.method === 'HEAD' ? null : zScript + '(' + zData + ');', {headers});
    }
    const data = orig.pathname === '/y/book.json';
    const page = orig.pathname === '/y';
    if (page && orig.searchParams.get('panel') !== '1') {
      headers.set('Location', '/#obsidian/y');
      return new Response(null, {status:302, headers});
    }
    headers.set('Content-Type', (data ? 'application/json' : page ? 'text/plain' : 'text/javascript') + '; charset=utf-8');
    const body = data ? new Response(yBook).body.pipeThrough(new DecompressionStream('gzip')) : page ? yPage : yScript;
    return new Response(request.method === 'HEAD' ? null : body, {headers});
  }
  // Keep desk deep links, auth callbacks and existing sessions on the original entry point.
  const home = orig.pathname === '/' && !orig.search && (request.method === 'GET' || request.method === 'HEAD');
  const publicHome = home && !/(?:^|;\s*)ms_session=[^;]+/.test(request.headers.get('cookie') || '');
  const url = publicHome ? new URL('/welcome/index.html', orig) : rewrite(vercel.rewrites, orig);
  const m = /^\/api\/([a-z-]+)(?:\.m?js)?$/.exec(url.pathname);
  const shared = !m && request.method === 'GET' && sharePreview.wants(url);   // a shared chart: its own title and picture in the head
  if (shared) { const h = new Headers(request.headers); h.delete('if-none-match'); h.delete('if-modified-since'); request = new Request(request, { headers: h }); }
  let res = m ? await api(m[1], request, url, env, ctx) : await asset(request, url, env);
  // Private entry pages only. No visitor identifiers or request headers enter the report.
  if (!publicHome && !shared && env.STORE_DB && ctx?.waitUntil && deskAnalytics.countEntry(request,url.pathname,res.status)) {
    ctx.waitUntil(deskAnalytics.visit(env.STORE_DB, request.cf?.country));
  }
  if (shared && res.status === 200) res = await sharePreview.preview(res, new URL(url.pathname + url.search, orig.origin), (t) => chartState.blobStore(process.env).get(`chart-share/${t}.json`));
  // Static files take vercel.json's headers on the address asked for; functions keep their own and
  // get the site-wide security headers, as on Vercel.
  const extra = m ? SECURITY : headersFor(vercel.headers, orig);
  if (res.status === 101 || res.webSocket) return res;
  res = new Response(res.body, res);
  for (const [k, v] of Object.entries(extra)) if ((!m || !res.headers.has(k)) && !(shared && k.toLowerCase() === 'cache-control')) res.headers.set(k, v);
  if (home) {
    res.headers.set('Cache-Control', 'private, no-store');
    res.headers.append('Vary', 'Cookie');
  }
  if (!m && (res.status === 304 || /^text\/html\b/i.test(res.headers.get('content-type') || ''))) {
    const key = 'Content-Security-Policy';
    res.headers.set(key, pagePolicy(SECURITY[key], pages, url.pathname, res.status));
    // Only public quote wrappers may frame TradingView. No scripts run in the wrappers.
    if (/^\/welcome\/(dark|light)-(quotes|chart|fx|calendar|news)\.html$/.test(url.pathname) && (res.status === 200 || res.status === 304)) {
      res.headers.set(key, "default-src 'none'; style-src 'unsafe-inline'; frame-src https://www.tradingview-widget.com; frame-ancestors 'self'; base-uri 'none'; form-action 'none'");
    }
  }
  if (!m && url.pathname === FRAMED && (res.status === 200 || res.status === 304)) framed(res.headers);
  if (!m && url.pathname === SATURN_PDF_SANDBOX) res.headers.set('Content-Security-Policy', SATURN_PDF_CSP);
  if (!m && url.pathname === '/assets/astraea-pine-run-worker.js') res.headers.set('Content-Security-Policy', "default-src 'none'; connect-src 'none'; worker-src 'none'; object-src 'none'");
  if (!m && ['/assets/companion-neural-worker.js','/assets/saturn-ocr-worker.js'].includes(url.pathname)) res.headers.set('Content-Security-Policy', "default-src 'none'; script-src blob: 'wasm-unsafe-eval'; connect-src 'none'; worker-src 'none'; object-src 'none'; base-uri 'none'");
  if (!m && isPythonWorker(url.pathname)) {
    res.headers.set('Content-Security-Policy', PYTHON_WORKER_CSP);
  }
  return res;
}

// the risky-trade alert and the daily loss limit, for the owner and an account with full access (api/_bot-guard.js)
const guard = (env, ctx) => Promise.all(['owner', ...accounts.FULL_ACCESS].map(async (u) => {
  const db = env.STORE_DB, one = (n) => push.toOne(process.env, { db, io: pushIo(env, ctx), u, id: `risk:${u}:${Date.now()}:${n.title}`, msg: { ...n, url: n.link, tag: 'risk' } });
  const r = await botGuard.run({ db, u, read: () => ctraderLink.readGuard({ env: process.env, u }), tell: (n) => (u === 'owner' ? notify.tellOwner(process.env, { ...n, risk: true }) : one(n)) }).catch(() => ({ error: true }));
  if (r && (r.told || r.held || r.error)) console.log('guard', JSON.stringify(r));
}));
// what the phone notifications read (api/push.js `run`): candles through the site's own reader, the desk's notices, two council files, the member list
const EVERY_MINUTE = '* * * * *';
function pushIo(env, ctx) {
  const file = async (p) => { const r = await data.readFile(p, process.env); return r.ok ? JSON.parse(r.buf.toString('utf8')) : null; };
  return { file,
    bars: async (k, n, tf = '1m') => { const q = push.COIN.includes(k) ? 'src=kraken&' : ''; const r = await handle(new Request(`https://cron.internal/api/bars?${q}sym=${k}&tf=${tf}&n=${n}`, { headers: { 'user-agent': 'cloudflare-cron' } }), env, ctx); return r.ok ? (await r.json()).bars : null; },
    notices: () => notify.blobStore(process.env).get(), week: () => file('macro/week-ahead.json'), health: () => file('health.json'),
    users: () => accounts.userList({ blobUsers: () => accounts.blobUsers(process.env) }), tell: (n) => notify.tellOwner(process.env, n),
  };
}

// Include early battle/method errors and unexpected failures in the same security boundary.
// Do not buffer streams or reconstruct a WebSocket upgrade response.
export async function handle(request, env, ctx) {
  let res;
  try { res = await dispatch(request, env, ctx); }
  catch (e) {
    console.error('request failed'); // no request URL, ticket, body or exception text in logs
    res = Response.json({ error: 'Server error' }, { status: 500, headers: { 'cache-control': 'no-store' } });
  }
  if (res.status === 101 || res.webSocket) return res;
  res = new Response(res.body, res);
  for (const [k, v] of Object.entries(SECURITY)) {
    if (k === 'X-Frame-Options' && /frame-ancestors \*/.test(res.headers.get('Content-Security-Policy') || '')) continue;   // the page made for other websites (page-policy.mjs)
    // Cache policy belongs to the route; SECURITY also includes the root page's cache rule.
    if (k.toLowerCase() !== 'cache-control' && !res.headers.has(k)) res.headers.set(k, v);
  }
  return res;
}

export default {
  fetch: handle,
  async scheduled(event, env, ctx) {
    // the copier: the owner's trades on the master demo account to the slaves (api/_copy-master.js), connected for the minute; does nothing while no master is chosen
    // one copier each for the owner and an account with full access, on its own sign-in, accounts and tables (api/ctrader-link.js ownTables)
    const guarding = event.cron === EVERY_MINUTE && env.STORE_DB && process.env.CTRADER_CLIENT_SECRET && new Date(event.scheduledTime || Date.now()).getUTCMinutes() % 5 === 3 ? guard(env, ctx) : null;   // two minutes before V3's next look at the markets
    const copying = event.cron !== EVERY_MINUTE || !env.STORE_DB || !process.env.CTRADER_CLIENT_SECRET ? null : Promise.all(['owner', ...accounts.FULL_ACCESS].map((u) => copyMaster.run({ db: ctraderLink.ownTables(env.STORE_DB, u), env: process.env, token: () => ctraderLink.readOwnerTradeToken(process.env, undefined, u) })
      .then((r) => { if (r && r.off) console.log('copier: reconnect needed'); }, () => console.log('copier: failed'))));
    // Saxo's sign-in lasts minutes, so it is renewed every minute, and its open trades are checked for their stops (api/_saxo.js)
    const keeping = event.cron === EVERY_MINUTE && env.STORE_DB && process.env.SAXO_APP_KEY ? handle(new Request('https://cron.internal/api/saxo?job=renew', { headers: { authorization: `Bearer ${env.CRON_SECRET || ''}` } }), env, ctx).then((r) => { if (r.status !== 200) console.log('saxo', r.status); }, () => console.log('saxo: failed')) : null;
    // the same check for tastytrade's open trades (api/_tasty.js); its key needs no renewing
    const checking = event.cron === EVERY_MINUTE && env.STORE_DB && process.env.TASTY_REFRESH_TOKEN ? handle(new Request('https://cron.internal/api/tasty?job=watch', { headers: { authorization: `Bearer ${env.CRON_SECRET || ''}` } }), env, ctx).then((r) => { if (r.status !== 200) console.log('tasty', r.status); }, () => console.log('tasty: failed')) : null;
    // and for OANDA's practice trades (api/_oanda-practice.js)
    const looking = event.cron === EVERY_MINUTE && env.STORE_DB && process.env.OANDA_PRACTICE_TOKEN ? handle(new Request('https://cron.internal/api/oanda?job=watch', { headers: { authorization: `Bearer ${env.CRON_SECRET || ''}` } }), env, ctx).then((r) => { if (r.status !== 200) console.log('oanda', r.status); }, () => console.log('oanda: failed')) : null;
    // and for Capital.com's demo trades (api/_capital.js)
    const watching = event.cron === EVERY_MINUTE && env.STORE_DB && process.env.CAPITAL_API_KEY ? handle(new Request('https://cron.internal/api/capital?job=watch', { headers: { authorization: `Bearer ${env.CRON_SECRET || ''}` } }), env, ctx).then((r) => { if (r.status !== 200) console.log('capital', r.status); }, () => console.log('capital: failed')) : null;
    // and for Deribit's test trades (api/_deribit.js)
    const minding = event.cron === EVERY_MINUTE && env.STORE_DB && process.env.DERIBIT_CLIENT_ID ? handle(new Request('https://cron.internal/api/deribit?job=watch', { headers: { authorization: `Bearer ${env.CRON_SECRET || ''}` } }), env, ctx).then((r) => { if (r.status !== 200) console.log('deribit', r.status); }, () => console.log('deribit: failed')) : null;
    if (event.cron === EVERY_MINUTE) {
      if(env.STORE_DB)ctx.waitUntil(runSaturnJobs(env.STORE_DB).catch(()=>console.error('Saturn reviews unavailable')));
      const sent = await push.run(process.env, { db: env.STORE_DB, io: pushIo(env, ctx) }).catch(() => ({ error: true }));   // phone notifications only (api/push.js)
      if (sent && (sent.sent || sent.error || sent.broker)) console.log('push', JSON.stringify(sent));
      const told = await push.runScripts(process.env, { db: env.STORE_DB, io: pushIo(env, ctx) }).catch(() => ({ error: true }));   // the members' own scripts, last
      if (told && (told.sent || told.error)) console.log('scripts', JSON.stringify(told));
      await guarding; await keeping; await checking; await looking; await watching; await minding; await copying; return;
    }
    const path = CRONS[event.cron];
    if (!path) return;
    const req = new Request('https://cron.internal' + path, { headers: { authorization: `Bearer ${env.CRON_SECRET || ''}`, 'user-agent': 'cloudflare-cron' } });
    const r = await handle(req, env, ctx);
    console.log('cron', path, r.status);
    for (const p of CHAINED[event.cron] || []) {
      const rq = new Request('https://cron.internal' + p, { headers: { authorization: `Bearer ${env.CRON_SECRET || ''}`, 'user-agent': 'cloudflare-cron' } });
      const rr = await handle(rq, env, ctx).catch((e) => ({ status: 'error ' + String(e && e.message || e) }));
      console.log('cron', p, rr.status);
    }
    if (event.cron === '*/10 * * * *') console.log('blob backup', JSON.stringify(await blobBackup(env).catch((e) => ({ error: String(e && e.message || e) }))));
    const kept = await v3Keep(env).catch(() => ({ error: true }));
    if (kept && (kept.error || kept.open || kept.closed || kept.unfilled || kept.failed)) console.log('v3 demo trades', JSON.stringify(kept));
    const seen = await v3Watch(env).catch(() => 'error');
    if (seen) console.log('v3 job', seen);
    signup.useMail(env && env.EMAIL);
    const wp = await weeklyPassword.run(process.env).catch(() => ({ error: true }));   // Sundays from 09:00 London
    if (wp) console.log('weekly password', JSON.stringify(wp));
    const bw = await botWeek.run({ db: env.STORE_DB, file: pushIo(env, ctx).file, read: (days) => ctraderLink.readBotHistory({ env: process.env, days }), tell: (n) => notify.tellOwner(process.env, n) }).catch(() => ({ error: true }));   // Sundays from 17:00 London
    if (bw) console.log('bots this week', JSON.stringify(bw));
    const news = await v3News(env).catch(() => 'error');
    if (news) console.log('v3 news', news);
    const sm = await storeMirror(env, { cron: event.cron }).catch((e) => ({ error: String(e && e.message || e) }));
    if (!sm.quiet) console.log('store mirror', JSON.stringify(sm));
  },
};
