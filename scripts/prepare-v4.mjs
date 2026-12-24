import {readFileSync, writeFileSync} from 'node:fs';
import {createDecipheriv} from 'node:crypto';
import {gunzipSync} from 'node:zlib';

// Keep both archives out of static assets. Only the deployment worker gets the plaintext.
const key = Buffer.from(process.env.V4_REPLAY_KEY || '', 'base64');
for (const [version, count] of [['v4',1456], ['v5',787]]) {
  const bytes = readFileSync(`council/obsidian-${version}.dat`);
  const dec = createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12));
  dec.setAuthTag(bytes.subarray(-16));
  const data = gunzipSync(Buffer.concat([dec.update(bytes.subarray(12,-16)),dec.final()]));
  const {records,charts,net,intradayDD} = JSON.parse(data);
  if (version === 'v5') {
    const daily = new Map();
    for (const r of records) {
      const day = Math.floor(r.endT / 86400);
      daily.set(day,(daily.get(day) ?? 0) + r.net);
      if (r.t > r.endT || !Number.isFinite(r.net) || (r.v3 && !(r.initialStop > 0 && r.target > 0))) {
        throw Error('Invalid True Obsidian trade');
      }
    }
    const total = 100 * ([...daily.values()].reduce((eq,pct)=>eq*(1+pct/100),1)-1);
    if (!Number.isFinite(net) || !Number.isFinite(intradayDD) || Math.abs(net-total)>1e-6 ||
        !records.some(r=>r.v3) || !records.some(r=>!r.v3)) {
      throw Error('True Obsidian totals or strategy groups are incomplete');
    }
  }
  if (records.length !== count || new Set(records.map(r=>r.id)).size !== count ||
      records.some(r => !r.id.startsWith(version+'-') || !charts[r.id])) {
    throw Error('Incomplete replay archive for '+version);
  }
  writeFileSync(`council/obsidian-${version}-private.json`, data);
}
