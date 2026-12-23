import {readFileSync, writeFileSync} from 'node:fs';
import {createDecipheriv} from 'node:crypto';
import {gunzipSync} from 'node:zlib';

// Unpack only into the private Worker bundle, never the static site.
const bytes = readFileSync('council/obsidian-v4.dat');
const key = Buffer.from(process.env.V4_REPLAY_KEY || '', 'base64');
const dec = createDecipheriv('aes-256-gcm',key,bytes.subarray(0,12));
dec.setAuthTag(bytes.subarray(-16));
const data = gunzipSync(Buffer.concat([dec.update(bytes.subarray(12,-16)),dec.final()]));
const {records,charts} = JSON.parse(data);
if (records.length !== 1456 || records.some(r => !charts[r.id])) throw Error('Incomplete V4 archive');
writeFileSync('council/obsidian-v4-private.json',data);
