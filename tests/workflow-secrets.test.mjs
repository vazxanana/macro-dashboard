// Values that open an account come from repository Secrets only, never from a Variable, not even as a fallback (22 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const D = new URL('../.github/workflows/', import.meta.url), W = fs.readdirSync(D).filter((f) => /\.ya?ml$/.test(f)).map((f) => [f, fs.readFileSync(new URL(f, D), 'utf8')]);
const NAME = /(SECRET|TOKEN|PASSWORD|PRIVATE|CREDENTIAL|CLIENT_ID|_KEY)/;
test('no workflow reads a secret value from a repository Variable', () => {
  assert.ok(W.length > 5);
  for (const [f, s] of W) { for (const m of s.matchAll(/vars(?:\.|\[\s*['"])([A-Za-z_0-9]+)/g)) assert.doesNotMatch(m[1].toUpperCase(), NAME, `${f} reads ${m[1]} from a Variable`); assert.doesNotMatch(s, /toJSON\(\s*(vars|secrets)\s*\)/i, `${f} prints every value`); }
});
