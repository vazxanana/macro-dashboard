// Web Push without a package (24 Dec 2026): the message encryption of RFC 8291 (aes128gcm) and the VAPID signature of RFC 8292, with
// the platform's own crypto. tests/push.test.mjs checks it against the example printed in RFC 8291.
'use strict';
const C = () => globalThis.crypto.subtle, enc = new TextEncoder();
const b64 = (b) => Buffer.from(b).toString('base64url'), un = (s) => new Uint8Array(Buffer.from(String(s), 'base64url'));
const cat = (...a) => new Uint8Array(Buffer.concat(a.map((x) => Buffer.from(x))));
const hmac = async (key, data) => new Uint8Array(await C().sign('HMAC', await C().importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), data));
const EC = { name: 'ECDH', namedCurve: 'P-256' }, SIG = { name: 'ECDSA', namedCurve: 'P-256' };

// `use` (tests only): { keys, salt }
async function encrypt(sub, text, use = {}) {
  const ua = un(sub.p256dh), auth = un(sub.auth), keys = use.keys || await C().generateKey(EC, true, ['deriveBits']), salt = use.salt || globalThis.crypto.getRandomValues(new Uint8Array(16));
  const mine = new Uint8Array(await C().exportKey('raw', keys.publicKey));
  const shared = new Uint8Array(await C().deriveBits({ name: 'ECDH', public: await C().importKey('raw', ua, EC, false, []) }, keys.privateKey, 256));
  const ikm = await hmac(await hmac(auth, shared), cat(enc.encode('WebPush: info\0'), ua, mine, [1])), prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, cat(enc.encode('Content-Encoding: aes128gcm\0'), [1]))).slice(0, 16), iv = (await hmac(prk, cat(enc.encode('Content-Encoding: nonce\0'), [1]))).slice(0, 12);
  const body = new Uint8Array(await C().encrypt({ name: 'AES-GCM', iv }, await C().importKey('raw', cek, 'AES-GCM', false, ['encrypt']), cat(enc.encode(text), [2])));
  return cat(salt, [0, 0, 16, 0], [mine.length], mine, body);   // record size 4096
}
// a new key pair for this site: { pub (what the browser is given), jwk (kept sealed) }
async function newKeys() { const k = await C().generateKey(SIG, true, ['sign', 'verify']); return { pub: b64(await C().exportKey('raw', k.publicKey)), jwk: await C().exportKey('jwk', k.privateKey) }; }
async function vapid(endpoint, keys, now) {
  const head = b64(enc.encode('{"typ":"JWT","alg":"ES256"}')), body = b64(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: 'https://aureumdesk.co.uk' })));
  const k = await C().importKey('jwk', keys.jwk, SIG, false, ['sign']);
  return `vapid t=${head}.${body}.${b64(await C().sign({ name: 'ECDSA', hash: 'SHA-256' }, k, enc.encode(head + '.' + body)))}, k=${keys.pub}`;
}
// only the browsers' own push services: an address a page sends in is never fetched otherwise
const HOSTS = /^(?:fcm\.googleapis\.com|web\.push\.apple\.com|(?:[a-z0-9-]+\.)*push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)+notify\.windows\.com)$/;
function goodSub(s) {
  try {
    const u = new URL(s.endpoint); if (u.protocol !== 'https:' || u.port || u.username || !HOSTS.test(u.hostname) || s.endpoint.length > 1000) return null;
    const p = un(s.keys.p256dh), a = un(s.keys.auth); return p.length === 65 && p[0] === 4 && a.length === 16 ? { endpoint: u.href, p256dh: b64(p), auth: b64(a) } : null;
  } catch (e) { return null; }
}
// 'sent' | 'gone' (the browser dropped it) | 'failed'
async function send(sub, msg, keys, { now = Date.now(), fetch: F = fetch, ttl = 3600, urgent = false } = {}) {
  try {
    const r = await F(sub.endpoint, { method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(8000), body: await encrypt(sub, JSON.stringify(msg)),
      headers: { Authorization: await vapid(sub.endpoint, keys, now), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(ttl), Urgency: urgent ? 'high' : 'normal' } });
    return r.status === 404 || r.status === 410 ? 'gone' : r.status >= 200 && r.status < 300 ? 'sent' : 'failed';
  } catch (e) { return 'failed'; }
}
module.exports = { encrypt, newKeys, vapid, goodSub, send };
