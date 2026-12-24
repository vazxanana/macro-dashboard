import {readFileSync, writeFileSync} from 'node:fs';
import {createDecipheriv} from 'node:crypto';
import {gunzipSync} from 'node:zlib';

// Keep both archives out of static assets. Only the deployment worker gets the plaintext.
const key = Buffer.from(process.env.V4_REPLAY_KEY || '', 'base64');
for (const [version, count] of [['v4',1456], ['v5',1041]]) {
  const bytes = readFileSync(`council/obsidian-${version}.dat`);
  const dec = createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12));
  dec.setAuthTag(bytes.subarray(-16));
  const data = gunzipSync(Buffer.concat([dec.update(bytes.subarray(12,-16)),dec.final()]));
  const {records,charts} = JSON.parse(data);
  if (records.length !== count || new Set(records.map(r=>r.id)).size !== count ||
      records.some(r => !r.id.startsWith(version+'-') || !charts[r.id])) {
    throw Error('Incomplete replay archive for '+version);
  }
  writeFileSync(`council/obsidian-${version}-private.json`, data);
}
