// The files the Worker bundles (cloudflare/src/bundled.mjs): the two bridge downloads, which api/bridge.js reads from disk on Node. Offline: bundled.mjs and wrangler.jsonc are read as
// text (their imports are text modules only wrangler can load); the reader and both hooks run here on the same files.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Module, { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
// api/bridge.js loads the Blob client when it is required and CI installs no package: a stand-in (no Blob file is read here)
const origLoad = Module._load;
Module._load = function (r, ...rest) { return r === '@vercel/blob' ? { list: async () => ({ blobs: [], hasMore: false }) } : origLoad.call(this, r, ...rest); };
const bridge = require('../api/bridge.js');
Module._load = origLoad;
const S = require('../api/_session.js');
const A = require('../api/_accounts.js');
const src = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

// cloudflare/src/bundled.mjs as written: its imports (repository paths) and its two maps
const BUNDLED = src('cloudflare/src/bundled.mjs');
const IMPORTS = [...BUNDLED.matchAll(/^import\s+(?:(\w+)|\{\s*([\w\s,]+?)\s*\})\s+from\s+'([^']+)';/gm)].map((m) => ({ name: m[1] || null, named: m[2] || null, spec: m[3], file: path.posix.normalize(path.posix.join('cloudflare/src', m[3])) }));
const mapOf = (name) => Object.fromEntries([...((new RegExp(`export const ${name} = \\{([\\s\\S]*?)\\};`).exec(BUNDLED) || [])[1] || '').matchAll(/'([^']+)':\s*(\w+)/g)].map((m) => [m[1], m[2]]));
// wrangler.jsonc without its comments and trailing commas (strings kept)
function jsonc(text) {
  let out = '', i = 0, inStr = false;
  while (i < text.length) {
    const c = text[i];
    if (inStr) { out += c; if (c === '\\') { out += text[i + 1]; i += 2; continue; } if (c === '"') inStr = false; i++; continue; }
    if (c === '"') { inStr = true; out += c; i++; continue; }
    if (c === '/' && text[i + 1] === '/') { while (i < text.length && text[i] !== '\n') i++; continue; }
    if (c === '/' && text[i + 1] === '*') { const j = text.indexOf('*/', i + 2); i = j < 0 ? text.length : j + 2; continue; }
    out += c; i++;
  }
  return JSON.parse(out.replace(/,(\s*[}\]])/g, '$1'));
}
const CFG = jsonc(src('cloudflare/wrangler.jsonc'));
// wrangler turns a `rules` glob into a pattern the import path must match: glob-to-regexp 0.4.1 with its default options
// (these characters escaped, any run of * = anything, / included)
const globRe = (g) => new RegExp(`^${g.replace(/[/$^+.()=!|?[\]{},]/g, '\\$&').replace(/\*+/g, '.*')}$`);
const textModule = (spec) => (CFG.rules || []).some((r) => r.type === 'Text' && r.globs.some((g) => globRe(g).test(spec)));

// every disk read (sync) made while fn runs, as repository paths
async function diskReads(fn) {
  const seen = [], orig = { readFileSync: fs.readFileSync, statSync: fs.statSync, existsSync: fs.existsSync };
  for (const k of Object.keys(orig)) fs[k] = function (p, ...rest) { seen.push(path.relative(ROOT, String(p)).split(path.sep).join('/')); return orig[k].call(this, p, ...rest); };
  try { await fn(); } finally { Object.assign(fs, orig); }
  return seen;
}
test('cloudflare bundle: the two bridge files are bundled as text modules, under their own paths', () => {
  const B = mapOf('BRIDGE_TEXTS');
  assert.deepEqual(Object.keys(B).sort(), ['ctrader/CouncilBridge.cs', 'mt5/CouncilBridge.mq5']);
  for (const [file, name] of Object.entries(B)) {
    const i = IMPORTS.find((x) => x.name === name); assert.ok(i, `${file} is imported`); assert.equal(i.file, file);
    assert.ok(textModule(i.spec), `${i.spec} is a text module in wrangler.jsonc`); assert.ok(fs.existsSync(path.join(ROOT, file)));
  }
  assert.ok(IMPORTS.some((i) => i.name === 'bridge' && i.file === 'api/bridge.js'));
  assert.match(BUNDLED, /^bridge\.useFiles\(BRIDGE_TEXTS\);$/m);
});

test('cloudflare bundle: the bridge download serves the bundled text behind the same owner check; without the hook it reads the disk', async () => {
  const keep = process.env.SESSION_SECRET; process.env.SESSION_SECRET = 'test-only-'.repeat(4);
  const tok = S.issue(process.env, 'owner', A.OWNER_HASH, S.account('owner')), cookie = `${S.COOKIE}=${encodeURIComponent(tok)}`;
  const call = async (body, headers = { cookie }) => {
    const out = { headers: {} }, res = { setHeader(k, v) { out.headers[k.toLowerCase()] = v; return res; }, status(c) { out.code = c; return res; }, json(b) { out.body = b; return res; }, send(x) { out.text = x; return res; } };
    await bridge({ method: 'POST', headers, body }, res); return out;
  };
  try {
    bridge.useFiles(null);
    const disk = await call({ file: 'mt5' }); assert.equal(disk.code, 200); assert.equal(disk.text, src('mt5/CouncilBridge.mq5'));
    bridge.useFiles({ 'mt5/CouncilBridge.mq5': 'bundled mt5 text', 'ctrader/CouncilBridge.cs': 'bundled cs text' });
    let r;
    const reads = await diskReads(async () => { r = await call({ file: 'mt5' }); });
    assert.equal(r.code, 200); assert.equal(r.text, 'bundled mt5 text'); assert.match(r.headers['content-type'], /^text\/plain/);
    assert.ok(!reads.some((f) => /CouncilBridge/.test(f)), 'not read from disk');
    assert.equal((await call({ file: 'ctrader' })).text, 'bundled cs text');
    // the owner check is unchanged: signed out nothing, a wrong file name nothing
    const out = await call({ file: 'mt5' }, {}); assert.equal(out.code, 403); assert.equal(out.text, undefined);
    assert.equal((await call({ file: 'nope' })).code, 400);
    // a file the host did not bundle is "missing from the deployment", as on Node when the file is not shipped
    bridge.useFiles({ 'mt5/CouncilBridge.mq5': 'only this one' });
    const miss = await call({ file: 'ctrader' }); assert.equal(miss.code, 500); assert.equal(miss.body.error, 'file missing from the deployment');
    assert.throws(() => bridge.useFiles([]), TypeError); assert.throws(() => bridge.useFiles('text'), TypeError);
  } finally { bridge.useFiles(null); if (keep === undefined) delete process.env.SESSION_SECRET; else process.env.SESSION_SECRET = keep; }
});

test('cloudflare config: the two custom domains are recorded, workers.dev stays on, no vars', () => {
  const routes = CFG.routes || [];
  for (const host of ['aureumdesk.co.uk', 'www.aureumdesk.co.uk']) assert.ok(routes.some((r) => r.pattern === host && r.custom_domain === true), `${host} is a custom domain`);
  assert.ok(routes.every((r) => r.custom_domain === true && !/[*/]/.test(r.pattern)), 'whole hostnames only, no zone route patterns');
  assert.equal(CFG.workers_dev, true);
  assert.equal(CFG.vars, undefined);
});
