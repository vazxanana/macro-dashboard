// The strategy tester's saved strategies, kept on the server per account (owner, 16 Dec 2026: "account server store"; "macro and me").
// Only the owner's account and the "macro" account may use it: the tester is their own page (/tester), not a member's.
//   GET  /api/tester                          -> { strategies: [{ id, name, spec, at }] } for the signed-in account
//   POST /api/tester { action: 'save', id?, name, spec }   save a strategy (a new id when none is given; at most 50 a account)
//   POST /api/tester { action: 'delete', id }               remove one and its history
//   POST /api/tester { action: 'history', id }              read the current and retained revisions
//   POST /api/tester { action: 'restore', id, revision }     copy a retained version into a new revision
// Save, restore and delete may supply expectedRevision to reject a stale editor.
// The spec is the tester's own settings (assets/cp-strategy.js, cleanSpec) with only numbers, short words and the rule's parameters
// kept; the engine cleans it again when it runs. Nothing here places an order. Stored privately in the Blob store as
// tester/<key>.json, read at the origin (never the CDN copy), like the profile store.
const S = require('./_session');

const ALLOWED = new Set(['owner', 'macro', 'fred']);
const MAX = 50;
const MAX_REVISIONS = 10;             // current plus retained snapshots
const MAX_ARCHIVE_BYTES = 128 * 1024; // UTF-8 cap per strategy; prevents large scripts growing unchecked
const MAX_SPEC_BYTES = 96 * 1024;
const byteSize = (v) => new TextEncoder().encode(JSON.stringify(v)).byteLength;
const NUM = ['atrN', 'stopK', 'targetR', 'maxBars', 'costPct', 'slipPct', 'spreadPts', 'leverage', 'entryK', 'entryWait', 'trailK', 'beR', 'partialR', 'partialPct', 'swapLong', 'swapShort', 'stopOutPct', 'oos', 'riskPct', 'startBal'];
const MAX_OPT = 20;
const fresh = (url) => { const u = new URL(url); u.searchParams.set('cache', '0'); return u.toString(); };

function blobStore(env, io = {}) {
  const B = () => io.blob || require('@vercel/blob'), F = io.fetch || fetch, token = env.BLOB_READ_WRITE_TOKEN;
  const readTags = new WeakMap();
  return {
    async get(u) {
      const path = `tester/${u}.json`, { blobs } = await B().list({ prefix: path, token });
      const b = blobs.find((x) => x.pathname === path);
      if (!b) return null;
      const r = await F(fresh(b.url), { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store', signal: AbortSignal.timeout(8000) });
      if (!r.ok) throw new Error(`tester read ${r.status}`);
      const data = await r.json();
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('invalid tester store');
      // Use the ETag returned with these exact bytes, not one from an earlier list request.
      readTags.set(data, r.headers.get('etag'));
      return data;
    },
    async put(u, data, prior) {
      const exists = readTags.has(prior), tag = readTags.get(prior);
      if (exists && (typeof tag !== 'string' || !/^"[^"\r\n]{1,128}"$/.test(tag)))
        throw Object.assign(new Error('tester snapshot has no strong ETag'), {status:503});
      try {
        const options = { access: 'private', addRandomSuffix: false, allowOverwrite: false, contentType: 'application/json', token };
        if (exists) Object.assign(options, {allowOverwrite: true, ifMatch: tag});
        await B().put(`tester/${u}.json`, JSON.stringify(data), options);
      } catch (e) {
        const alreadyCreated = !exists && /^(?:Vercel Blob: )?This blob already exists[, .]/.test(String(e.message || ''));
        if (alreadyCreated || e.name === 'BlobPreconditionFailedError' || e.status === 412)
          throw Object.assign(new Error('tester snapshot changed'), {status:409});
        throw e;
      }
    },
  };
}

// keep only what the tester reads: a short name, the rule and its parameters as numbers, the sides and the numbers above
function cleanSpec(s) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) return null;
  const rule = typeof s.rule === 'string' && /^[a-z]{2,12}$/.test(s.rule) ? s.rule : 'cross', o = { rule, side: ['both', 'long', 'short'].includes(s.side) ? s.side : 'both', entryType: ['market', 'limit', 'stop'].includes(s.entryType) ? s.entryType : 'market', p: {} };
  if (rule === 'sequence' && s.targetMode === 'm15-extreme') {
    if (o.entryType !== 'market') return null;
    o.targetMode = 'm15-extreme';
  }
  if (typeof s.market==='string' && /^[a-z0-9]{2,14}$/.test(s.market)) o.market=s.market;
  if (['1m','5m','15m','1h','4h','1d'].includes(s.frame)) o.frame=s.frame;
  if (['1000','2000','5000','10000','20000','since2020'].includes(s.candles)) o.candles=s.candles;
  if (s.trendSec) {
    if (![60,300,900,3600].includes(s.baseSec) || ![900,3600,14400].includes(s.trendSec) || s.baseSec >= s.trendSec) return null;
    o.trendSec = s.trendSec; o.baseSec = s.baseSec;
  }
  for (const k of NUM) { if (s[k] == null || s[k] === '') continue; const v = Number(s[k]); if (Number.isFinite(v) && Math.abs(v) < 1e9) o[k] = v; }
  // a Python strategy keeps its code (16 Dec 2026): text, at most 20 KB; it is only ever shown in a text box, never run here
  if (o.rule === 'py') { if (typeof s.py !== 'string' || !s.py.trim() || s.py.length > 20000) return null; o.py = s.py; }
  if (s.p && typeof s.p === 'object') for (const [k, v] of Object.entries(s.p)) { if (v == null || v === '') continue; const n = Number(v); if (/^[a-zA-Z]{1,12}$/.test(k) && Number.isFinite(n) && Math.abs(n) < 1e9) o.p[k] = n; }
  return o;
}
// a saved optimisation (21 Dec 2026): its axes, the rank, the corrected t, and the best rows, numbers and setting names only
// an empty value stays empty (23 Dec 2026): +null is 0, so a profit factor with no losing trade came back from the account as 0.00
const num = (v) => (v != null && v !== '' && Number.isFinite(+v) && Math.abs(+v) < 1e12 ? +v : null), okKey = (k) => typeof k === 'string' && /^(p\.)?[a-zA-Z]{1,12}$/.test(k);
function cleanOpt(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const axes = (Array.isArray(o.axes) ? o.axes : []).slice(0, 3).filter((a) => a && okKey(a.key) && Array.isArray(a.values)).map((a) => ({ key: a.key, values: a.values.slice(0, 200).map(num).filter((v) => v != null) }));
  if (!axes.length) return null;
  const rows = (Array.isArray(o.rows) ? o.rows : []).slice(0, 20).map((r) => { const x = { over: {} }; for (const k of ['n', 'mean', 'total', 'pf', 'maxDD', 't', 'oosN', 'oosMean']) x[k] = num(r && r[k]); x.clears = !!(r && r.clears); if (r && r.over && typeof r.over === 'object') for (const [k, v] of Object.entries(r.over)) if (okKey(k) && num(v) != null) x.over[k] = num(v); return x; });
  return { axes, rank: ['mean', 'total', 'pf', 'dd'].includes(o.rank) ? o.rank : 'mean', tried: num(o.tried), tCrit: num(o.tCrit), spec: cleanSpec(o.spec), market: typeof o.market === 'string' ? o.market.replace(/[^a-z0-9 ·]/gi, '').slice(0, 30) : '', rows };
}
const cleanName = (n) => String(n == null ? '' : n).replace(/[<>]/g, '').trim().slice(0, 60);
const newId = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const currentRevision = (record) => Number.isSafeInteger(record.revision) && record.revision >= 1 ? record.revision : 1;
function publicStrategy(record) {
  const { _history, ...value } = record;
  return { ...value, revision: currentRevision(record) };
}
function snapshot(record) {
  const { revision, name, spec, at, restoredFrom } = publicStrategy(record);
  return { revision, name, spec, at, ...(restoredFrom == null ? {} : { restoredFrom }) };
}
const archiveOf = (record) => Array.isArray(record._history) ? record._history : [];
function nextStrategy(record, settings, restoredFrom) {
  const candidates = [snapshot(record), ...archiveOf(record).slice(0, MAX_REVISIONS - 2)];
  const kept = [];
  let bytes = 2; // brackets
  for (const item of candidates) {
    const size = byteSize(item) + Number(kept.length > 0);
    if (bytes + size > MAX_ARCHIVE_BYTES) break;
    kept.push(item);
    bytes += size;
  }
  const { restoredFrom: previousRestore, ...value } = publicStrategy(record);
  return { ...value, ...settings, at: new Date().toISOString(), revision: currentRevision(record) + 1,
    ...(restoredFrom == null ? {} : { restoredFrom }), _history: kept };
}
// Queue same-account writes within an isolate to reduce contention. The
// conditional Blob write also rejects collisions across isolates.
const writes = new Map();
async function serialWrite(key, fn) {
  const settled = writes.get(key) || Promise.resolve();
  const next = settled.then(fn), done = next.catch(() => {});
  writes.set(key, done);
  try { return await next; }
  finally { if (writes.get(key) === done) writes.delete(key); }
}
const writeResponse = (cur) => ({ strategies: (cur.strategies || []).map(publicStrategy), opts: cur.opts || [] });

async function handle(req, res, d = {}) {
  const env = d.env || process.env; res.setHeader('Cache-Control', 'private, no-store');
  if (!env.BLOB_READ_WRITE_TOKEN && !d.store) return res.status(503).json({ error: 'storage not set up' });
  const deps = d.deps || S.defaultDeps(env), store = d.store || blobStore(env,d);
  try {
    if (req.method !== 'GET' && req.method !== 'POST') return res.status(405).json({ error: 'GET or POST' });
    if (req.method === 'POST' && !S.sameOrigin(req)) return res.status(403).json({ error: 'not allowed' });
    let b={};
    if(req.method==='POST'){ try { b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}; } catch (e) { return res.status(400).json({ error: 'bad JSON' }); } }
    if (!b || typeof b !== 'object' || Array.isArray(b)) return res.status(400).json({ error: 'bad JSON' });
    const publication=require('./_pine-publications');
    if(b.action==='pinePublicationRead')return await publication.read(b,env,store,res);
    const acct = d.account !== undefined ? d.account : await S.fromRequest(req, env, deps);
    if (!acct) return res.status(401).json({ error: 'sign in first' });
    // a member the owner switched the companion on for (perms.ai, 25 Dec 2026): questions only, counted per day; nothing else in this file is theirs
    if (!ALLOWED.has(acct.u) && acct.perms && acct.perms.ai === true && req.method === 'POST' && b.action === 'hyperionPlan') {
      if (b.allowHostedChat !== true) return res.status(400).json({ error: 'Turn on “Let the desk’s free AI answer what I can’t” first.' });
      const T = require('./ai-tools.js'); if (typeof b.prompt !== 'string' || !b.prompt.trim() || b.prompt.length > 2000) return res.status(400).json({ error: 'Enter a request of up to 2000 characters.' });
      if (!await T.spend(acct, d)) return res.status(429).json({ error: 'Today’s AI questions are used up. They come back at midnight UTC.' });
      try {
        const p = await require('./_hyperion').plan(b.prompt, env, { ...d, saturnStrictOrigin: true, privateChat: true, talk: { turns: [], now: typeof b.now === 'string' ? b.now : '', aloud: b.aloud === true }, deskContext: d.deskContext || (() => require('./desk-chat').context(env, d.fetch || fetch, {}, Date.now())) }, undefined, acct);
        const actions = (p.actions || []).filter((x) => x.type === 'page' && x.route !== '/tester');
        return res.status(200).json({ actions, reply: p.reply || (actions.length ? undefined : 'I can’t do that one from here. Ask me about a market, a release or how something works.'), source: p.source, ...(p.grounded ? { grounded: true } : {}) });
      } catch (e) { return res.status([400, 422, 429, 503].includes(e.status) ? e.status : 503).json({ error: e.message }); }
    }
    if (!ALLOWED.has(acct.u)) return res.status(404).json({ error: 'not found' });
    if(req.query?.dev==='nemotron'||b.action==='nemotronDev')
      return await require('./_nemotron-dashboard').handle(req,res,acct,b,env,d);
    const u = acct.u;
    const privateFree=env.TESTER_AI_PRIVATE_FREE==='openrouter'&&require('./_hosted-ai-policy').privateQuotaAccount(acct);
    const strict=!!req.headers?.host&&req.headers.origin==='https://'+req.headers.host;
    if(privateFree&&['aiCode','aiRunReview','draft'].includes(b.action)&&!strict)
      return res.status(403).json({error:'Same-origin access required.'});
    const read = async () => (await store.get(u)) || { strategies: [] };
    if (req.method === 'GET') {
      const cur=await read();
      return res.status(200).json({
      ...writeResponse(cur), privateFreeSource:privateFree, pine:(cur.pine||[]).map(publicStrategy), draftEnabled: require('./_tester-draft.js').enabled(env,acct), aiCodeEnabled: require('./_tester-code.js').enabled(env,acct),
    });
    }
    if(['pinePublish','pinePublications','pineUnpublish'].includes(b.action))
      return await publication.ownerAction(b,env,u,store,serialWrite,res);
    if (typeof b.action==='string' && b.action.startsWith('companion')) {
      try { return res.status(200).json(await require('./_companion-library').service(acct,b,env,d)); }
      catch(e){return res.status([400,403,404,409,413,503].includes(e.status)?e.status:503).json({error:e.status?e.message:'Companion storage unavailable'});}
    }
    // Atassa reuses the existing ICT connector's schema validation, rate limits,
    // permission rechecks, apply allowlist and guarded PR workflow. Session identity only.
    if(b.action==='atassaTools'||b.action==='atassaTool'){
      if(u!=='fred')return res.status(404).json({error:'not found'});
      const result=await require('./_atassa-ict').run(acct,b,req.headers?.host,env);
      return res.status(result.status).json(result.body);
    }
    // Companions are private to their authenticated account; no client identity accepted.
    if (typeof b.action === 'string' && b.action.startsWith('hyperion')) {
      const H = require('./_hyperion');
      if (!H.authorize(acct)) return res.status(404).json({error:'not found'});
      const empty = () => ({revision:0, actions:[], history:[]});
      if (b.action === 'hyperionRead') return res.status(200).json((await read()).hyperion || empty());
      if (b.action === 'hyperionPlan') {
        try {
          const {host,origin}=req.headers||{};
          const saturnStrictOrigin=req.method==='POST'&&typeof host==='string'&&host.length>0&&origin==='https://'+host;
          const talk=b.talk===true?{turns:b.turns,now:b.now,aloud:b.aloud===true}:null;
          if(talk&&!talk.aloud&&acct.u==='owner'&&(b.replyLength==='short'||b.replyLength==='detailed'))
            talk.replyLength=b.replyLength;
          return res.status(200).json(await H.plan(b.prompt,env,{...d,saturnStrictOrigin,privateChat:privateFree&&b.allowHostedChat===true,talk,deskContext:d.deskContext||(()=>require('./desk-chat').context(env,d.fetch||fetch,{},Date.now()))},undefined,acct));
        } catch (e) { return res.status([400,422,429,503].includes(e.status)?e.status:400).json({error:e.message}); }
      }
      if (!['hyperionSave','hyperionUndo'].includes(b.action)) return res.status(400).json({error:'Unsupported Hyperion action'});
      if (!Number.isSafeInteger(b.expectedRevision) || b.expectedRevision < 0) return res.status(400).json({error:'Invalid revision'});
      let actions;
      if (b.action === 'hyperionSave') {
        try {
          actions = H.validatePlan(b.actions);
          if (actions.some(a => !['chart','focus','note','riskWidget'].includes(a.type))) throw Error('Only reversible workspace settings can be saved');
        } catch (e) { return res.status(400).json({error:e.message}); }
      }
      return await serialWrite(u, async () => {
        const cur = await read(), old = cur.hyperion || empty();
        if (old.revision !== b.expectedRevision) return res.status(409).json({error:'Workspace changed; reload first'});
        const history = Array.isArray(old.history) ? old.history : [];
        if (b.action === 'hyperionUndo' && !history.length) return res.status(400).json({error:'No previous workspace'});
        const next = {revision:old.revision+1,
          actions:b.action==='hyperionUndo'?history[0].actions:actions,
          history:b.action==='hyperionUndo'?history.slice(1):[{actions:old.actions,revision:old.revision},...history].slice(0,10)};
        if (byteSize(next)>128*1024) return res.status(400).json({error:'Workspace too large'});
        await store.put(u,{...cur,hyperion:next},cur);
        return res.status(200).json(next);
      });
    }
    // Pine source and bounded timeframe choices are private to the account. Only static declarations are read; source is never executed.
    if (b.action === 'pineList' || b.action === 'pineHistory' || b.action === 'pineSave') {
      const index = (records) => records.map(({id,name,at,revision,spec}) => ({id,name,at,revision,kind:/\bstrategy\s*\(/.test(spec?.source||'')?'strategy':'script'}));
      if (b.action !== 'pineSave') {
        const records = (await read()).pine || [];
        if (b.action === 'pineList') return res.status(200).json({scripts:index(records)});
        const item = records.find(v=>v.id===b.id);
        if (!item) return res.status(404).json({error:'Pine script not found.'});
        return res.status(200).json({revisions:[snapshot(item), ...archiveOf(item)]});
      }
      const name=cleanName(b.name), spec={source:b.source};
      if (!name || typeof b.source!=='string' || !b.source.trim())
        return res.status(400).json({error:'Enter a name and Pine source.'});
      const tooLarge={error:'Pine source exceeds the 96 KiB saved size after JSON encoding. Download the full source or save it on this device.'};
      // Bound before parsing source for saved timeframe declarations.
      if(b.source.length>MAX_SPEC_BYTES||byteSize(spec)>MAX_SPEC_BYTES)
        return res.status(400).json(tooLarge);
      if(b.timeframeInputs!==undefined){
        const raw=b.timeframeInputs;
        if(!raw||typeof raw!=='object'||Array.isArray(raw))
          return res.status(400).json({error:'Invalid Pine timeframe choices.'});
        const keys=Object.keys(raw);
        if(keys.length>40||keys.some(k=>k.length>100||typeof raw[k]!=='string'||raw[k].length>12))
          return res.status(400).json({error:'Invalid Pine timeframe choices.'});
        if(keys.length){
          try{
            const options=new Map(require('../assets/astraea-htf.js').inputTimeframes(b.source).map(x=>[x.name,x.options]));
            if(keys.some(k=>!options.get(k)?.includes(raw[k])))throw Error('Invalid choice');
            spec.timeframeInputs=Object.fromEntries(keys.map(k=>[k,raw[k]]));
          }catch(e){return res.status(400).json({error:'Pine timeframe choices must match valid declarations in this source.'});}
        }
      }
      // the member's own values for the script's other settings: plain values only, matched to the declarations when it runs
      if(b.inputs!==undefined){
        const raw=b.inputs,plain=v=>typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v)||typeof v==='string'&&v.length<=256;
        if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length>100||Object.entries(raw).some(([k,v])=>!k||k.length>100||k==='__proto__'||!plain(v)))
          return res.status(400).json({error:'Invalid Pine script settings.'});
        if(Object.keys(raw).length)spec.inputs={...raw};
      }
      if (byteSize(spec)>MAX_SPEC_BYTES)
        return res.status(400).json(tooLarge);
      return await serialWrite(u, async () => {
        const cur=await read(), records=(cur.pine||[]).slice();
        let item;
        if (b.id===undefined && b.expectedRevision===undefined) {
          if (records.length>=20) return res.status(400).json({error:'20 scripts saved. Add a version to an existing script.'});
          item={id:newId(),name,spec,revision:1,at:new Date().toISOString()};
          records.push(item);
        } else {
          const i=records.findIndex(v=>v.id===b.id);
          if(i<0) return res.status(404).json({error:'Pine script not found.'});
          if(b.expectedRevision!==currentRevision(records[i]))
            return res.status(409).json({error:'Another edit was saved. Download your changes before reopening the latest version.'});
          item=nextStrategy(records[i],{name,spec});
          records[i]=item;
        }
        await store.put(u,{...cur,pine:records,at:item.at},cur);
        return res.status(200).json({id:item.id,scripts:index(records),revisions:[snapshot(item),...archiveOf(item)]});
      });
    }
    if (b.action === 'ticks') {
      try {
        const data=await require('./ctrader-link.js').testerTicks(env,u,b.symbol,b.from);
        return res.status(data.error?422:200).json(data);
      } catch { return res.status(422).json({error:'No complete quote window. Check the link, symbol and UTC date, then retry.'}); }
    }
    if (['aiKeysList','aiKeySave','aiKeyDelete'].includes(b.action))
      return await require('./_tester-key-vault.js').handle(req,res,env,acct,b,d);
    if (b.action === 'aiUsage') return res.status(200).json(await require('./_tester-usage.js').usage(env,{...d,verifiedQuotaAccount:acct}));
    if (b.action === 'aiProviderReadiness') return await require('./_tester-provider-readiness.js').handle(req,res,env,acct,d);
    if (b.action === 'aiStatus') {
      const providers=require('./_tester-providers.js');
      const sourceRepairProvider=require('./_tester-code.js').repairProvider(env,d.creditFence,acct);
      return res.status(200).json({providers:providers.diagnostics(env,acct),sourceRepairConfigured:sourceRepairProvider!==null,sourceRepairProvider,networkChecked:false});
    }
    if (b.action === 'aiRunReview') return await require('./_tester-run-review.js').review(b,env,res,{...d,verifiedQuotaAccount:acct});
    if (b.action === 'aiCode') {
      if(Object.hasOwn(b,'chartRepairProvider')||Object.hasOwn(b,'keySlot')||Object.hasOwn(b,'keyRevision')||Object.hasOwn(b,'usePersonalKey')||Object.hasOwn(b,'acceptProviderCharges')||Object.hasOwn(b,'keyMode')||Object.hasOwn(b,'keyModel')){
        const {host,origin}=req.headers||{};
        if(req.method!=='POST'||typeof host!=='string'||!host||origin!=='https://'+host)return res.status(403).json({error:'not allowed'});
      }
      return await require('./_tester-code.js').code(b,env,res,{...d,verifiedQuotaAccount:acct});
    }
    if (b.action === 'draft') return await require('./_tester-draft.js').draft(b.prompt, env, res, {...d,verifiedQuotaAccount:acct});
    if (b.action === 'history') {
      const record = ((await read()).strategies || []).find((x) => x.id === String(b.id));
      if (!record) return res.status(404).json({ error: 'no such strategy' });
      return res.status(200).json({ id: record.id, revision: currentRevision(record),
        revisions: [snapshot(record), ...archiveOf(record)] });
    }
    const strategyWrite = ['delete', 'save', 'restore'].includes(b.action);
    if (!strategyWrite && b.action !== 'saveOpt' && b.action !== 'deleteOpt')
      return res.status(400).json({ error: 'action is save, delete, history, restore, saveOpt or deleteOpt' });
    const guarded = strategyWrite && Object.prototype.hasOwnProperty.call(b, 'expectedRevision');
    if (guarded && !(Number.isSafeInteger(b.expectedRevision) && b.expectedRevision >= 1))
      return res.status(400).json({ error: 'invalid expected revision' });
    if (b.action === 'restore' && !(Number.isSafeInteger(b.revision) && b.revision >= 1))
      return res.status(400).json({ error: 'invalid revision' });
    return await serialWrite(u, async () => {
      const cur = await read(), list = (cur.strategies || []).slice(), opts = (cur.opts || []).slice();
      const i = b.id == null ? -1 : list.findIndex((x) => x.id === String(b.id));
      if (strategyWrite && (b.action !== 'save' || guarded || b.id) && i < 0)
        return res.status(404).json({ error: 'no such strategy' });
      if (guarded && currentRevision(list[i]) !== b.expectedRevision)
        return res.status(409).json({ error: 'strategy changed: reload before saving', revision: currentRevision(list[i]) });
      if (b.action === 'delete') list.splice(i, 1);
      else if (b.action === 'save') {
        if (b.spec && b.spec.rule==='py' && typeof b.spec.py==='string' && b.spec.py.length>20000)
          return res.status(400).json({error:'Python source exceeds 20,000 characters. Nothing was saved.'});
        const spec = cleanSpec(b.spec), name = cleanName(b.name);
        if (!spec) return res.status(400).json({ error: 'no settings to save' });
        if (byteSize(spec) > MAX_SPEC_BYTES) return res.status(400).json({ error: 'strategy settings are too large' });
        if (!name) return res.status(400).json({ error: 'give it a name' });
        if (i >= 0) list[i] = nextStrategy(list[i], { name, spec });
        else {
          if (list.length >= MAX) return res.status(400).json({ error: `${MAX} strategies at most: delete one first` });
          list.push({ id: newId(), name, spec, at: new Date().toISOString(), revision: 1 });
        }
      } else if (b.action === 'restore') {
        const record = list[i], chosen = b.revision === currentRevision(record) ? snapshot(record) :
          archiveOf(record).find((item) => item.revision === b.revision);
        if (!chosen) return res.status(404).json({ error: 'no such revision' });
        const spec = cleanSpec(chosen.spec), name = cleanName(chosen.name);
        if (!spec || !name || byteSize(spec) > MAX_SPEC_BYTES)
          return res.status(400).json({ error: 'this version cannot be restored' });
        list[i] = nextStrategy(record, { name, spec }, chosen.revision);
      } else if (b.action === 'saveOpt') {
        const o = cleanOpt(b.opt), name = cleanName(b.name); if (!o) return res.status(400).json({ error: 'no results to save' }); if (!name) return res.status(400).json({ error: 'give it a name' });
        if (opts.length >= MAX_OPT) return res.status(400).json({ error: `${MAX_OPT} saved optimisations at most: delete one first` });
        opts.push({ id: newId(), name, at: new Date().toISOString(), ...o });
      } else if (b.action === 'deleteOpt') {
        const at = opts.findIndex((x) => x.id === String(b.id));
        if (at < 0) return res.status(404).json({ error: 'no such result' });
        opts.splice(at, 1);
      }
      const next = { ...cur, strategies: list, opts, at: new Date().toISOString() };
      await store.put(u, next, cur);
      return res.status(200).json(writeResponse(next));
    });
  } catch (e) {
    if (e.status === 409) return res.status(409).json({ error: 'strategy list changed: reload before saving' });
    return res.status(e.status === 503 ? 503 : 500).json({ error: 'tester storage unavailable' });
  }
}

module.exports = (req, res) => handle(req, res);
module.exports.handle = handle;
module.exports.cleanSpec = cleanSpec;
module.exports.ALLOWED = ALLOWED;
