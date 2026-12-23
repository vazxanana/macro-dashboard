import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readBody, MAX_BODY_BYTES } from '../cloudflare/src/request-body.mjs';
import { run } from '../cloudflare/src/adapter.mjs';
import { headersFor } from '../cloudflare/src/routes.mjs';

const origin = 'https://aureumdesk.co.uk';
const post = (body, headers = {}) => new Request(origin + '/api/profile', { method: 'POST', body, headers, duplex: 'half' });

test('body reader accepts the exact byte limit and preserves UTF-8 and binary data', async () => {
  assert.equal(MAX_BODY_BYTES, 8 * 1024 * 1024);
  assert.equal((await readBody(post('é'), 2)).toString(), 'é');
  assert.deepEqual(await readBody(post(new Uint8Array([0, 255, 1])), 3), Buffer.from([0, 255, 1]));
  assert.equal((await readBody(post('x'.repeat(MAX_BODY_BYTES)))).length, MAX_BODY_BYTES);
  assert.equal((await readBody(new Request(origin))).length, 0);
});

test('declared oversized bodies are cancelled before their first read', async () => {
  let pulled = 0, cancelled = false;
  const body = new ReadableStream({ pull() { pulled++; }, cancel() { cancelled = true; } }, { highWaterMark: 0 });
  await assert.rejects(readBody(post(body, { 'content-length': String(MAX_BODY_BYTES + 1) })), { status: 413 });
  assert.equal(pulled, 0);
  assert.equal(cancelled, true);
});

test('chunked and underreported bodies stop at the limit and cancel the remaining upload', async () => {
  for (const headers of [{}, { 'content-length': '1' }]) {
    let pulls = 0, cancelled = false;
    const body = new ReadableStream({
      pull(controller) { pulls++; controller.enqueue(new Uint8Array(3)); },
      cancel() { cancelled = true; }
    }, { highWaterMark: 0 });
    await assert.rejects(readBody(post(body, headers), 4), { status: 413 });
    assert.equal(pulls, 2);
    assert.equal(cancelled, true);
  }
  await assert.rejects(readBody(post('éé'), 3), { status: 413 });
});

test('adapter rejects oversized requests without calling the handler; normal profile payloads still parse', async () => {
  let called = 0;
  const handler = (req, res) => { called++; res.json({ length: req.body.photo.length }); };
  const oversized = await run(handler, post('x'.repeat(MAX_BODY_BYTES + 1)), new URL(origin + '/api/profile'));
  assert.equal(oversized.status, 413);
  assert.deepEqual(await oversized.json(), { error: 'Request body too large' });
  assert.equal(called, 0);
  const valid = await run(handler, post(JSON.stringify({ photo: 'x'.repeat(160000) }), { 'content-type': 'application/json' }), new URL(origin + '/api/profile'));
  assert.deepEqual(await valid.json(), { length: 160000 });
  assert.equal(called, 1);
});

test('body stream failures release their reader', async () => {
  const body = new ReadableStream({ pull(controller) { controller.error(new Error('upload interrupted')); } });
  await assert.rejects(readBody(post(body)), /upload interrupted/);
  assert.equal(body.locked, false);
});

const src = fs.readFileSync(new URL('../cloudflare/src/worker.mjs', import.meta.url), 'utf8');
const security = headersFor(JSON.parse(fs.readFileSync(new URL('../vercel.json', import.meta.url), 'utf8')).headers, new URL(origin));
const wrapper = src.slice(src.indexOf('export async function handle('), src.indexOf('\nexport default {')).replace('export ', '');
const wrap = (dispatch) => new Function('dispatch', 'SECURITY', 'console', 'return (' + wrapper + ')')(dispatch, security, { error() {} });

test('worker includes early rejections in the security boundary without changing status, body or cache policy', async () => {
  for (const status of [200, 302, 400, 401, 403, 404, 405, 413, 426, 503]) {
    const handle = wrap(async () => new Response('same body', { status, headers: { 'cache-control': 'private, no-store', 'set-cookie': 'session=fake; HttpOnly; Secure', location: '/pro' } }));
    const response = await handle(new Request(origin), {}, {});
    assert.equal(response.status, status);
    assert.equal(await response.text(), 'same body');
    for (const [key, value] of Object.entries(security)) if (key.toLowerCase() !== 'cache-control') assert.equal(response.headers.get(key), value);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.equal(response.headers.get('set-cookie'), 'session=fake; HttpOnly; Secure');
    assert.equal(response.headers.get('location'), '/pro');
  }
  const plain = await wrap(async () => new Response('plain'))(new Request(origin), {}, {});
  assert.equal(plain.headers.get('cache-control'), null);
});

test('worker returns a generic secured non-cacheable response on unexpected failure', async () => {
  const response = await wrap(async () => { throw new Error('private token value'); })(new Request(origin), {}, {});
  assert.equal(response.status, 500);
  assert.deepEqual(await response.json(), { error: 'Server error' });
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
});

test('worker preserves streaming responses and WebSocket upgrades', async () => {
  let controller;
  const stream = new ReadableStream({ start(c) { controller = c; } });
  const response = await wrap(async () => new Response(stream, { headers: { 'content-type': 'text/event-stream' } }))(new Request(origin), {}, {});
  controller.enqueue(new TextEncoder().encode('data: hello\n\n'));
  controller.close();
  assert.equal(await response.text(), 'data: hello\n\n');
  const upgrade = { status: 101, webSocket: {} };
  assert.equal(await wrap(async () => upgrade)(new Request(origin), {}, {}), upgrade);
  for (const status of [204, 304]) assert.equal((await wrap(async () => new Response(null, { status }))(new Request(origin), {}, {})).status, status);
});

test('battle inbox bounds actual bytes before parsing or contacting the room', async () => {
  const fn = src.slice(src.indexOf('async function battleInbox('), src.indexOf('\nasync function dispatch('));
  let forwarded = false;
  const inbox = new Function('readBody', 'battleTickets', 'return (' + fn + ')')(readBody, { readTicket: () => ({ u: 'test', kind: 'box' }) });
  const env = { BATTLE: { idFromName: () => 'inbox', get: () => ({ fetch: () => { forwarded = true; return Response.json({ ok: true }); } }) } };
  const response = await inbox(post('x'.repeat(4097)), env, new URL(origin + '/api/battle-inbox'));
  assert.equal(response.status, 413);
  assert.equal(forwarded, false);
  const valid = await inbox(post(JSON.stringify({ t: 'fake', op: 'list' })), env, new URL(origin + '/api/battle-inbox'));
  assert.equal(valid.status, 200);
  assert.equal(forwarded, true);
});

test('the page made for other websites keeps no frame rule; every other answer gets it back', async () => {
  const make = (csp) => async () => new Response('x', { headers: csp ? { 'content-security-policy': csp } : {} });
  assert.equal((await wrap(make("default-src 'self'; frame-ancestors *"))(new Request(origin), {}, {})).headers.get('x-frame-options'), null);
  for (const csp of ["frame-ancestors 'self'", '']) assert.equal((await wrap(make(csp))(new Request(origin), {}, {})).headers.get('x-frame-options'), 'SAMEORIGIN');
});
