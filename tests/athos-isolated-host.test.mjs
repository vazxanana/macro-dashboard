import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
execFileSync(process.execPath,['cloudflare/python-sandbox/build.mjs']);
const {default:worker}=await import('../cloudflare/python-sandbox/worker.mjs');
const env={PARENT_ORIGINS:'https://aureumdesk.co.uk,https://www.aureumdesk.co.uk'};
const req=(path,init={})=>worker.fetch(new Request('https://sandbox.example'+path,init),env);
test('only permitted parent can load isolated frame',async()=>{
 const good=await req('/frame?parent=https%3A%2F%2Faureumdesk.co.uk');
 assert.equal(good.status,200);
 assert.match(good.headers.get('content-security-policy'),/frame-ancestors https:\/\/aureumdesk\.co\.uk https:\/\/www\.aureumdesk\.co\.uk;/);
 assert.equal((await req('/frame?parent=https%3A%2F%2Fevil.example')).status,404);
 assert.equal((await req('/frame')).status,404);
});
test('reject credentials, mutation and all application routes',async()=>{
 for(const headers of [{cookie:'session=x'},{authorization:'Bearer x'}])assert.equal((await req('/runtime.js',{headers})).status,403);
 assert.equal((await req('/api/tester')).status,404);
 assert.equal((await req('/frame',{method:'POST'})).status,405);
});
test('worker has exact reviewed source and restrictive policy; relay validates origin and uses disposable worker',async()=>{
 const r=await req('/runtime.js');
 assert.equal(await r.text(),readFileSync('assets/py-worker.js','utf8'));
 const policy=r.headers.get('content-security-policy');
 assert.match(policy,/worker-src 'none'/);assert.doesNotMatch(policy,/connect-src 'self'/);
 const relay=await (await req('/relay.js')).text();
 assert.doesNotThrow(()=>new Function(relay));
 assert.match(relay,/e.source!==parent\|\|e.origin!==parentOrigin/);
 assert.match(relay,/w\?\.terminate\(\)/);
 assert.match(relay,/bars.length>50000/);
});
