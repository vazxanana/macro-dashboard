// A live talk with the pet in a browser, with a made-up microphone: it hears when a sentence starts and ends, puts two halves together, answers aloud from
// the desk, stops when it is spoken over, ignores its own voice, goes on small beside the page, mutes and hangs up (25 Dec 2026). Uses out/ on $PORT.
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
require('./phone-view.cjs')(chromium);
const BASE = `http://127.0.0.1:${process.env.PORT || 8766}`, now = Math.floor(Date.now() / 1000), PRO = fs.readFileSync(path.join(__dirname, '../../out/charts-pro.html'), 'utf8');
const bars = (n) => Array.from({ length: n }, (_, i) => ({ time: (Math.floor(now / 3600) - n + 1 + i) * 3600, open: 3600, high: 3612, low: 3590, close: 3605, volume: 9 }));
// the microphone is a tone the test switches on and off; the voice is a stand-in that takes its time, as a real one does
const FAKE = () => {
  const V = { mic: null, spoke: [], cut: 0, voice: 700 }; window.T = V;
  navigator.mediaDevices.getUserMedia = async () => { if (V.block) throw new DOMException('no', 'NotAllowedError'); const c = new AudioContext(), o = c.createOscillator(), g = c.createGain(), d = c.createMediaStreamDestination(); o.frequency.value = 220; g.gain.value = 0; o.connect(g).connect(d); o.start(); await c.resume(); V.mic = (v) => { g.gain.value = v; }; V.stream = d.stream; return d.stream; };
  const L = { getVoices: () => [{ name: 'Daniel', lang: 'en-GB', localService: true, voiceURI: 'd' }], speaking: false, pending: false, addEventListener() {}, removeEventListener() {}, cancel() { if (this.t) V.cut++; clearTimeout(this.t); this.t = 0; }, speak(u) { if (!u.text.trim()) return; V.spoke.push(u.text); this.t = setTimeout(() => { this.t = 0; u.onend && u.onend(); }, V.voice); } };
  Object.defineProperty(window, 'speechSynthesis', { value: L }); window.SpeechSynthesisUtterance = function (t) { this.text = t; };
};
(async () => { const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] }); try { await Promise.all((process.env.W ? [+process.env.W] : [1366, 390]).map(async (w) => {
  const ph = w < 700, c = await b.newContext({ viewport: { width: w, height: ph ? 844 : 860 }, hasTouch: ph, isMobile: ph, serviceWorkers: 'block' }), p = await c.newPage(), errs = [], heard = [], plans = []; let words = [], can = true, slow = 150; p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(12000); await p.addInitScript(FAKE);
  await p.route('**/*', async (r) => { const q = r.request(), u = new URL(q.url()); if (u.origin !== BASE) return r.abort();
    if (u.pathname === '/api/me') return r.fulfill({ json: { account: { u: 'ana', name: 'Ana', role: 'viewer', perms: { ai: true, charts: true } } } });
    if (u.pathname === '/api/ai-tools') { if (q.method() === 'GET') return r.fulfill({ json: { ask: can, hear: can, see: false, find: true, left: 99 } }); const j = q.postDataJSON(); heard.push(j); const t = words.shift() ?? ''; await new Promise((ok) => setTimeout(ok, slow)); return t && t.error ? r.fulfill({ status: 429, json: t }) : r.fulfill({ json: { text: t } }); }
    if (u.pathname === '/api/tester') { const j = q.postDataJSON(); if (j.action === 'hyperionPlan') { plans.push(j); await new Promise((ok) => setTimeout(ok, 3200)); return r.fulfill({ json: { actions: [], reply: 'I am good. How are you?', source: 'ai' } }); } return r.fulfill({ status: 404, json: { error: 'none' } }); }
    if (u.pathname === '/md/bars') return r.fulfill({ json: { bars: bars(Math.min(400, +(u.searchParams.get('n') || 300))) } });
    if (u.pathname === '/pro') return r.fulfill({ contentType: 'text/html', body: PRO });
    if (/^\/(api|md|cdata)\//.test(u.pathname)) return r.fulfill({ status: 404, body: '{}' }); return r.continue(); });
  const state = () => p.evaluate(() => document.querySelector('#aureumCompanion').dataset.live || 'off'), is = (...s) => p.waitForFunction((s) => s.includes(document.querySelector('#aureumCompanion').dataset.live || 'off'), s).catch(async () => { throw Error(`${w}: expected ${s} but it is ${await state()}: ${await p.locator('.ac-live-lines').innerText().catch(() => '')}`); });
  const mic = (v) => p.evaluate((v) => T.mic(v), v), utter = async (t, ms = 700) => { words.push(t); await mic(0.3); await p.waitForTimeout(ms); await mic(0); }, spoke = () => p.evaluate(() => T.spoke.join(' | ')), shot = async (n) => process.env.SHOTS && p.screenshot({ path: `${process.env.SHOTS}/live-${n}-${w}.png` });
  await p.goto(BASE + '/toolbox.html'); await p.locator('.ac-pet').first().click(); const first = p.locator('.ac-talk-first'); await first.waitFor(); await shot('door');
  await first.click(); await is('speaking'); await is('listening'); assert.match(await spoke(), /Still up|Good .*What’s on your mind/); await p.waitForTimeout(500); assert.equal(heard.length, 0, 'silence is never sent');
  // a question about the desk, answered aloud with the figures as a person says them
  await utter('What is the gold price?'); await is('speaking'); assert.equal(heard.length, 1); assert.equal(heard[0].live, true); const wav = Buffer.from(heard[0].audio, 'base64'); assert.equal(wav.toString('latin1', 0, 4), 'RIFF'); assert.equal(wav.readUInt32LE(24), 16000); const s = (wav.length - 44) / 32000; assert.ok(s > 0.9 && s < 2.2, 'only the sentence is sent: ' + s);
  assert.match(await spoke(), /Gold (?:is|closed at) 3605/); assert.match(await p.locator('.ac-log').innerText(), /What is the gold price/); await shot('call');
  // spoken over: it stops at once and takes the new question
  await p.evaluate(() => { T.voice = 5000; }); await is('listening'); await utter('Gold levels'); await is('speaking'); const cut = await p.evaluate(() => T.cut); await p.waitForTimeout(400); await utter('stop', 600); await is('hearing', 'writing', 'listening'); assert.ok(await p.evaluate(() => T.cut) > cut, 'the voice is cut off'); await is('listening'); await p.evaluate(() => { T.voice = 300; });
  // two halves of one sentence; plain talk goes to the planner, marked as spoken, with a word while it thinks
  // "yeah" and a cough do not take the word: he goes on where he was
  await p.evaluate(() => { T.voice = 2500; T.spoke = []; }); await utter('Gold levels'); await is('speaking'); await p.waitForTimeout(300); const asked = await p.locator('.ac-message[data-role=user]').count(), one = (await p.evaluate(() => T.spoke))[0];
  await utter('Yeah.', 500); await is('writing'); await is('speaking'); assert.equal((await p.evaluate(() => T.spoke)).filter((x) => x === one).length, 2, 'the sentence cut off is said again'); assert.equal(await p.locator('.ac-message[data-role=user]').count(), asked);
  await p.keyboard.press('Escape'); await is('listening'); assert.equal(await p.locator('#ac-console').isVisible(), true, 'Esc stops him and leaves the chat open'); await p.evaluate(() => { T.voice = 300; });
  // an unfinished sentence is waited for
  await utter('What is the price of', 500); await p.waitForFunction(() => /Go on/.test(document.querySelector('.ac-live-state').textContent)); await utter('gold?', 500); await p.waitForFunction(() => /What is the price of gold/.test(document.querySelector('.ac-log').innerText)); await is('speaking'); await is('listening');
  // something added while he thinks joins the question
  await utter('tell me a story my friend'); await is('thinking'); await utter('a short one about patience'); await p.waitForFunction(() => /tell me a story my friend a short one about patience/.test(document.querySelector('.ac-log').innerText)); assert.doesNotMatch(await spoke(), /Stopped planning/); await p.waitForFunction(() => /How are you\?/.test(T.spoke.join(' '))); await is('listening'); await p.evaluate(() => { T.spoke = []; });
  slow = 1500; words = ['how are', 'you today my friend']; await mic(0.3); await p.waitForTimeout(500); await mic(0); await p.waitForTimeout(800); await mic(0.3); await p.waitForTimeout(500); await mic(0); await is('thinking'); assert.match(await p.locator('.ac-live-cap').innerText(), /how are you today my friend/);
  await p.waitForFunction(() => /How are you\?/.test(T.spoke.join(' '))); assert.ok(plans.every((x) => x.aloud === true)); assert.match(await spoke(), /One moment|Let me look|Give me a second/);
  await is('listening'); slow = 150;
  // its own words are not taken for the member's
  const n = await p.locator('.ac-message[data-role=user]').count(); await utter('I am good how are you'); await is('writing'); await is('listening'); assert.equal(await p.locator('.ac-message[data-role=user]').count(), n);
  // a refusal is said, and the talk stays open
  await utter({ error: 'Today’s AI questions are used up.' }); await p.waitForFunction(() => /used up/.test(document.querySelector('.ac-live-cap').textContent)); await is('listening');
  // small beside the page, muted, unmuted, the chat again
  await p.locator('.ac-head > button').last().click(); await p.locator('#aureumCompanion > .ac-live').waitFor(); assert.equal(await state(), 'listening'); await shot('small'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const sent = heard.length; await p.locator('.ac-live-mute').click(); await is('muted'); await mic(0.3); await p.waitForTimeout(500); await mic(0); await p.waitForTimeout(900); assert.equal(heard.length, sent, 'muted means nothing is sent'); assert.equal(await p.evaluate(() => T.stream.getAudioTracks()[0].enabled), false); await p.locator('.ac-live-mute').click(); await is('listening');
  await p.locator('.ac-live-open').click(); assert.equal(await p.locator('#ac-console .ac-live').count(), 1);
  // "goodbye" ends it and closes the microphone
  await utter('Goodbye.'); await is('off'); assert.equal(await p.evaluate(() => T.stream.getAudioTracks()[0].readyState), 'ended'); assert.match(await spoke(), /Talk soon/); await p.locator('.ac-chat-view > form textarea').waitFor();
  // a blocked microphone says so; without the switch there is no button
  await p.evaluate(() => { T.block = true; }); await p.locator('.ac-talk').click(); await p.waitForFunction(() => /microphone is blocked/.test(document.querySelector('.ac-status').textContent)); assert.equal(await state(), 'off');
  can = false; await p.reload(); await p.locator('.ac-pet').first().click(); await p.waitForTimeout(500); assert.equal(await p.locator('.ac-talk:visible, .ac-talk-first:visible').count(), 0);
  assert.deepEqual(errs, []); await c.close();
})); console.log('PASS a live talk with the pet'); } finally { await b.close(); } })().catch((e) => { console.error('FAIL', e.message.slice(0, 700), (e.stack.match(/companion-live\.cjs:\d+/) || [''])[0]); process.exit(1); });
