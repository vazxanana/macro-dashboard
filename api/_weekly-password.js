// A new password every Sunday for the members the owner lists (owner, 23 Dec 2026: "Every Sunday generate a new password for macro
// and send to his email"). The Worker's 10-minute timer calls run(); it acts once a Sunday, from 09:00 London.
// The list is in the private store only, never in this public repository: password-rotation.json =
//   [{ u: <member key>, email, done?: <day it was done>, day?, tries? }]     an empty list or no file = nothing happens
// Order: the email first, then the save. An email that cannot be sent changes nothing, so nobody is locked out; a save that
// fails leaves the old password working and the next round sends another. At most TRIES rounds a Sunday, then the owner is told.
// Neither a password nor an address is ever logged or returned.
'use strict';
const crypto = require('node:crypto');
const A = require('./_accounts');
const P = require('./_password');
const FILE = 'password-rotation.json', TRIES = 3, FROM_HOUR = 9, SITE = 'https://aureumdesk.co.uk/';
const ABC = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';   // no 0 / O, 1 / l / I, i / o
const word = (n) => Array.from({ length: n }, () => ABC[crypto.randomInt(ABC.length)]).join('');
const generate = () => [5, 5, 5, 5].map(word).join('-');

// the London day when a round is due now, else null
function due(now) {
  const f = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(now)).map((x) => [x.type, x.value]));
  return f.weekday === 'Sun' && +f.hour >= FROM_HOUR ? `${f.year}-${f.month}-${f.day}` : null;
}

async function run(env = process.env, d = {}) {
  const day = due(d.now ? d.now() : Date.now()); if (!day) return null;
  const S = require('./signup'), U = require('./users');
  const store = d.store || S._t.blobStore(env), load = d.load || (() => A.blobUsers(env)), save = d.save || ((x) => U.saveList(env, x));
  const list = (await store.get(FILE)).filter((r) => r && A.KEY_RE.test(String(r.u)) && r.email);
  const todo = list.filter((r) => r.done !== day && !(r.day === day && r.tries >= TRIES)); if (!todo.length) return null;
  const send = S.mailer(env, d), out = { changed: 0, failed: 0 };
  for (const r of todo) {
    // counted before anything is sent, so a store that cannot be written never sends an email every ten minutes
    r.tries = r.day === day ? (r.tries || 0) + 1 : 1; r.day = day; await store.put(FILE, list);
    try {
      if (!send) throw new Error('no mail sender');
      const first = await load(), m = first && first.users && first.users[r.u]; if (!m || m.disabled) throw new Error('no such member');
      const pw = (d.generate || generate)(), lines = ['Here is your new password for this week.', pw, 'It replaces your old password, which stops working now. You are signed out on every device, so sign in again with this one.'];
      await send(r.email, 'Your new Aureum Desk password', `${lines.join('\n\n')}\n\nSign in: ${SITE}`,
        S._t.html(lines, SITE, 'Sign in', { title: 'Your new password', note: 'You get a new password every Sunday. Do not share it or forward this email.' }));
      let saved = false;
      for (let i = 0; i < 3 && !saved; i++) {
        try {
          const data = await load();   // read again just before the save: a change made meanwhile is kept
          if (!data || !data.users || !data.users[r.u]) throw new Error('no such member');
          await save({ ...data, users: { ...data.users, [r.u]: { ...data.users[r.u], hash: P.make(pw) } }, updated: new Date(d.now ? d.now() : Date.now()).toISOString(), note: `weekly password for ${r.u}` }); saved = true;
        } catch (e) { if (i === 2) throw e; }
      }
      r.done = day; delete r.tries; delete r.day; out.changed++;
    } catch (e) {
      out.failed++;
      const owner = env.OWNER_EMAIL || env.GMAIL_USER;
      if (r.tries >= TRIES && send && owner) await Promise.resolve(send(owner, 'The weekly password was not changed', `This Sunday's new password for ${r.u} could not be sent or saved after ${TRIES} tries. The old password still works. Ignore any new password email from today.`)).catch(() => {});
    }
    await store.put(FILE, list);
  }
  return out;
}
module.exports = { run, due, generate, FILE, TRIES };
