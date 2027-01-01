import { readPublicWeek } from '../cloudflare/src/weekly-calendar.mjs';
import { writeFile } from 'node:fs/promises';
const at = Date.now();
const events = await readPublicWeek(fetch,at);
if (!events) throw new Error('Provider unavailable. Keep the previous calendar.');
await writeFile('week.json',JSON.stringify({at,events})+'\n');
console.log('Public high-impact events',events.length);
