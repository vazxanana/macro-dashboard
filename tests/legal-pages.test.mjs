// node --test tests/legal-pages.test.mjs — the privacy and terms pages, 31 Dec 2026
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
test('privacy and terms: built, linked where a person signs up, visits and manages an account', () => {
  const v = JSON.parse(fs.readFileSync('vercel.json', 'utf8')), d = fs.readFileSync('market-structure.html', 'utf8');
  for (const p of ['privacy', 'terms']) { assert.ok(fs.existsSync(`out/${p}.html`)); assert.ok(v.rewrites.some((r) => r.source === '/' + p && r.destination === `/${p}.html`));
    const cut = (a, b) => d.slice(d.indexOf(a), d.indexOf(b, d.indexOf(a))); for (const part of [cut('id="ms-gp-su-f"', '</form>'), cut('id="v-guest"', 'id="v-home"'), cut('id="ms-pf-del"', '</section>'), cut('class="gate-links"', 'id="ms-gate-ok"')]) assert.ok(part.includes(`href="/${p}"`), p); }
  const t = fs.readFileSync('privacy.html', 'utf8'); for (const w of ['cTrader', 'AI service', 'cookie', 'Delete my account', '30 days']) assert.ok(t.includes(w), w);
});
