import {readFileSync, writeFileSync} from 'node:fs';
import {createDecipheriv} from 'node:crypto';
import {gunzipSync} from 'node:zlib';

// Keep replay archives out of static assets. Only the deployment worker gets the plaintext.
const key = Buffer.from(process.env.V4_REPLAY_KEY || '', 'base64');
for (const [version, count] of [['v4',1456], ['v5',787], ['x',5052]]) {
  const bytes = readFileSync(`council/obsidian-${version}.dat`);
  const dec = createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12));
  dec.setAuthTag(bytes.subarray(-16));
  const data = gunzipSync(Buffer.concat([dec.update(bytes.subarray(12,-16)),dec.final()]));
  const {records,charts,net,intradayDD} = JSON.parse(data);
  if (version !== 'v4') {
    if (version === 'x') {
      const picks = records.filter(r => r.sourceTrue);
      if (picks.length !== 145 || new Set(picks.map(r=>r.rule)).size !== 4 ||
          picks.some(r => r.orb || r.overlay || r.t < Date.UTC(2026,0,1)/1000)) {
        throw Error('Invalid True Obsidian selection');
      }
      const gold = records.filter(r=>r.originalGold);
      if (gold.length !== 957 || new Set(gold.map(r=>r.originalId)).size !== gold.length ||
          gold.some(r=>r.market !== 'xau' || r.weight !== 0.5 || !r.initialStop ||
            r.v3 || r.orb || r.sourceTrue || r.overlay || r.t < Date.UTC(2026,0,1)/1000)) {
        throw Error('Invalid Original gold replay');
      }
      const v3 = records.filter(r => r.v3);
      if (v3.length !== 741 || new Set(v3.map(r=>r.rule)).size !== 7 ||
          new Set(v3.map(r=>[r.market,r.t,r.side,r.entry].join('/'))).size !== v3.length ||
          v3.some(r=>r.sourceTrue || r.orb || r.overlay || r.weight !== 0.25)) {
        throw Error('Invalid full V3 replay');
      }
      const orb = records.filter(r => r.orb);
      if (orb.length !== 316 || orb.some(r => r.weight !== 0.825 || r.side !== 1 ||
          r.market !== 'nas100' || !(r.initialStop < r.entry && r.entry < r.target) || r.adds?.length)) {
        throw Error('Invalid X ORB replay');
      }
    }
    const daily = new Map();
    for (const r of records) {
      const day = Math.floor(r.endT / 86400);
      daily.set(day,(daily.get(day) ?? 0) + r.net);
      if (r.t > r.endT || !Number.isFinite(r.net) || (r.v3 && !(r.initialStop > 0 && r.target > 0))) {
        throw Error('Invalid Obsidian trade');
      }
    }
    const total = 100 * ([...daily.values()].reduce((eq,pct)=>eq*(1+pct/100),1)-1);
    if (!Number.isFinite(net) || !Number.isFinite(intradayDD) || Math.abs(net-total)>1e-6 ||
        (version === 'v5' ? !records.some(r=>r.v3) || !records.some(r=>!r.v3) : new Set(records.filter(r=>r.overlay).map(r=>r.rule)).size !== 79 || !records.some(r=>!r.overlay))) {
      throw Error('Obsidian totals or strategy groups are incomplete');
    }
  }
  if (records.length !== count || new Set(records.map(r=>r.id)).size !== count ||
      records.some(r => !r.id.startsWith(version+'-') || !charts[r.id])) {
    throw Error('Incomplete replay archive for '+version);
  }
  writeFileSync(`council/obsidian-${version}-private.json`, data);
}
