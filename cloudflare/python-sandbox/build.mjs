import { readFileSync, writeFileSync } from 'node:fs';
const source=readFileSync(new URL('../../assets/py-worker.js',import.meta.url),'utf8');
writeFileSync(new URL('./runtime-source.mjs',import.meta.url),'export default '+JSON.stringify(source)+';\n');
