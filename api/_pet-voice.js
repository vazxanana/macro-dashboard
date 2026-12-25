// The pet's studio voice (25 Dec 2026, owner: "use eleven labs plugin"): one spoken sentence of a live talk -> sound, from the owner's own ElevenLabs plan.
// Only the owner, Fred and Macro. Off until PET_VOICE_KEY and PET_VOICE_MODEL are set on the site; the page then goes back to the device's own voice, as it
// does on any refusal here. Characters are booked BEFORE the call, for the day and for the month, so the plan can never be run over from the site:
// PET_VOICE_DAY (10,000) and PET_VOICE_MONTH (250,000). At the plan's price for the fast model that is about half of its monthly credits.
'use strict';
const F = require('./_free-ai.js');
const VOICES = { owner: 'JBFqnCBsd6RMkjVDRZzb', fred: 'bIHbv24MWmeRgasZH58o', macro: 'nPczCjzI2devNBz1zQrb' };   // Saturn, Atassa, Hyperion: stock voices of the service
const LONGEST = 420, TABLE = 'CREATE TABLE IF NOT EXISTS pet_voice_use (span TEXT NOT NULL PRIMARY KEY, chars INTEGER NOT NULL)';
const num = (v, d) => (v != null && v !== '' && Number.isFinite(+v) && +v >= 0 ? Math.floor(+v) : d);
const can = (acct, env, d = {}) => !!(acct && Object.hasOwn(VOICES, acct.u) && env.PET_VOICE_KEY && env.PET_VOICE_MODEL && F.dbOf(d));
async function book(db, span, n, top) {
  if (n > top) return false;
  const r = await db.prepare('INSERT INTO pet_voice_use (span, chars) VALUES (?1, ?2) ON CONFLICT(span) DO UPDATE SET chars = chars + ?2 WHERE chars + ?2 <= ?3').bind(span, n, top).run();
  return !!(r && r.meta && r.meta.changes === 1);
}
const back = (db, span, n) => db.prepare('UPDATE pet_voice_use SET chars = MAX(0, chars - ?2) WHERE span = ?1').bind(span, n).run().catch(() => {});
async function say(b, acct, env, d = {}) {
  const text = typeof b.text === 'string' ? b.text.replace(/[\u0000-\u001f<>\[\]]/g, ' ').replace(/\s+/g, ' ').trim() : '';
  if (!text || text.length > LONGEST) return { status: 400, error: 'nothing to say' };
  if (!can(acct, env, d)) return { status: 503, error: 'the studio voice is not switched on' };
  const db = F.dbOf(d), day = F.dayOf((d.now || Date.now)()), month = day.slice(0, 7), n = text.length;
  try {
    await db.prepare(TABLE).run(); if (!await book(db, day, n, num(env.PET_VOICE_DAY, 10000))) return { status: 429, error: 'the studio voice is used up for today' };
    if (!await book(db, month, n, num(env.PET_VOICE_MONTH, 250000))) { await back(db, day, n); return { status: 429, error: 'the studio voice is used up for this month' }; }
  } catch (e) { return { status: 503, error: 'the studio voice is resting' }; }   // no count, no call
  const speed = [0.9, 1, 1.1].includes(b.pace) ? b.pace : 1; let r;
  try {
    r = await (d.fetch || fetch)(`https://api.elevenlabs.io/v1/text-to-speech/${VOICES[acct.u]}/stream?output_format=mp3_44100_64`, {
      method: 'POST', headers: { 'xi-api-key': env.PET_VOICE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ text, model_id: env.PET_VOICE_MODEL, voice_settings: { speed } }), signal: AbortSignal.timeout(8000), redirect: 'error',
    });
  } catch (e) { return { status: 503, error: 'the studio voice did not answer' }; }   // it may have been charged: the characters stay booked
  if (!r.ok) { await Promise.all([back(db, day, n), back(db, month, n)]); return { status: 503, error: 'the studio voice refused' }; }
  try { const x = Buffer.from(await r.arrayBuffer()); return x.length > 200 && x.length < 3e6 ? { audio: x.toString('base64') } : { status: 503, error: 'the studio voice sent no sound' }; } catch (e) { return { status: 503, error: 'the studio voice broke off' }; }
}
module.exports = { say, can, VOICES, LONGEST };
