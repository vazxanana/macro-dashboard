// How a password is stored and checked (22 Dec 2026). A new or changed password is kept as
//   s1$<salt>$<scrypt(password, salt)>          (its own 16-byte salt; N 16384, r 8, p 1; 32 bytes, base64url)
// Records from before that day hold a 64-digit hex digest; they keep working until their password is changed.
// Files starting with "_" under api/ are modules, not endpoints.
'use strict';
const crypto = require('node:crypto');
const COST = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, MIN = 10, MAX = 200;
const HEX = /^[0-9a-f]{64}$/, S1 = /^s1\$([A-Za-z0-9_-]{22})\$([A-Za-z0-9_-]{43})$/;
const isHash = (h) => typeof h === 'string' && (HEX.test(h) || S1.test(h));
const isOld = (h) => typeof h === 'string' && HEX.test(h);
const derive = (pw, salt) => crypto.scryptSync(String(pw), salt, 32, COST);
function make(pw) { const salt = crypto.randomBytes(16); return `s1$${salt.toString('base64url')}$${derive(pw, salt).toString('base64url')}`; }
const NONE = Buffer.alloc(16, 7);
// true when `pw` is the password of `stored`. One derivation runs whatever is stored (nothing, an old record, a new one), so the
// time an answer takes does not tell which accounts exist.
function check(pw, stored) {
  const ok = typeof pw === 'string' && pw.length > 0 && pw.length <= MAX, m = S1.exec(String(stored || ''));
  const got = derive(ok ? pw : '', m ? Buffer.from(m[1], 'base64url') : NONE);
  if (!ok) return false;
  if (m) return crypto.timingSafeEqual(got, Buffer.from(m[2], 'base64url'));
  if (!isOld(stored)) return false;
  return crypto.timingSafeEqual(crypto.createHash('sha256').update(pw, 'utf8').digest(), Buffer.from(stored, 'hex'));
}
// why a new password is refused, or null. `names` = the account's own username and name
const COMMON = /^(?:password|passw0rd|qwerty(?:uiop)?|letmein|welcome|iloveyou|admin|trading|aureum(?:desk)?|abc)[\d!@#$%^&*._-]*$/i;
function refuse(pw, names = []) {
  if (typeof pw !== 'string' || pw.length < MIN) return `Use a password of at least ${MIN} characters.`;
  if (pw.length > MAX) return `Use a password of up to ${MAX} characters.`;
  const p = pw.toLowerCase();
  if (new Set(p).size < 4 || COMMON.test(p) || '01234567890123456789'.includes(p) || '98765432109876543210'.includes(p)) return 'That password is too easy to guess. Choose another.';
  if (names.some((n) => { const x = String(n || '').toLowerCase(); return x.length >= 3 && p.replace(/[^a-z]+$/, '').replace(/^[^a-z]+/, '') === x; })) return 'Do not use your own name as the password.';
  return null;
}
module.exports = { make, check, refuse, isHash, isOld, MIN, MAX };
